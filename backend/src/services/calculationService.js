const { ScoreItem, Facility, FacilityScore, DimensionScore, ControlItemCheck, StandardClause } = require('../models');

// 建筑类型与参评维度对照
// applicableChapters 只包含参与维度分平均值计算的章节（Q1-Q4中适用的），不含Q5
// Q5（创新与提升）是加分项，直接加在总分中，不参与维度阈值检查
const BUILDING_TYPE_RULES = {
  residential: {
    // 住宅类居住建筑：Q1无障碍通行、Q3无障碍住宿、Q4无障碍信息交流与智慧服务
    applicableChapters: ['Q1', 'Q3', 'Q4'],
    divisor: 3,
    formula: '(Q1+Q3+Q4)/3+Q5'
  },
  dormitory: {
    // 非住宅类居住建筑（宿舍、公寓等）：Q1、Q2公共无障碍服务、Q3、Q4
    applicableChapters: ['Q1', 'Q2', 'Q3', 'Q4'],
    divisor: 4,
    formula: '(Q1+Q2+Q3+Q4)/4+Q5'
  },
  public_with_accom: {
    // 含住宿的公共建筑：Q1、Q2、Q3、Q4
    applicableChapters: ['Q1', 'Q2', 'Q3', 'Q4'],
    divisor: 4,
    formula: '(Q1+Q2+Q3+Q4)/4+Q5'
  },
  public_no_accom: {
    // 不含住宿的公共建筑：Q1、Q2、Q4（不含Q3无障碍住宿）
    applicableChapters: ['Q1', 'Q2', 'Q4'],
    divisor: 3,
    formula: '(Q1+Q2+Q4)/3+Q5'
  }
};

// 等级阈值表（竣工一年内 - 表2）
const GRADE_THRESHOLDS_WITHIN_YEAR = {
  one_star: {
    controlItems: true,
    dimensionMin: 20,
    totalMin: 40,
    constructionMin: 60,
    maintenanceMin: 60
  },
  two_star: {
    controlItems: true,
    dimensionMin: 40,
    totalMin: 60,
    constructionMin: 70,
    maintenanceMin: 70
  },
  three_star: {
    controlItems: true,
    dimensionMin: 60,
    totalMin: 80,
    constructionMin: 80,
    maintenanceMin: 80
  }
};

// 等级阈值表（竣工一年后 - 表3）
const GRADE_THRESHOLDS_AFTER_YEAR = {
  one_star: {
    controlItems: true,
    dimensionMin: 20,
    totalMin: 40,
    maintenanceMin: 60,
    siteTest: true
  },
  two_star: {
    controlItems: true,
    dimensionMin: 40,
    totalMin: 60,
    maintenanceMin: 70,
    siteTest: true
  },
  three_star: {
    controlItems: true,
    dimensionMin: 60,
    totalMin: 80,
    maintenanceMin: 80,
    siteTest: true
  }
};

class CalculationService {
  // 计算系统分 S
  async calculateSystemScore(buildingId, chapter) {
    const scoreItems = await ScoreItem.findAll({
      where: { building_id: buildingId, chapter }
    });

    if (scoreItems.length === 0) {
      return 0;
    }

    const applicable = scoreItems.filter(item => item.is_applicable);
    if (applicable.length === 0) {
      return 0;
    }

    const actualSum = applicable.reduce((sum, item) => sum + parseFloat(item.actual_score), 0);
    const maxSum = applicable.reduce((sum, item) => sum + parseFloat(item.applicable_score), 0);

    return maxSum > 0 ? (actualSum / maxSum) * 100 : 0;
  }

  // 计算设施分 F
  async calculateFacilityScore(buildingId, chapter) {
    // 获取该章节的所有设施类别
    const categories = await this.getFacilityCategoriesForChapter(chapter);
    
    if (categories.length === 0) {
      return 0;
    }

    const categoryScores = [];

    for (const category of categories) {
      const facilities = await Facility.findAll({
        where: {
          building_id: buildingId,
          category_code: category.category_code,
          status: 'active'
        }
      });

      if (facilities.length === 0) {
        continue;
      }

      const facilityScores = [];

      for (const facility of facilities) {
        const scores = await FacilityScore.findAll({
          where: { facility_id: facility.id }
        });

        if (scores.length === 0) {
          continue;
        }

        const applicable = scores.filter(s => s.is_applicable);
        if (applicable.length === 0) {
          continue;
        }

        const actualSum = applicable.reduce((sum, s) => sum + parseFloat(s.actual_score), 0);
        const maxSum = applicable.reduce((sum, s) => sum + parseFloat(s.applicable_score), 0);

        // 归一化为0-10分
        const normalized = maxSum > 0 ? (actualSum / maxSum) * 10 : 0;
        facilityScores.push(normalized);
      }

      if (facilityScores.length > 0) {
        const categoryAvg = facilityScores.reduce((sum, s) => sum + s, 0) / facilityScores.length;
        categoryScores.push({
          categoryCode: category.category_code,
          categoryName: category.category_name,
          average: categoryAvg,
          facilityCount: facilities.length
        });
      }
    }

    if (categoryScores.length === 0) {
      return { score: 0, categories: [] };
    }

    const totalScore = categoryScores.reduce((sum, c) => sum + c.average, 0) / categoryScores.length;

    return {
      score: totalScore,
      categories: categoryScores
    };
  }

  // 获取设施类别
  async getFacilityCategoriesForChapter(chapter) {
    const { FacilityCategory } = require('../models');
    return await FacilityCategory.findAll({
      where: { chapter },
      order: [['sort_order', 'ASC']]
    });
  }

  // 计算Q4得分
  async calculateQ4Score(buildingId) {
    return await this.calculateSystemScore(buildingId, 'Q4');
  }

  // 计算Q5得分（上限20分）
  async calculateQ5Score(buildingId) {
    const score = await this.calculateSystemScore(buildingId, 'Q5');
    return Math.min(score, 20);
  }

  // 计算施工验收得分（同时返回是否有数据）
  async calculateConstructionScore(buildingId) {
    const score = await this.calculateSystemScore(buildingId, 'construction');
    const count = await ScoreItem.count({ where: { building_id: buildingId, chapter: 'construction' } });
    return { score, hasData: count > 0 };
  }

  // 计算运维得分（同时返回是否有数据）
  async calculateMaintenanceScore(buildingId) {
    const score = await this.calculateSystemScore(buildingId, 'maintenance');
    const count = await ScoreItem.count({ where: { building_id: buildingId, chapter: 'maintenance' } });
    return { score, hasData: count > 0 };
  }

  // 检查控制项（一年内建筑需同时核查 construction 章节控制项）
  async checkControlItems(buildingId, buildingType, isWithinOneYear = false) {
    const applicableChapters = [...(BUILDING_TYPE_RULES[buildingType]?.applicableChapters || ['Q1', 'Q2', 'Q3', 'Q4'])];
    
    // 一年内建筑需额外检查施工验收章节的控制项
    if (isWithinOneYear && !applicableChapters.includes('construction')) {
      applicableChapters.push('construction');
    }

    // 获取所有适用的控制项
    const controlClauses = await StandardClause.findAll({
      where: {
        clause_type: 'control',
        chapter: applicableChapters,
        is_active: true
      }
    });

    const checks = await ControlItemCheck.findAll({
      where: { building_id: buildingId }
    });

    const checkMap = new Map(checks.map(c => [c.clause_id, c]));

    const results = controlClauses.map(clause => {
      const check = checkMap.get(clause.id);
      return {
        clauseId: clause.id,
        clauseNumber: clause.clause_number,
        description: clause.description,
        isCompliant: check?.is_compliant || false,
        isChecked: !!check && check.is_compliant !== null
      };
    });

    const allCompliant = results.every(r => r.isCompliant);
    const uncheckedCount = results.filter(r => !r.isChecked).length;

    return {
      passed: allCompliant && uncheckedCount === 0,
      total: results.length,
      compliant: results.filter(r => r.isCompliant).length,
      unchecked: uncheckedCount,
      details: results
    };
  }

  // 计算总分 Q
  // 公式：Q = (适用维度之和) / 固定除数 + Q5
  // 参评维度按 buildingType 确定；不参评维度值为 null，视为 0 纳入求和
  calculateTotalScore(buildingType, q1, q2, q3, q4, q5) {
    const rule = BUILDING_TYPE_RULES[buildingType];

    if (!rule) {
      return 0;
    }

    // 使用固定的 divisor（3 或 4），不按实际非空数量动态计算
    let sum = 0;

    if (rule.applicableChapters.includes('Q1')) {
      sum += (q1 != null) ? q1 : 0;
    }
    if (rule.applicableChapters.includes('Q2')) {
      sum += (q2 != null) ? q2 : 0;
    }
    if (rule.applicableChapters.includes('Q3')) {
      sum += (q3 != null) ? q3 : 0;
    }
    if (rule.applicableChapters.includes('Q4')) {
      sum += (q4 != null) ? q4 : 0;
    }

    return (sum / rule.divisor) + (q5 || 0);
  }

  // 认定等级
  determineGrade(scores, controlCheck, isWithinOneYear, buildingType) {
    const thresholds = isWithinOneYear ? GRADE_THRESHOLDS_WITHIN_YEAR : GRADE_THRESHOLDS_AFTER_YEAR;

    // 控制项必须全部达标
    if (!controlCheck.passed) {
      return {
        grade: 'none',
        gradeName: '不予评级',
        reason: '控制项未全部达标',
        checkDetails: {
          controlItems: 'failed',
          dimensionThreshold: 'not_checked',
          totalThreshold: 'not_checked'
        }
      };
    }

    // 根据建筑类型确定参评维度
    const rule = BUILDING_TYPE_RULES[buildingType];
    const applicableScores = [];
    
    if (rule) {
      // 只包含参评维度的得分
      if (rule.applicableChapters.includes('Q1') && scores.q1 !== undefined && scores.q1 !== null) {
        applicableScores.push(scores.q1);
      }
      if (rule.applicableChapters.includes('Q2') && scores.q2 !== undefined && scores.q2 !== null) {
        applicableScores.push(scores.q2);
      }
      if (rule.applicableChapters.includes('Q3') && scores.q3 !== undefined && scores.q3 !== null) {
        applicableScores.push(scores.q3);
      }
      if (rule.applicableChapters.includes('Q4') && scores.q4 !== undefined && scores.q4 !== null) {
        applicableScores.push(scores.q4);
      }
    } else {
      // 默认检查所有维度
      applicableScores.push(
        ...(scores.q1 !== undefined && scores.q1 !== null ? [scores.q1] : []),
        ...(scores.q2 !== undefined && scores.q2 !== null ? [scores.q2] : []),
        ...(scores.q3 !== undefined && scores.q3 !== null ? [scores.q3] : []),
        ...(scores.q4 !== undefined && scores.q4 !== null ? [scores.q4] : [])
      );
    }

    // 检查三星级
    if (this.meetsGradeRequirements('three_star', applicableScores, scores, thresholds, isWithinOneYear)) {
      return {
        grade: 'three_star',
        gradeName: '三星级',
        checkDetails: this.getGradeCheckDetails('three_star', applicableScores, scores, thresholds, isWithinOneYear)
      };
    }

    // 检查二星级
    if (this.meetsGradeRequirements('two_star', applicableScores, scores, thresholds, isWithinOneYear)) {
      return {
        grade: 'two_star',
        gradeName: '二星级',
        checkDetails: this.getGradeCheckDetails('two_star', applicableScores, scores, thresholds, isWithinOneYear)
      };
    }

    // 检查一星级
    if (this.meetsGradeRequirements('one_star', applicableScores, scores, thresholds, isWithinOneYear)) {
      return {
        grade: 'one_star',
        gradeName: '一星级',
        checkDetails: this.getGradeCheckDetails('one_star', applicableScores, scores, thresholds, isWithinOneYear)
      };
    }

    return {
      grade: 'none',
      gradeName: '不予评级',
      reason: '未达到任何等级要求',
      checkDetails: this.getGradeCheckDetails('one_star', applicableScores, scores, thresholds, isWithinOneYear)
    };
  }

  // 检查是否满足等级要求
  meetsGradeRequirements(grade, dimensionScores, scores, thresholds, isWithinOneYear) {
    const threshold = thresholds[grade];

    // 检查各维度最低分
    const dimensionPassed = dimensionScores.every(s => s >= threshold.dimensionMin);
    if (!dimensionPassed) return false;

    // 检查总分
    if (scores.total < threshold.totalMin) return false;

    // 检查施工/运维（竣工一年内）
    // 若该章节无录入数据（hasData=false），则跳过阈值检查（不因缺录而阻断评级）
    if (isWithinOneYear) {
      if (scores.constructionHasData && scores.construction < threshold.constructionMin) return false;
      if (scores.maintenanceHasData && scores.maintenance < threshold.maintenanceMin) return false;
    } else {
      // 检查运维（竣工一年后）
      if (scores.maintenanceHasData && scores.maintenance < threshold.maintenanceMin) return false;
      // 现场检测默认为true，实际应由人工确认
    }

    return true;
  }

  // 获取等级检查详情
  getGradeCheckDetails(grade, dimensionScores, scores, thresholds, isWithinOneYear) {
    const threshold = thresholds[grade];

    const details = {
      controlItems: 'passed',
      dimensionThreshold: dimensionScores.every(s => s >= threshold.dimensionMin) ? 'passed' : 'failed',
      totalThreshold: scores.total >= threshold.totalMin ? 'passed' : 'failed'
    };

    if (isWithinOneYear) {
      // 无数据时标记为 skipped（未录入），有数据时才判断 passed/failed
      details.constructionThreshold = !scores.constructionHasData ? 'skipped'
        : (scores.construction >= threshold.constructionMin ? 'passed' : 'failed');
      details.maintenanceThreshold = !scores.maintenanceHasData ? 'skipped'
        : (scores.maintenance >= threshold.maintenanceMin ? 'passed' : 'failed');
    } else {
      details.maintenanceThreshold = !scores.maintenanceHasData ? 'skipped'
        : (scores.maintenance >= threshold.maintenanceMin ? 'passed' : 'failed');
      details.siteTest = 'passed'; // 默认通过，实际需人工确认
    }

    return details;
  }

  // 执行完整计算
  async calculateBuildingScore(buildingId, buildingType, isWithinOneYear, userId) {
    const rule = BUILDING_TYPE_RULES[buildingType] || BUILDING_TYPE_RULES.residential;
    const applicable = rule.applicableChapters;

    // 1. 根据参评维度计算系统分（不参评的维度为 null）
    const s1 = applicable.includes('Q1') ? await this.calculateSystemScore(buildingId, 'Q1') : null;
    const s2 = applicable.includes('Q2') ? await this.calculateSystemScore(buildingId, 'Q2') : null;
    const s3 = applicable.includes('Q3') ? await this.calculateSystemScore(buildingId, 'Q3') : null;

    // 2. 根据参评维度计算设施分（不参评的维度返回空结果）
    const f1Result = applicable.includes('Q1') ? await this.calculateFacilityScore(buildingId, 'Q1') : { score: 0, categories: [] };
    const f2Result = applicable.includes('Q2') ? await this.calculateFacilityScore(buildingId, 'Q2') : { score: 0, categories: [] };
    const f3Result = applicable.includes('Q3') ? await this.calculateFacilityScore(buildingId, 'Q3') : { score: 0, categories: [] };

    // 3. 计算维度分 Q = S × (F/10)（不参评的维度为 null）
    const q1 = s1 !== null ? s1 * (f1Result.score / 10) : null;
    const q2 = s2 !== null ? s2 * (f2Result.score / 10) : null;
    const q3 = s3 !== null ? s3 * (f3Result.score / 10) : null;

    // 4. 计算Q4、Q5（所有类型均参评）、施工、运维
    const q4 = await this.calculateQ4Score(buildingId);
    const q5 = await this.calculateQ5Score(buildingId);
    const constructionResult = await this.calculateConstructionScore(buildingId);
    const maintenanceResult = await this.calculateMaintenanceScore(buildingId);
    const construction = constructionResult.score;
    const maintenance = maintenanceResult.score;

    // 5. 计算总分（只传入参评维度的得分，null 值会被 calculateTotalScore 跳过）
    const total = this.calculateTotalScore(buildingType, q1, q2, q3, q4, q5);

    // 6. 检查控制项（传入 isWithinOneYear 以确定是否检查施工验收控制项）
    const controlCheck = await this.checkControlItems(buildingId, buildingType, isWithinOneYear);

    // 7. 认定等级（传入 hasData 标记，未录入数据时跳过对应阈值检查）
    const gradeResult = this.determineGrade(
      {
        q1, q2, q3, q4, q5, total,
        construction, maintenance,
        constructionHasData: constructionResult.hasData,
        maintenanceHasData: maintenanceResult.hasData
      },
      controlCheck,
      isWithinOneYear,
      buildingType
    );

    // 8. 获取最新版本号
    const existingScores = await DimensionScore.findAll({
      where: { building_id: buildingId },
      order: [['calculation_version', 'DESC']],
      limit: 1
    });
    const version = existingScores.length > 0 ? existingScores[0].calculation_version + 1 : 1;

    // 9. 收集设施类别得分（只含参评维度）
    const facilityCategoryScores = [
      ...(f1Result.categories || []),
      ...(f2Result.categories || []),
      ...(f3Result.categories || [])
    ];

    // 10. 保存计算结果（不参评维度存 null）
    const dimensionScore = await DimensionScore.create({
      building_id: buildingId,
      calculation_version: version,
      q1_system_score: s1,
      q1_facility_score: s1 !== null ? f1Result.score : null,
      q1_score: q1,
      q2_system_score: s2,
      q2_facility_score: s2 !== null ? f2Result.score : null,
      q2_score: q2,
      q3_system_score: s3,
      q3_facility_score: s3 !== null ? f3Result.score : null,
      q3_score: q3,
      q4_score: q4,
      q5_score: q5,
      construction_score: construction,
      maintenance_score: maintenance,
      total_score: total,
      determined_grade: gradeResult.grade,
      grade_check_detail: gradeResult.checkDetails,
      facility_category_scores: facilityCategoryScores,
      calculated_by: userId
    });

    // 11. 构建返回结果（只返回参评维度的详情）
    const result = {
      buildingId,
      calculationVersion: version,
      q4: { score: q4 },
      q5: { score: q5 },
      construction: { score: construction },
      maintenance: { score: maintenance },
      total: { score: total },
      grade: gradeResult,
      controlCheck
    };
    if (q1 !== null) result.q1 = { system: s1, facility: f1Result.score, score: q1 };
    if (q2 !== null) result.q2 = { system: s2, facility: f2Result.score, score: q2 };
    if (q3 !== null) result.q3 = { system: s3, facility: f3Result.score, score: q3 };

    return result;
  }
}

module.exports = new CalculationService();
