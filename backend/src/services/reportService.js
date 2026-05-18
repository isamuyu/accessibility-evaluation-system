const fs = require('fs').promises;
const path = require('path');
const { Building, Project, ProjectVersion, DimensionScore, ControlItemCheck, StandardClause, ScoreItem, Facility, FacilityScore } = require('../models');

class ReportService {
  constructor() {
    this.templateDir = process.env.REPORT_TEMPLATE_DIR || 'templates';
    this.outputDir = process.env.REPORT_OUTPUT_DIR || 'reports';
  }

  // 获取项目下所有建筑的评价数据
  async getProjectReportData(projectId) {
    // 获取项目信息
    const project = await Project.findByPk(projectId);
    if (!project) {
      throw new Error('项目不存在');
    }

    // 获取项目下所有建筑及其最新评价
    const buildings = await Building.findAll({
      where: { version_id: project.current_version_id },
      include: [{
        model: ProjectVersion,
        as: 'version'
      }],
      order: [['sort_order', 'ASC'], ['created_at', 'ASC']]
    });

    if (buildings.length === 0) {
      throw new Error('该项目下没有建筑数据');
    }

    // 获取每个建筑的评价数据
    const buildingReports = [];
    for (const building of buildings) {
      // 获取该建筑的最新评价结果
      const dimensionScore = await DimensionScore.findOne({
        where: { building_id: building.id },
        order: [['calculated_at', 'DESC']]
      });

      if (!dimensionScore) {
        // 跳过没有评价结果的建筑
        continue;
      }

      // 获取控制项核查结果
      const controlChecks = await ControlItemCheck.findAll({
        where: { building_id: building.id },
        include: [{
          model: StandardClause,
          as: 'clause'
        }]
      });

      // 获取系统评分项
      const scoreItems = await ScoreItem.findAll({
        where: { building_id: building.id },
        include: [{
          model: StandardClause,
          as: 'clause'
        }]
      });

      // 获取设施评分
      const facilities = await Facility.findAll({
        where: { building_id: building.id },
        include: [{
          model: FacilityScore,
          as: 'scores',
          include: [{
            model: StandardClause,
            as: 'clause'
          }]
        }]
      });

      buildingReports.push({
        building,
        dimensionScore,
        controlChecks,
        scoreItems,
        facilities
      });
    }

    if (buildingReports.length === 0) {
      throw new Error('项目下没有可用的评价数据');
    }

    return {
      project,
      version: buildings[0].version,
      buildings: buildingReports
    };
  }

  // 生成报告编号（格式：项目代号-年份月日-R版本-S序号）
  generateReportNumber(projectCode, version) {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    // 使用时间戳后4位确保唯一
    const seq = Date.now().toString().slice(-4);
    return `${projectCode}-${year}${month}${day}-R${version}-S${seq}`;
  }

  // 获取报告数据（单个建筑）
  async getReportData(buildingId, dimensionScoreId) {
    const building = await Building.findByPk(buildingId, {
      include: [{
        model: ProjectVersion,
        as: 'version',
        include: [{
          model: Project,
          as: 'project'
        }]
      }]
    });

    if (!building) {
      throw new Error('建筑不存在');
    }

    const dimensionScore = await DimensionScore.findByPk(dimensionScoreId);
    if (!dimensionScore) {
      throw new Error('计算结果不存在');
    }

    // 获取控制项核查结果
    const controlChecks = await ControlItemCheck.findAll({
      where: { building_id: buildingId },
      include: [{
        model: StandardClause,
        as: 'clause'
      }]
    });

    // 获取系统评分项
    const scoreItems = await ScoreItem.findAll({
      where: { building_id: buildingId },
      include: [{
        model: StandardClause,
        as: 'clause'
      }]
    });

    // 获取设施评分
    const facilities = await Facility.findAll({
      where: { building_id: buildingId },
      include: [{
        model: FacilityScore,
        as: 'scores',
        include: [{
          model: StandardClause,
          as: 'clause'
        }]
      }]
    });

    return {
      building,
      project: building.version?.project,
      version: building.version,
      dimensionScore,
      controlChecks,
      scoreItems,
      facilities
    };
  }

  // 生成HTML报告
  generateHTML(data) {
    const { project, building, version, dimensionScore, controlChecks, scoreItems, facilities } = data;
    
    const reportDate = new Date().toLocaleDateString('zh-CN');
    const reportNumber = this.generateReportNumber(project?.project_code || 'HT', dimensionScore.calculation_version);

    // 等级映射
    const gradeMap = {
      'none': '不予评级',
      'one_star': '一星级',
      'two_star': '二星级',
      'three_star': '三星级'
    };

    // 建筑类型映射
    const buildingTypeMap = {
      'residential': '住宅类居住建筑',
      'dormitory': '非住宅类居住建筑（宿舍）',
      'public_with_accom': '含住宿功能的公共建筑',
      'public_no_accom': '不含住宿功能的公共建筑'
    };

    // 章节中文名映射
    const chapterNameMap = {
      Q1: 'Q1 通行与游览', Q2: 'Q2 公共无障碍服务设施',
      Q3: 'Q3 居住无障碍设施', Q4: 'Q4 信息交流',
      Q5: 'Q5 创新与提升', construction: '施工验收', maintenance: '运行维护'
    };

    // 按章节分组评分项
    const scoreItemsByChapter = {};
    scoreItems.forEach(item => {
      const chapter = item.chapter;
      if (!scoreItemsByChapter[chapter]) {
        scoreItemsByChapter[chapter] = [];
      }
      scoreItemsByChapter[chapter].push(item);
    });

    // 按章节分组控制项
    const controlChecksByChapter = {};
    controlChecks.forEach(check => {
      const chapter = check.clause?.chapter || 'other';
      if (!controlChecksByChapter[chapter]) {
        controlChecksByChapter[chapter] = [];
      }
      controlChecksByChapter[chapter].push(check);
    });

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>无障碍设施认证报告 - ${project?.project_name || ''}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: "SimSun", "宋体", serif; 
      font-size: 12pt; 
      line-height: 1.6;
      color: #333;
    }
    .page { 
      width: 210mm; 
      min-height: 297mm; 
      padding: 20mm; 
      margin: 0 auto;
      page-break-after: always;
    }
    .page:last-child { page-break-after: auto; }
    
    h1 { 
      text-align: center; 
      font-size: 22pt; 
      margin-bottom: 30px;
      border-bottom: 2px solid #333;
      padding-bottom: 15px;
    }
    h2 { 
      font-size: 16pt; 
      margin: 20px 0 15px;
      border-left: 4px solid #0066cc;
      padding-left: 10px;
    }
    h3 {
      font-size: 14pt;
      margin: 15px 0 10px;
    }
    
    .info-table {
      width: 100%;
      border-collapse: collapse;
      margin: 15px 0;
    }
    .info-table th, .info-table td {
      border: 1px solid #333;
      padding: 8px 12px;
      text-align: left;
    }
    .info-table th {
      background-color: #f5f5f5;
      width: 150px;
    }
    
    .score-table {
      width: 100%;
      border-collapse: collapse;
      margin: 15px 0;
      font-size: 10pt;
    }
    .score-table th, .score-table td {
      border: 1px solid #333;
      padding: 6px 8px;
      text-align: center;
    }
    .score-table th {
      background-color: #f5f5f5;
    }
    .score-table td:first-child {
      text-align: left;
    }
    
    .score-summary {
      display: flex;
      justify-content: space-around;
      margin: 20px 0;
      padding: 20px;
      background-color: #f8f9fa;
      border-radius: 8px;
    }
    .score-item {
      text-align: center;
    }
    .score-value {
      font-size: 24pt;
      font-weight: bold;
      color: #0066cc;
    }
    .score-label {
      font-size: 10pt;
      color: #666;
    }
    
    .grade-box {
      text-align: center;
      padding: 30px;
      margin: 20px 0;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border-radius: 12px;
    }
    .grade-title {
      font-size: 14pt;
      margin-bottom: 10px;
    }
    .grade-value {
      font-size: 36pt;
      font-weight: bold;
    }
    
    .control-pass { color: #28a745; font-weight: bold; }
    .control-fail { color: #dc3545; font-weight: bold; }
    
    .footer {
      margin-top: 50px;
      padding-top: 20px;
      border-top: 1px solid #ccc;
      text-align: center;
      font-size: 10pt;
      color: #666;
    }
    
    @media print {
      body { -webkit-print-color-adjust: exact; }
      .page { margin: 0; padding: 15mm; }
    }
  </style>
</head>
<body>
  <!-- 封面 -->
  <div class="page">
    <div style="text-align: center; padding-top: 100px;">
      <h1 style="border: none; font-size: 28pt; margin-bottom: 50px;">民用建筑无障碍设施<br>认证报告</h1>
      
      <div style="margin: 80px 0;">
        <p style="font-size: 14pt; margin: 20px 0;">
          <strong>报告编号：</strong>${reportNumber}
        </p>
        <p style="font-size: 14pt; margin: 20px 0;">
          <strong>报告日期：</strong>${reportDate}
        </p>
      </div>
      
      <div style="margin-top: 150px;">
        <p style="font-size: 16pt; font-weight: bold;">${project?.project_name || ''}</p>
        <p style="font-size: 12pt; margin-top: 20px;">${buildingTypeMap[building.building_type] || ''}</p>
      </div>
    </div>
  </div>

  <!-- 基本信息 -->
  <div class="page">
    <h1>一、项目基本信息</h1>
    
    <table class="info-table">
      <tr>
        <th>项目名称</th>
        <td>${project?.project_name || '-'}</td>
        <th>项目编号</th>
        <td>${project?.project_code || '-'}</td>
      </tr>
      <tr>
        <th>申请单位</th>
        <td>${project?.applicant_name || '-'}</td>
        <th>联系人</th>
        <td>${project?.applicant_contact || '-'}</td>
      </tr>
      <tr>
        <th>建筑名称</th>
        <td>${building.building_name}</td>
        <th>建筑类型</th>
        <td>${buildingTypeMap[building.building_type]}</td>
      </tr>
      <tr>
        <th>建筑面积</th>
        <td>${building.floor_area ? building.floor_area + ' m²' : '-'}</td>
        <th>建筑高度</th>
        <td>${building.building_height ? building.building_height + ' m' : '-'}</td>
      </tr>
      <tr>
        <th>竣工日期</th>
        <td>${building.completion_date || '-'}</td>
        <th>评价类型</th>
        <td>${version?.version_type === 'initial' ? '初次评价' : version?.version_type === 're_evaluation' ? '复评' : '预评价'}</td>
      </tr>
      <tr>
        <th>项目地址</th>
        <td colspan="3">${project?.project_address || '-'}</td>
      </tr>
    </table>
  </div>

  <!-- 评分结果汇总 -->
  <div class="page">
    <h1>二、评分结果汇总</h1>
    
    <h2>2.1 各维度得分</h2>
    <table class="score-table">
      <thead>
        <tr>
          <th>评价维度</th>
          <th>系统分(S)</th>
          <th>设施分(F)</th>
          <th>维度分(Q)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Q1 无障碍通行</td>
          <td>${dimensionScore.q1_system_score?.toFixed(2) || '-'}</td>
          <td>${dimensionScore.q1_facility_score?.toFixed(2) || '-'}</td>
          <td><strong>${dimensionScore.q1_score?.toFixed(2) || '-'}</strong></td>
        </tr>
        ${dimensionScore.q2_score ? `
        <tr>
          <td>Q2 公共无障碍服务</td>
          <td>${dimensionScore.q2_system_score?.toFixed(2) || '-'}</td>
          <td>${dimensionScore.q2_facility_score?.toFixed(2) || '-'}</td>
          <td><strong>${dimensionScore.q2_score?.toFixed(2)}</strong></td>
        </tr>` : ''}
        ${dimensionScore.q3_score ? `
        <tr>
          <td>Q3 无障碍住宿</td>
          <td>${dimensionScore.q3_system_score?.toFixed(2) || '-'}</td>
          <td>${dimensionScore.q3_facility_score?.toFixed(2) || '-'}</td>
          <td><strong>${dimensionScore.q3_score?.toFixed(2)}</strong></td>
        </tr>` : ''}
        <tr>
          <td>Q4 信息交流与智慧服务</td>
          <td colspan="2">-</td>
          <td><strong>${dimensionScore.q4_score?.toFixed(2) || '-'}</strong></td>
        </tr>
        <tr>
          <td>Q5 创新与提升</td>
          <td colspan="2">-</td>
          <td><strong>${dimensionScore.q5_score?.toFixed(2) || '-'}</strong></td>
        </tr>
      </tbody>
    </table>

    ${(() => {
      // 统一使用 setFullYear 判定（与 calculate.js / projects.js 一致）
      let isWithinOneYear = false;
      if (building.completion_date) {
        const now = new Date();
        const compDate = new Date(building.completion_date);
        if (!isNaN(compDate.getTime())) {
          const oneYearLater = new Date(compDate);
          oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);
          isWithinOneYear = (now < oneYearLater);
        }
      }
      if (!isWithinOneYear) {
        return `
    <h2>2.2 运行维护得分</h2>
    <p style="color:#666;font-size:13px;margin-bottom:8px;">注：该项目竣工已超过一年，按表3评价标准，施工验收项不参评。</p>
    <table class="score-table">
      <thead>
        <tr>
          <th>评价项目</th>
          <th>得分</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>运行维护</td>
          <td>${dimensionScore.maintenance_score?.toFixed(2) || '-'}</td>
        </tr>
      </tbody>
    </table>`;
      }
      return `
    <h2>2.2 施工验收与运行维护得分</h2>
    <p style="color:#666;font-size:13px;margin-bottom:8px;">注：该项目竣工未满一年，按表2评价标准，含施工验收与运行维护两项。</p>
    <table class="score-table">
      <thead>
        <tr>
          <th>评价项目</th>
          <th>得分</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>施工验收</td>
          <td>${dimensionScore.construction_score?.toFixed(2) || '-'}</td>
        </tr>
        <tr>
          <td>运行维护</td>
          <td>${dimensionScore.maintenance_score?.toFixed(2) || '-'}</td>
        </tr>
      </tbody>
    </table>`;
    })()}

    <h2>2.3 总体评价</h2>
    <div class="score-summary">
      <div class="score-item">
        <div class="score-value">${dimensionScore.total_score?.toFixed(2) || '-'}</div>
        <div class="score-label">总体得分(Q)</div>
      </div>
    </div>
  </div>

  <!-- 等级认定 -->
  <div class="page">
    <h1>三、等级认定</h1>
    <p style="color:#666;font-size:13px;margin-bottom:12px;">
      ${(() => {
        const isWithinOneYear = building.is_within_one_year !== false && building.completion_date
          ? (new Date() - new Date(building.completion_date) < 365 * 24 * 3600 * 1000)
          : false;
        if (isWithinOneYear) return `竣工日期：${building.completion_date || '未填写'}，距评价日期未满一年，按表2（竣工一年内）标准评定。`;
        return `竣工日期：${building.completion_date || '未填写'}，已超过一年或未填写，按表3（竣工一年后）标准评定（施工验收项不参评）。`;
      })()}
    </p>

    <div class="grade-box">
      <div class="grade-title">认证等级</div>
      <div class="grade-value">${gradeMap[dimensionScore.determined_grade] || '不予评级'}</div>
    </div>

    <h2>3.1 控制项核查结果</h2>
    <table class="score-table">
      <thead>
        <tr>
          <th>章节</th>
          <th>控制项数量</th>
          <th>达标数量</th>
          <th>核查结果</th>
        </tr>
      </thead>
      <tbody>
        ${Object.entries(controlChecksByChapter).map(([chapter, checks]) => {
          const compliant = checks.filter(c => c.is_compliant).length;
          const allCompliant = compliant === checks.length;
          return `
            <tr>
              <td>${chapterNameMap[chapter] || chapter}</td>
              <td>${checks.length}</td>
              <td>${compliant}</td>
              <td class="${allCompliant ? 'control-pass' : 'control-fail'}">${allCompliant ? '全部达标' : '未全部达标'}</td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>

    <h2>3.2 等级判定依据</h2>
    <table class="score-table">
      <thead>
        <tr>
          <th>判定项目</th>
          <th>要求</th>
          <th>实际</th>
          <th>结果</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>控制项</td>
          <td>全部达标</td>
          <td>${controlChecks.filter(c => c.is_compliant).length}/${controlChecks.length}</td>
          <td class="${controlChecks.every(c => c.is_compliant) ? 'control-pass' : 'control-fail'}">${controlChecks.every(c => c.is_compliant) ? '通过' : '未通过'}</td>
        </tr>
        <tr>
          <td>各维度最低分</td>
          <td>≥60</td>
          <td>${Math.min(dimensionScore.q1_score || 100, dimensionScore.q2_score || 100, dimensionScore.q3_score || 100, dimensionScore.q4_score || 100).toFixed(2)}</td>
          <td class="${Math.min(dimensionScore.q1_score || 100, dimensionScore.q2_score || 100, dimensionScore.q3_score || 100, dimensionScore.q4_score || 100) >= 60 ? 'control-pass' : 'control-fail'}">${Math.min(dimensionScore.q1_score || 100, dimensionScore.q2_score || 100, dimensionScore.q3_score || 100, dimensionScore.q4_score || 100) >= 60 ? '通过' : '未通过'}</td>
        </tr>
        <tr>
          <td>总体得分</td>
          <td>≥80</td>
          <td>${dimensionScore.total_score?.toFixed(2)}</td>
          <td class="${dimensionScore.total_score >= 80 ? 'control-pass' : 'control-fail'}">${dimensionScore.total_score >= 80 ? '通过' : '未通过'}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- 评分明细 -->
  <div class="page">
    <h1>四、评分明细</h1>
    
    <h2>4.1 系统评分项明细</h2>
    ${Object.entries(scoreItemsByChapter).map(([chapter, items]) => `
      <h3>${chapterNameMap[chapter] || chapter}</h3>
      <table class="score-table">
        <thead>
          <tr>
            <th style="width: 80px;">条文号</th>
            <th>评分内容</th>
            <th style="width: 60px;">满分</th>
            <th style="width: 60px;">得分</th>
            <th style="width: 80px;">是否参评</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(item => `
            <tr>
              <td>${item.clause?.clause_number || '-'}</td>
              <td style="text-align: left;">${item.clause?.description || '-'}</td>
              <td>${item.max_score}</td>
              <td>${item.actual_score}</td>
              <td>${item.is_applicable ? '是' : '否'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `).join('')}
  </div>

  <!-- 认证结论 -->
  <div class="page">
    <h1>五、认证结论</h1>
    
    <div style="margin: 30px 0; padding: 20px; border: 1px solid #ccc; min-height: 200px;">
      <p style="text-indent: 2em; margin-bottom: 15px;">
        经评价，${project?.project_name || '本项目'}${building.building_name ? '（' + building.building_name + '）' : ''}
        的无障碍设施符合 T/CNAEC 1304—2022《民用建筑无障碍设施评价标准》
        ${dimensionScore.determined_grade === 'three_star' ? '三星级' : 
          dimensionScore.determined_grade === 'two_star' ? '二星级' : 
          dimensionScore.determined_grade === 'one_star' ? '一星级' : '不予评级'}要求。
      </p>
      
      <p style="text-indent: 2em;">
        总体评价得分：${dimensionScore.total_score?.toFixed(2)}分
      </p>
    </div>

    <div style="margin-top: 100px;">
      <table class="info-table" style="width: 80%; margin: 0 auto;">
        <tr>
          <th style="width: 150px;">认证机构</th>
          <td style="height: 60px;"></td>
        </tr>
        <tr>
          <th>认证工程师</th>
          <td style="height: 60px;"></td>
        </tr>
        <tr>
          <th>认证日期</th>
          <td>${reportDate}</td>
        </tr>
      </table>
    </div>

    <div class="footer">
      <p>本报告仅对本次评价有效</p>
      <p>报告编号：${reportNumber}</p>
    </div>
  </div>
</body>
</html>`;
  }

  // 生成报告（HTML格式，可用浏览器打印为PDF）
  async generateReport(buildingId, dimensionScoreId, userId) {
    try {
      // 确保输出目录存在
      await fs.mkdir(this.outputDir, { recursive: true });

      // 获取报告数据
      const data = await this.getReportData(buildingId, dimensionScoreId);

      // 生成HTML
      const html = this.generateHTML(data);

      // 生成文件名（.html 格式）
      const reportNumber = this.generateReportNumber(
        data.project?.project_code || 'HT',
        data.dimensionScore.calculation_version
      );
      const fileName = `${reportNumber}.html`;
      const filePath = path.join(this.outputDir, fileName);

      // 保存HTML文件
      await fs.writeFile(filePath, html, 'utf8');

      // 获取文件信息
      const stats = await fs.stat(filePath);

      console.log(`报告已生成(HTML): ${filePath}`);

      return {
        reportNumber,
        filePath,
        fileName,
        fileSize: stats.size,
        buildingId,
        dimensionScoreId,
        isHTML: true
      };
    } catch (error) {
      console.error('生成报告错误:', error);
      throw error;
    }
  }

  // 生成项目级多建筑报告（HTML格式）
  async generateProjectReport(projectId, userId) {
    try {
      // 确保输出目录存在
      await fs.mkdir(this.outputDir, { recursive: true });

      // 获取项目报告数据
      const data = await this.getProjectReportData(projectId);

      // 生成HTML
      const html = this.generateProjectHTML(data);

      // 生成文件名
      const reportNumber = this.generateReportNumber(
        data.project.project_code || 'HT',
        '1' // 项目级报告版本号初始为1
      );
      const fileName = `${reportNumber}.html`;
      const filePath = path.join(this.outputDir, fileName);

      // 保存HTML文件
      await fs.writeFile(filePath, html, 'utf8');

      // 获取文件信息
      const stats = await fs.stat(filePath);

      console.log(`项目报告已生成(HTML): ${filePath}`);

      return {
        reportNumber,
        filePath,
        fileName,
        fileSize: stats.size,
        projectId,
        buildingCount: data.buildings.length,
        isHTML: true
      };
    } catch (error) {
      console.error('生成项目报告错误:', error);
      throw error;
    }
  }

  // 生成项目级多建筑HTML报告
  generateProjectHTML(data) {
    const { project, version, buildings } = data;

    const reportDate = new Date().toLocaleDateString('zh-CN');
    const reportNumber = this.generateReportNumber(project.project_code || 'HT', '1');

    // 等级映射
    const gradeMap = {
      'none': '不予评级',
      'one_star': '一星级',
      'two_star': '二星级',
      'three_star': '三星级'
    };

    // 建筑类型映射
    const buildingTypeMap = {
      'residential': '住宅类居住建筑',
      'dormitory': '非住宅类居住建筑（宿舍）',
      'public_with_accom': '含住宿功能的公共建筑',
      'public_no_accom': '不含住宿功能的公共建筑'
    };

    // 章节中文名映射
    const chapterNameMap = {
      Q1: 'Q1 通行与游览', Q2: 'Q2 公共无障碍服务设施',
      Q3: 'Q3 居住无障碍设施', Q4: 'Q4 信息交流',
      Q5: 'Q5 创新与提升', construction: '施工验收', maintenance: '运行维护'
    };

    // 计算项目汇总数据
    const buildingCount = buildings.length;
    const avgTotalScore = buildings.reduce((sum, b) => sum + (b.dimensionScore.total_score || 0), 0) / buildingCount;
    const gradeStats = {};
    buildings.forEach(b => {
      const grade = b.dimensionScore.determined_grade || 'none';
      gradeStats[grade] = (gradeStats[grade] || 0) + 1;
    });

    // 生成各建筑详情HTML片段
    const buildingDetailsHTML = buildings.map((br, index) => {
      const { building, dimensionScore, controlChecks, scoreItems, facilities } = br;

      // 按章节分组评分项
      const scoreItemsByChapter = {};
      scoreItems.forEach(item => {
        const chapter = item.chapter;
        if (!scoreItemsByChapter[chapter]) {
          scoreItemsByChapter[chapter] = [];
        }
        scoreItemsByChapter[chapter].push(item);
      });

      // 按章节分组控制项
      const controlChecksByChapter = {};
      controlChecks.forEach(check => {
        const chapter = check.clause?.chapter || 'other';
        if (!controlChecksByChapter[chapter]) {
          controlChecksByChapter[chapter] = [];
        }
        controlChecksByChapter[chapter].push(check);
      });

      // 判断是否竣工一年内
      let isWithinOneYear = false;
      if (building.completion_date) {
        const now = new Date();
        const compDate = new Date(building.completion_date);
        if (!isNaN(compDate.getTime())) {
          const oneYearLater = new Date(compDate);
          oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);
          isWithinOneYear = (now < oneYearLater);
        }
      }

      return `
    <!-- 建筑${index + 1}: ${building.building_name} -->
    <div class="page">
      <h1>二、项目建筑评价 - ${building.building_name}</h1>

      <table class="info-table">
        <tr>
          <th>建筑名称</th>
          <td>${building.building_name}</td>
          <th>建筑类型</th>
          <td>${buildingTypeMap[building.building_type]}</td>
        </tr>
        <tr>
          <th>建筑面积</th>
          <td>${building.floor_area ? building.floor_area + ' m²' : '-'}</td>
          <th>建筑高度</th>
          <td>${building.building_height ? building.building_height + ' m' : '-'}</td>
        </tr>
        <tr>
          <th>竣工日期</th>
          <td>${building.completion_date || '-'}</td>
          <th>评价类型</th>
          <td>${version?.version_type === 'initial' ? '初次评价' : version?.version_type === 're_evaluation' ? '复评' : '预评价'}</td>
        </tr>
      </table>

      <h2>2.1 各维度得分</h2>
      <table class="score-table">
        <thead>
          <tr>
            <th>评价维度</th>
            <th>系统分(S)</th>
            <th>设施分(F)</th>
            <th>维度分(Q)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Q1 无障碍通行</td>
            <td>${dimensionScore.q1_system_score?.toFixed(2) || '-'}</td>
            <td>${dimensionScore.q1_facility_score?.toFixed(2) || '-'}</td>
            <td><strong>${dimensionScore.q1_score?.toFixed(2) || '-'}</strong></td>
          </tr>
          ${dimensionScore.q2_score ? `
          <tr>
            <td>Q2 公共无障碍服务</td>
            <td>${dimensionScore.q2_system_score?.toFixed(2) || '-'}</td>
            <td>${dimensionScore.q2_facility_score?.toFixed(2) || '-'}</td>
            <td><strong>${dimensionScore.q2_score?.toFixed(2)}</strong></td>
          </tr>` : ''}
          ${dimensionScore.q3_score ? `
          <tr>
            <td>Q3 无障碍住宿</td>
            <td>${dimensionScore.q3_system_score?.toFixed(2) || '-'}</td>
            <td>${dimensionScore.q3_facility_score?.toFixed(2) || '-'}</td>
            <td><strong>${dimensionScore.q3_score?.toFixed(2)}</strong></td>
          </tr>` : ''}
          <tr>
            <td>Q4 信息交流与智慧服务</td>
            <td colspan="2">-</td>
            <td><strong>${dimensionScore.q4_score?.toFixed(2) || '-'}</strong></td>
          </tr>
          <tr>
            <td>Q5 创新与提升</td>
            <td colspan="2">-</td>
            <td><strong>${dimensionScore.q5_score?.toFixed(2) || '-'}</strong></td>
          </tr>
          ${isWithinOneYear ? `
          <tr>
            <td>施工验收</td>
            <td colspan="2">-</td>
            <td><strong>${dimensionScore.construction_score?.toFixed(2) || '-'}</strong></td>
          </tr>` : ''}
          <tr>
            <td>运行维护</td>
            <td colspan="2">-</td>
            <td><strong>${dimensionScore.maintenance_score?.toFixed(2) || '-'}</strong></td>
          </tr>
        </tbody>
      </table>

      <div class="score-summary">
        <div class="score-item">
          <div class="score-value">${dimensionScore.total_score?.toFixed(2) || '-'}</div>
          <div class="score-label">总体得分(Q)</div>
        </div>
      </div>

      <h2>2.2 等级认定</h2>
      <div class="grade-box">
        <div class="grade-title">认证等级</div>
        <div class="grade-value">${gradeMap[dimensionScore.determined_grade] || '不予评级'}</div>
      </div>

      <h2>2.3 控制项核查结果</h2>
      <table class="score-table">
        <thead>
          <tr>
            <th>章节</th>
            <th>控制项数量</th>
            <th>达标数量</th>
            <th>核查结果</th>
          </tr>
        </thead>
        <tbody>
          ${Object.entries(controlChecksByChapter).map(([chapter, checks]) => {
            const compliant = checks.filter(c => c.is_compliant).length;
            const allCompliant = compliant === checks.length;
            return `
              <tr>
                <td>${chapterNameMap[chapter] || chapter}</td>
                <td>${checks.length}</td>
                <td>${compliant}</td>
                <td class="${allCompliant ? 'control-pass' : 'control-fail'}">${allCompliant ? '全部达标' : '未全部达标'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>

      <h2>2.4 评分明细</h2>
      ${Object.entries(scoreItemsByChapter).map(([chapter, items]) => `
        <h3>${chapterNameMap[chapter] || chapter}</h3>
        <table class="score-table">
          <thead>
            <tr>
              <th style="width: 80px;">条文号</th>
              <th>评分内容</th>
              <th style="width: 60px;">满分</th>
              <th style="width: 60px;">得分</th>
              <th style="width: 80px;">是否参评</th>
            </tr>
          </thead>
          <tbody>
            ${items.map(item => `
              <tr>
                <td>${item.clause?.clause_number || '-'}</td>
                <td style="text-align: left;">${item.clause?.description || '-'}</td>
                <td>${item.max_score}</td>
                <td>${item.actual_score}</td>
                <td>${item.is_applicable ? '是' : '否'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `).join('')}
    </div>`;
    }).join('');

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>无障碍设施认证报告 - ${project.project_name}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: "SimSun", "宋体", serif;
      font-size: 12pt;
      line-height: 1.6;
      color: #333;
    }
    .page {
      width: 210mm;
      min-height: 297mm;
      padding: 20mm;
      margin: 0 auto;
      page-break-after: always;
    }
    .page:last-child { page-break-after: auto; }

    h1 {
      text-align: center;
      font-size: 22pt;
      margin-bottom: 30px;
      border-bottom: 2px solid #333;
      padding-bottom: 15px;
    }
    h2 {
      font-size: 16pt;
      margin: 20px 0 15px;
      border-left: 4px solid #0066cc;
      padding-left: 10px;
    }
    h3 {
      font-size: 14pt;
      margin: 15px 0 10px;
    }

    .info-table {
      width: 100%;
      border-collapse: collapse;
      margin: 15px 0;
    }
    .info-table th, .info-table td {
      border: 1px solid #333;
      padding: 8px 12px;
      text-align: left;
    }
    .info-table th {
      background-color: #f5f5f5;
      width: 150px;
    }

    .score-table {
      width: 100%;
      border-collapse: collapse;
      margin: 15px 0;
      font-size: 10pt;
    }
    .score-table th, .score-table td {
      border: 1px solid #333;
      padding: 6px 8px;
      text-align: center;
    }
    .score-table th {
      background-color: #f5f5f5;
    }
    .score-table td:first-child {
      text-align: left;
    }

    .score-summary {
      display: flex;
      justify-content: center;
      margin: 20px 0;
      padding: 20px;
      background-color: #f8f9fa;
      border-radius: 8px;
    }
    .score-item {
      text-align: center;
    }
    .score-value {
      font-size: 24pt;
      font-weight: bold;
      color: #0066cc;
    }
    .score-label {
      font-size: 10pt;
      color: #666;
    }

    .grade-box {
      text-align: center;
      padding: 30px;
      margin: 20px 0;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border-radius: 12px;
    }
    .grade-title {
      font-size: 14pt;
      margin-bottom: 10px;
    }
    .grade-value {
      font-size: 36pt;
      font-weight: bold;
    }

    .control-pass { color: #28a745; font-weight: bold; }
    .control-fail { color: #dc3545; font-weight: bold; }

    .building-summary-table {
      width: 100%;
      margin: 20px 0;
    }
    .building-summary-table th {
      background-color: #e8f4fc;
    }

    .footer {
      margin-top: 50px;
      padding-top: 20px;
      border-top: 1px solid #ccc;
      text-align: center;
      font-size: 10pt;
      color: #666;
    }

    @media print {
      body { -webkit-print-color-adjust: exact; }
      .page { margin: 0; padding: 15mm; }
    }
  </style>
</head>
<body>
  <!-- 封面 -->
  <div class="page">
    <div style="text-align: center; padding-top: 80px;">
      <h1 style="border: none; font-size: 28pt; margin-bottom: 40px;">民用建筑无障碍设施<br>认证报告</h1>

      <div style="margin: 60px 0;">
        <p style="font-size: 14pt; margin: 20px 0;">
          <strong>报告编号：</strong>${reportNumber}
        </p>
        <p style="font-size: 14pt; margin: 20px 0;">
          <strong>报告日期：</strong>${reportDate}
        </p>
        <p style="font-size: 14pt; margin: 20px 0;">
          <strong>报告类型：</strong>项目综合报告（含${buildingCount}个建筑）
        </p>
      </div>

      <div style="margin-top: 100px;">
        <p style="font-size: 16pt; font-weight: bold;">${project.project_name}</p>
        <p style="font-size: 12pt; margin-top: 15px;">${project.project_address || ''}</p>
        <p style="font-size: 12pt; margin-top: 10px;">${buildingTypeMap[buildings[0]?.building?.building_type] || ''}</p>
      </div>
    </div>
  </div>

  <!-- 项目概览 -->
  <div class="page">
    <h1>一、项目基本信息</h1>

    <table class="info-table">
      <tr>
        <th>项目名称</th>
        <td>${project.project_name}</td>
        <th>项目编号</th>
        <td>${project.project_code || '-'}</td>
      </tr>
      <tr>
        <th>申请单位</th>
        <td>${project.applicant_name || '-'}</td>
        <th>联系人</th>
        <td>${project.applicant_contact || '-'}</td>
      </tr>
      <tr>
        <th>建筑数量</th>
        <td>${buildingCount} 个</td>
        <th>评价类型</th>
        <td>${version?.version_type === 'initial' ? '初次评价' : version?.version_type === 're_evaluation' ? '复评' : '预评价'}</td>
      </tr>
      <tr>
        <th>项目地址</th>
        <td colspan="3">${project.project_address || '-'}</td>
      </tr>
    </table>

    <h2>1.1 建筑汇总</h2>
    <table class="score-table">
      <thead>
        <tr>
          <th>序号</th>
          <th>建筑名称</th>
          <th>建筑类型</th>
          <th>建筑面积(m²)</th>
          <th>总体得分</th>
          <th>认证等级</th>
        </tr>
      </thead>
      <tbody>
        ${buildings.map((br, i) => `
          <tr>
            <td>${i + 1}</td>
            <td style="text-align: left;">${br.building.building_name}</td>
            <td>${buildingTypeMap[br.building.building_type] || '-'}</td>
            <td>${br.building.floor_area || '-'}</td>
            <td>${br.dimensionScore.total_score?.toFixed(2) || '-'}</td>
            <td class="${br.dimensionScore.determined_grade === 'three_star' ? 'control-pass' : br.dimensionScore.determined_grade === 'two_star' ? 'control-pass' : br.dimensionScore.determined_grade === 'one_star' ? 'control-pass' : 'control-fail'}">${gradeMap[br.dimensionScore.determined_grade] || '不予评级'}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <h2>1.2 项目整体评价</h2>
    <div class="score-summary">
      <div class="score-item" style="margin-right: 60px;">
        <div class="score-value">${avgTotalScore.toFixed(2)}</div>
        <div class="score-label">项目平均得分</div>
      </div>
      <div class="score-item" style="margin-right: 60px;">
        <div class="score-value">${buildingCount}</div>
        <div class="score-label">参评建筑数量</div>
      </div>
      <div class="score-item">
        <div class="score-value">${gradeStats['three_star'] || 0}</div>
        <div class="score-label">三星级(个)</div>
      </div>
    </div>

    <h2>1.3 等级分布</h2>
    <table class="score-table">
      <thead>
        <tr>
          <th>等级</th>
          <th>数量</th>
          <th>占比</th>
        </tr>
      </thead>
      <tbody>
        ${Object.entries(gradeStats).map(([grade, count]) => `
          <tr>
            <td>${gradeMap[grade] || grade}</td>
            <td>${count}</td>
            <td>${((count / buildingCount) * 100).toFixed(1)}%</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  </div>

  <!-- 各建筑详情 -->
  ${buildingDetailsHTML}

  <!-- 认证结论 -->
  <div class="page">
    <h1>三、认证结论</h1>

    <div style="margin: 30px 0; padding: 20px; border: 1px solid #ccc; min-height: 200px;">
      <p style="text-indent: 2em; margin-bottom: 15px;">
        经评价，${project.project_name}项目的无障碍设施符合 T/CNAEC 1304—2022《民用建筑无障碍设施评价标准》要求。
      </p>

      <p style="text-indent: 2em; margin-bottom: 15px;">
        本项目共包含 ${buildingCount} 个建筑，总平均得分为 ${avgTotalScore.toFixed(2)}分。
      </p>

      <p style="text-indent: 2em;">
        其中三星级建筑 ${gradeStats['three_star'] || 0} 个，二星级建筑 ${gradeStats['two_star'] || 0} 个，一星级建筑 ${gradeStats['one_star'] || 0} 个。
      </p>
    </div>

    <div style="margin-top: 100px;">
      <table class="info-table" style="width: 80%; margin: 0 auto;">
        <tr>
          <th style="width: 150px;">认证机构</th>
          <td style="height: 60px;"></td>
        </tr>
        <tr>
          <th>认证工程师</th>
          <td style="height: 60px;"></td>
        </tr>
        <tr>
          <th>认证日期</th>
          <td>${reportDate}</td>
        </tr>
      </table>
    </div>

    <div class="footer">
      <p>本报告仅对本次评价有效</p>
      <p>报告编号：${reportNumber}</p>
    </div>
  </div>
</body>
</html>`;
  }
}

module.exports = new ReportService();
