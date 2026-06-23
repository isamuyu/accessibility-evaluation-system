const fs = require('fs');
const path = require('path');
const { sequelize, FacilityCategory, StandardClause } = require('../src/models');

async function importAllClauses() {
  try {
    console.log('开始导入完整条款数据...');
    
    // 读取数据
    const dataPath = path.join(__dirname, '..', 'facility_clauses_full.json');
    const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
    const clauses = data.facilities;
    
    console.log(`读取到 ${clauses.length} 条条款数据`);
    
    let importedCount = 0;
    let skippedCount = 0;
    let categoryCount = 0;
    
    // 按类别分组统计
    const categoryStats = {};
    
    for (const clause of clauses) {
      // 检查条款是否已存在（基于条款编号+类别编码组合）
      const clauseNumber = `${clause.categoryCode}-${clause.clauseNumber}`;
      
      const exists = await StandardClause.findOne({
        where: { clause_number: clauseNumber }
      });
      
      if (!exists) {
        await StandardClause.create({
          clause_number: clauseNumber,
          chapter: clause.chapter,
          clause_type: clause.isControl ? 'control' : 'facility',
          category_code: clause.categoryCode,
          facility_category_code: clause.categoryCode,
          description: `[${clause.title}] ${clause.content}`,
          max_score: clause.standardScore,
          score_type: clause.isControl ? 'boolean' : 'boolean',
          is_control: clause.isControl,
          auto_score_config: JSON.stringify({
            passed: clause.isControl ? 0 : clause.standardScore,
            failed: 0,
            na: 0
          }),
          reference_standard: 'T/CNAEC 1304—2022',
          sort_order: clause.id || 0,
          is_active: true,
          version: '2022'
        });
        importedCount++;
        
        // 统计
        if (!categoryStats[clause.categoryCode]) {
          categoryStats[clause.categoryCode] = 0;
        }
        categoryStats[clause.categoryCode]++;
      } else {
        skippedCount++;
      }
    }
    
    console.log('\n=== 导入结果 ===');
    console.log(`新增: ${importedCount} 条`);
    console.log(`跳过(已存在): ${skippedCount} 条`);
    console.log('\n各设施导入数量:');
    Object.entries(categoryStats).forEach(([cat, count]) => {
      console.log(`  ${cat}: ${count} 条`);
    });
    
    // 统计总数
    const totalClauses = await StandardClause.count();
    const totalFacilityClauses = await StandardClause.count({
      where: { facility_category_code: { [require('sequelize').Op.ne]: null } }
    });
    
    console.log('\n=== 数据库统计 ===');
    console.log(`数据库总条款数: ${totalClauses}`);
    console.log(`设施模式条款数: ${totalFacilityClauses}`);
    
    console.log('\n导入完成！');
    
  } catch (error) {
    console.error('导入失败:', error);
    throw error;
  }
}

// 如果直接运行
if (require.main === module) {
  importAllClauses()
    .then(() => {
      console.log('脚本执行完成');
      process.exit(0);
    })
    .catch(error => {
      console.error('脚本执行失败:', error);
      process.exit(1);
    });
}

module.exports = importAllClauses;
