const request = require('supertest');
const app = require('../src/app');
const { sequelize, User, Project, ProjectVersion, Building, FacilityCategory, StandardClause } = require('../src/models');

async function setupTestDB() {
  await sequelize.sync({ force: true });

  // Seed minimal facility categories
  const categories = [
    { category_code: 'access_passage', category_name: '无障碍通道', chapter: 'Q1', max_score: 10, sort_order: 1 },
    { category_code: 'wheelchair_ramp', category_name: '轮椅坡道', chapter: 'Q1', max_score: 10, sort_order: 2 },
    { category_code: 'door', category_name: '门', chapter: 'Q1', max_score: 10, sort_order: 3 },
    { category_code: 'public_toilet', category_name: '公共卫生间', chapter: 'Q1', max_score: 10, sort_order: 4 }
  ];
  for (const c of categories) await FacilityCategory.create(c);

  // Seed standard clauses for facility scoring
  const clauses = [
    { clause_number: '5.3.1.1', clause_type: 'facility', chapter: 'Q1', category_code: 'access_passage', description: '建筑内部通道要求', max_score: 4, score_type: 'multiple' },
    { clause_number: '5.3.1.1a', clause_type: 'facility', chapter: 'Q1', category_code: 'access_passage', description: '通道地板、墙面有颜色差异', max_score: 1, score_type: 'boolean' },
    { clause_number: '5.3.1.1b', clause_type: 'facility', chapter: 'Q1', category_code: 'access_passage', description: '通道采光或照度均匀', max_score: 1, score_type: 'boolean' },
    { clause_number: '5.3.1.1c', clause_type: 'facility', chapter: 'Q1', category_code: 'access_passage', description: '通道地面未使用地毯', max_score: 1, score_type: 'boolean' },
    { clause_number: '5.3.1.1d', clause_type: 'facility', chapter: 'Q1', category_code: 'access_passage', description: '通道地面未采用易引起视觉错觉的图案', max_score: 1, score_type: 'boolean' },
    { clause_number: '5.3.1.3', clause_type: 'facility', chapter: 'Q1', category_code: 'access_passage', description: '通道通行净宽', max_score: 2, score_type: 'boolean' },
    { clause_number: '5.1.1.5', clause_type: 'control', chapter: 'Q1', description: '无障碍通行设施应符合表4规定', max_score: 0, score_type: 'boolean' },
    { clause_number: '5.2.3.4', clause_type: 'system', chapter: 'Q1', description: '无障碍通行流线上的高差处理', max_score: 8, score_type: 'single_choice' }
  ];
  for (const c of clauses) await StandardClause.create(c);

  // Seed admin user
  const adminUser = await User.create({
    id: '00000000-0000-0000-0000-000000000001',
    username: 'admin',
    password_hash: '$2a$10$w5SDAAQn5qd.AS2zxTC.5e4X7tBHNvK9CfcGmgaGZpUCMDKMtD4CC', // admin123
    real_name: '管理员',
    role: 'admin',
    status: 'active'
  });

  // Seed project/building
  const project = await Project.create({ project_name: '测试项目', project_code: 'TEST-001', evaluation_type: 'chapter', created_by: adminUser.id, status: 'active' });
  const version = await ProjectVersion.create({ project_id: project.id, version_name: 'V1', version_code: 'V1', version_number: 1, version_type: 'base', status: 'draft', created_by: adminUser.id });
  const building = await Building.create({
    version_id: version.id,
    building_name: '测试建筑',
    building_type: 'public_no_accom',
    status: 'active'
  });

  return { project, version, building };
}

async function teardownTestDB() {
  await sequelize.close();
}

async function login(app) {
  const res = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'admin123' });
  return res.body.data.token;
}

module.exports = { setupTestDB, teardownTestDB, login, request, app };
