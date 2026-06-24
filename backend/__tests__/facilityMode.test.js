const { setupTestDB, teardownTestDB, login, request, app } = require('./helpers');
const { FacilityModeCategory, FacilityModeClause, FacilityModeInstance, FacilityModeCheck, FacilityScore, ScoreItem, ControlItemCheck, Facility, StandardClause, FacilityCategory } = require('../src/models');

describe('Facility Mode', () => {
  let token;
  let building;
  let category;

  beforeAll(async () => {
    const seeded = await setupTestDB();
    building = seeded.building;
    token = await login(app);

    category = await FacilityModeCategory.create({
      category_code: 'access_passage',
      category_name: '无障碍通道',
      chapter: 'Q1',
      max_score: 10,
      sort_order: 1,
      is_active: true
    });

    await FacilityModeClause.create({
      clause_number: 'access_passage-5.3.1.1',
      standard_clause_number: '5.3.1.1',
      category_code: 'access_passage',
      chapter: 'Q1',
      clause_type: 'facility',
      title: '建筑内部通道要求',
      content: 'test',
      max_score: 4,
      is_control: false,
      score_type: 'multiple',
      score_options: {
        type: 'multiple',
        subItems: [
          { label: 'a', options: [{ label: '是', score: 1, status: 'passed' }, { label: '否', score: 0, status: 'failed' }] },
          { label: 'b', options: [{ label: '是', score: 1, status: 'passed' }, { label: '否', score: 0, status: 'failed' }] }
        ]
      },
      sort_order: 1,
      is_active: true
    });

    await FacilityModeClause.create({
      clause_number: 'access_passage-5.1.1.5',
      standard_clause_number: '5.1.1.5',
      category_code: 'access_passage',
      chapter: 'Q1',
      clause_type: 'control',
      title: '控制项',
      content: 'test',
      max_score: 0,
      is_control: true,
      score_type: 'boolean',
      sort_order: 2,
      is_active: true
    });
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  test('should create instance and return facility id', async () => {
    const res = await request(app)
      .post(`/api/facility-mode/instances`)
      .set('Authorization', `Bearer ${token}`)
      .send({ buildingId: building.id, categoryCode: 'access_passage', instanceName: '测试通道', location: '1F' });

    expect(res.status).toBe(200);
    expect(res.body.data.instanceId).toBeDefined();
    expect(res.body.data.facilityId).toBeDefined();
  });

  test('should save check and map scores to standard_clause sub-items', async () => {
    const instance = await FacilityModeInstance.create({
      building_id: building.id,
      category_code: 'access_passage',
      instance_name: '测试通道2',
      location: '2F'
    });
    const clause = await FacilityModeClause.findOne({ where: { standard_clause_number: '5.3.1.1' } });
    await FacilityModeCheck.create({
      instance_id: instance.id,
      clause_id: clause.id,
      status: 'passed',
      selected_option: { subItems: [{ subIndex: 0, optionIndex: 0 }, { subIndex: 1, optionIndex: 0 }] },
      notes: ''
    });

    const res = await request(app)
      .post(`/api/facility-mode/map/${building.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.skipped).toBe(0);
    expect(res.body.data.facilityScores).toBeGreaterThan(0);

    const fsCount = await FacilityScore.count();
    expect(fsCount).toBeGreaterThan(0);
  });

  test('multiple facilities can score same clause', async () => {
    const clause = await StandardClause.findOne({ where: { clause_number: '5.3.1.1a' } });
    const f1 = await Facility.create({ building_id: building.id, category_code: 'access_passage', facility_name: 'F1', status: 'active' });
    const f2 = await Facility.create({ building_id: building.id, category_code: 'access_passage', facility_name: 'F2', status: 'active' });

    await request(app)
      .post(`/api/scores/facility-scores/${f1.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ clauseId: clause.id, score: 1, isApplicable: true });

    await request(app)
      .post(`/api/scores/facility-scores/${f2.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ clauseId: clause.id, score: 1, isApplicable: true });

    const scores = await FacilityScore.findAll({ where: { clause_id: clause.id, facility_id: [f1.id, f2.id] } });
    expect(scores.length).toBe(2);
  });

  test('facility category without standard clauses should be hidden from chapter mode', async () => {
    await FacilityCategory.create({ category_code: 'landscaping', category_name: '绿化景观', chapter: 'Q1', max_score: 10, sort_order: 99 });
    await Facility.create({ building_id: building.id, category_code: 'landscaping', facility_name: '绿化', status: 'active' });

    const res = await request(app)
      .get(`/api/scores/facility/${building.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const codes = res.body.data.categories.map(c => c.categoryCode);
    expect(codes).not.toContain('landscaping');
  });
});
