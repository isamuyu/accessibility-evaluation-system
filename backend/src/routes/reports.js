const express = require('express');
const path = require('path');
const { body, validationResult } = require('express-validator');
const { Report, Building, Project, DimensionScore } = require('../models');
const reportService = require('../services/reportService');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// ── 下载报告（放在全局 authenticate 之前，内部手动校验 token）──
router.get('/:reportId/download', async (req, res) => {
  // 手动认证：支持 Header 或 query 参数传递 token
  try {
    // 如果 URL 中带了 token 参数，临时设置到 header 中
    if (req.query.token && !req.headers.authorization) {
      req.headers.authorization = `Bearer ${req.query.token}`;
    }
    // 用 Promise 包装 authenticate 中间件（它调用 next() 而不是返回 Promise）
    await new Promise((resolve, reject) => {
      authenticate(req, res, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  } catch (e) {
    return res.status(401).json({ code: 401, message: '未提供认证令牌', data: null });
  }

  try {
    const { reportId } = req.params;

    const report = await Report.findByPk(reportId);
    if (!report) {
      return res.status(404).json({
        code: 404,
        message: '报告不存在',
        data: null
      });
    }

    const filePath = report.file_path;
    const isHTML = filePath.endsWith('.html');

    if (isHTML) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(report.report_number + '.html')}"`);
    } else {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(report.report_number + '.pdf')}"`);
    }

    res.sendFile(path.resolve(filePath), (err) => {
      if (err) {
        console.error('发送文件失败:', err);
        if (!res.headersSent) {
          res.status(404).json({ code: 404, message: '文件不存在', data: null });
        }
      }
    });
  } catch (error) {
    console.error('下载报告错误:', error);
    if (!res.headersSent) {
      res.status(500).json({
        code: 500,
        message: '下载报告过程发生错误',
        data: null
      });
    }
  }
});

// ── 全局认证（影响以下所有路由）──
router.use(authenticate);

// ── 生成报告 ──
router.post('/generate', [
  body('buildingId').notEmpty().withMessage('建筑ID不能为空'),
  body('dimensionScoreId').notEmpty().withMessage('计算结果ID不能为空')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        code: 400,
        message: errors.array()[0].msg,
        data: null
      });
    }

    const { buildingId, dimensionScoreId, reportType = 'full' } = req.body;

    // 验证建筑存在
    const building = await Building.findByPk(buildingId);
    if (!building) {
      return res.status(404).json({
        code: 404,
        message: '建筑不存在',
        data: null
      });
    }

    // 验证计算结果存在
    const dimensionScore = await DimensionScore.findByPk(dimensionScoreId);
    if (!dimensionScore) {
      return res.status(404).json({
        code: 404,
        message: '计算结果不存在',
        data: null
      });
    }

    // 生成报告（HTML格式）
    const result = await reportService.generateReport(
      buildingId,
      dimensionScoreId,
      req.user.userId
    );

    // 保存报告记录
    const report = await Report.create({
      building_id: buildingId,
      dimension_score_id: dimensionScoreId,
      report_number: result.reportNumber,
      report_type: reportType,
      file_path: result.filePath,
      file_size: result.fileSize,
      generated_by: req.user.userId
    });

    res.json({
      code: 200,
      message: '报告生成成功',
      data: {
        reportId: report.id,
        reportNumber: result.reportNumber,
        downloadUrl: `/api/reports/${report.id}/download`,
        generatedAt: new Date()
      }
    });
  } catch (error) {
    console.error('生成报告错误:', error);
    res.status(500).json({
      code: 500,
      message: '生成报告过程发生错误: ' + error.message,
      data: null
    });
  }
});

// ── 生成项目级报告（包含所有建筑）──
router.post('/generate-project', [
  body('projectId').notEmpty().withMessage('项目ID不能为空')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        code: 400,
        message: errors.array()[0].msg,
        data: null
      });
    }

    const { projectId, reportType = 'project' } = req.body;

    // 验证项目存在
    const project = await Project.findByPk(projectId);
    if (!project) {
      return res.status(404).json({
        code: 404,
        message: '项目不存在',
        data: null
      });
    }

    // 生成项目报告
    const result = await reportService.generateProjectReport(
      projectId,
      req.user.userId
    );

    // 保存报告记录（建筑ID为空，表示是项目级报告）
    const report = await Report.create({
      building_id: null,
      dimension_score_id: null,
      report_number: result.reportNumber,
      report_type: reportType,
      file_path: result.filePath,
      file_size: result.fileSize,
      generated_by: req.user.userId
    });

    res.json({
      code: 200,
      message: '项目报告生成成功',
      data: {
        reportId: report.id,
        reportNumber: result.reportNumber,
        downloadUrl: `/api/reports/${report.id}/download`,
        buildingCount: result.buildingCount,
        generatedAt: new Date()
      }
    });
  } catch (error) {
    console.error('生成项目报告错误:', error);
    res.status(500).json({
      code: 500,
      message: '生成项目报告过程发生错误: ' + error.message,
      data: null
    });
  }
});

// ── 获取项目级报告列表 ──
router.get('/project-list/:projectId', async (req, res) => {
  try {
    const { projectId } = req.params;

    // 获取项目的当前版本
    const project = await Project.findByPk(projectId);
    if (!project) {
      return res.status(404).json({
        code: 404,
        message: '项目不存在',
        data: null
      });
    }

    // 获取该项目当前版本下所有建筑
    const buildings = await Building.findAll({
      where: { version_id: project.current_version_id },
      attributes: ['id']
    });
    const buildingIds = buildings.map(b => b.id);

    // 获取这些建筑的所有报告
    const reports = await Report.findAll({
      where: {
        building_id: buildingIds.length > 0 ? buildingIds : ['']
      },
      include: [
        {
          model: Building,
          as: 'building',
          attributes: ['id', 'building_name', 'building_type']
        },
        {
          model: DimensionScore,
          as: 'dimensionScore'
        }
      ],
      order: [['generated_at', 'DESC']]
    });

    // 单独预加载所有涉及的建筑
    const buildingMap = {};
    const allBuildingIds = [...new Set(reports.map(r => r.building_id).filter(Boolean))];
    if (allBuildingIds.length > 0) {
      const buildingsData = await Building.findAll({
        where: { id: allBuildingIds },
        attributes: ['id', 'building_name', 'building_type']
      });
      buildingsData.forEach(b => { buildingMap[b.id] = b; });
    }

    // 获取项目级报告（通过项目代号前缀过滤）
    const projectCodePrefix = project.project_code + '-';
    const projectReports = await Report.findAll({
      where: {
        report_type: 'project',
        report_number: {
          [require('sequelize').Op.like]: projectCodePrefix + '%'
        }
      },
      order: [['generated_at', 'DESC']]
    });

    // 合并建筑报告和项目级报告
    const list = [
      ...reports.map(r => {
        const b = r.building || buildingMap[r.building_id] || buildingMap[String(r.building_id)];
        return {
          reportId: r.id,
          reportNumber: r.report_number,
          reportType: r.report_type,
          fileSize: r.file_size,
          generatedAt: r.generated_at,
          buildingName: b?.building_name || '',
          buildingType: b?.building_type || '',
          fileType: r.file_path?.endsWith('.html') ? 'html' : 'pdf',
          q1Score: r.dimensionScore?.q1_score,
          q2Score: r.dimensionScore?.q2_score,
          q3Score: r.dimensionScore?.q3_score,
          q4Score: r.dimensionScore?.q4_score,
          q5Score: r.dimensionScore?.q5_score,
          totalScore: r.dimensionScore?.total_score,
          grade: r.dimensionScore?.determined_grade
        };
      }),
      ...projectReports.map(r => ({
        reportId: r.id,
        reportNumber: r.report_number,
        reportType: r.report_type,
        fileSize: r.file_size,
        generatedAt: r.generated_at,
        buildingName: '(项目级报告)',
        buildingType: '',
        fileType: r.file_path?.endsWith('.html') ? 'html' : 'pdf'
      }))
    ];

    res.json({
      code: 200,
      message: 'success',
      data: {
        projectId,
        list,
        buildingCount: buildingIds.length
      }
    });
  } catch (error) {
    console.error('获取项目报告列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取项目报告列表过程发生错误: ' + error.message,
      data: null
    });
  }
});

// ── 获取报告列表 ──
router.get('/list/:buildingId', async (req, res) => {
  try {
    const { buildingId } = req.params;

    const reports = await Report.findAll({
      where: { building_id: buildingId },
      include: [
        {
          model: Building,
          as: 'building',
          attributes: ['id', 'building_name', 'building_type']
        },
        {
          model: DimensionScore,
          as: 'dimensionScore'
        }
      ],
      order: [['generated_at', 'DESC']]
    });

    // 单独预加载所有涉及的建筑，防止 include 关联失效
    const buildingMap = {};
    const allBuildingIds = [...new Set(reports.map(r => r.building_id))];
    if (allBuildingIds.length > 0) {
      const buildings = await Building.findAll({
        where: { id: allBuildingIds },
        attributes: ['id', 'building_name', 'building_type']
      });
      buildings.forEach(b => { buildingMap[b.id] = b; });
    }

    const list = reports.map(r => {
      const b = r.building || buildingMap[r.building_id] || buildingMap[String(r.building_id)];
      return {
        reportId: r.id,
        reportNumber: r.report_number,
        reportType: r.report_type,
        fileSize: r.file_size,
        generatedAt: r.generated_at,
        buildingName: b?.building_name || '',
        buildingType: b?.building_type || '',
        // 文件类型（html 或 pdf）
        fileType: r.file_path?.endsWith('.html') ? 'html' : 'pdf',
        // 分项分数
        q1Score: r.dimensionScore?.q1_score,
        q2Score: r.dimensionScore?.q2_score,
        q3Score: r.dimensionScore?.q3_score,
        q4Score: r.dimensionScore?.q4_score,
        q5Score: r.dimensionScore?.q5_score,
        totalScore: r.dimensionScore?.total_score,
        grade: r.dimensionScore?.determined_grade
      };
    });

    res.json({
      code: 200,
      message: 'success',
      data: {
        buildingId,
        list
      }
    });
  } catch (error) {
    console.error('获取报告列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取报告列表过程发生错误: ' + error.message,
      data: null
    });
  }
});

module.exports = router;
