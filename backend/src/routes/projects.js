const express = require('express');
const { body, query, validationResult } = require('express-validator');
const { Op } = require('sequelize');
const { Project, ProjectVersion, Building, User } = require('../models');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

// 所有路由都需要认证
router.use(authenticate);

// 生成项目编号
const generateProjectCode = async () => {
  const date = new Date();
  const year = date.getFullYear();
  const prefix = `HT-${year}`;
  
  const count = await Project.count({
    where: {
      project_code: {
        [Op.like]: `${prefix}%`
      }
    }
  });
  
  return `${prefix}-${String(count + 1).padStart(3, '0')}`;
};

// 创建项目
router.post('/', [
  body('projectName').trim().notEmpty().withMessage('项目名称不能为空'),
  body('evaluationType').isIn(['initial', 're_evaluation', 'pre']).withMessage('评价类型无效'),
  body('buildings').isArray({ min: 1 }).withMessage('至少需要一个建筑')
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

    const {
      projectName,
      applicantName,
      applicantContact,
      applicantPhone,
      projectAddress,
      evaluationType,
      buildings
    } = req.body;

    const projectCode = await generateProjectCode();

    // 创建项目
    const project = await Project.create({
      project_code: projectCode,
      project_name: projectName,
      applicant_name: applicantName,
      applicant_contact: applicantContact,
      applicant_phone: applicantPhone,
      project_address: projectAddress,
      evaluation_type: evaluationType,
      created_by: req.user.userId
    });

    // 创建初始版本
    const version = await ProjectVersion.create({
      project_id: project.id,
      version_number: 1,
      version_type: evaluationType,
      status: 'draft',
      created_by: req.user.userId
    });

    // 更新项目当前版本
    await project.update({ current_version_id: version.id });

    // 创建建筑
    const buildingPromises = buildings.map((b, index) => Building.create({
      version_id: version.id,
      building_name: b.buildingName,
      building_type: b.buildingType,
      floor_area: b.floorArea,
      building_height: b.buildingHeight,
      floor_count: b.floorCount,
      completion_date: b.completionDate,
      is_within_one_year: b.isWithinOneYear !== false,
      address: b.address,
      sort_order: index
    }));

    await Promise.all(buildingPromises);

    res.status(201).json({
      code: 200,
      message: '项目创建成功',
      data: {
        projectId: project.id,
        versionId: version.id,
        projectCode: projectCode,
        status: 'draft'
      }
    });
  } catch (error) {
    console.error('创建项目错误:', error);
    res.status(500).json({
      code: 500,
      message: '创建项目过程发生错误',
      data: null
    });
  }
});

// 获取项目列表
router.get('/', [
  query('page').optional().isInt({ min: 1 }).withMessage('页码必须为正整数'),
  query('size').optional().isInt({ min: 1, max: 100 }).withMessage('每页数量必须在1-100之间'),
  query('status').optional().isString(),
  query('keyword').optional().isString()
], async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const size = parseInt(req.query.size) || 20;
    const { status, keyword } = req.query;

    const where = {};
    
    // 非管理员只能看自己的项目
    if (req.user.role !== 'admin') {
      where.created_by = req.user.userId;
    }

    if (keyword) {
      where[Op.or] = [
        { project_name: { [Op.like]: `%${keyword}%` } },
        { project_code: { [Op.like]: `%${keyword}%` } },
        { applicant_name: { [Op.like]: `%${keyword}%` } }
      ];
    }

    const { count, rows } = await Project.findAndCountAll({
      where,
      include: [
        {
          model: ProjectVersion,
          as: 'versions',
          where: status ? { status } : undefined,
          required: false,
          include: [{
            model: User,
            as: 'creator',
            attributes: ['real_name']
          }]
        }
      ],
      order: [['created_at', 'DESC']],
      limit: size,
      offset: (page - 1) * size
    });

    const list = rows.map(p => {
      const currentVersion = p.versions?.find(v => v.id === p.current_version_id);
      return {
        projectId: p.id,
        projectName: p.project_name,
        projectCode: p.project_code,
        applicantName: p.applicant_name,
        evaluationType: p.evaluation_type,
        status: currentVersion?.status || 'draft',
        createdAt: p.created_at,
        engineerName: currentVersion?.creator?.real_name
      };
    });

    res.json({
      code: 200,
      message: 'success',
      data: {
        total: count,
        page,
        size,
        list
      }
    });
  } catch (error) {
    console.error('获取项目列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取项目列表过程发生错误',
      data: null
    });
  }
});

// 获取项目详情
router.get('/:projectId', async (req, res) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findByPk(projectId, {
      include: [
        {
          model: ProjectVersion,
          as: 'versions',
          include: [
            {
              model: Building,
              as: 'buildings'
            },
            {
              model: User,
              as: 'creator',
              attributes: ['real_name']
            }
          ]
        }
      ]
    });

    if (!project) {
      return res.status(404).json({
        code: 404,
        message: '项目不存在',
        data: null
      });
    }

    // 权限检查
    if (req.user.role !== 'admin' && project.created_by !== req.user.userId) {
      return res.status(403).json({
        code: 403,
        message: '无权访问此项目',
        data: null
      });
    }

    const currentVersion = project.versions.find(v => v.id === project.current_version_id);

    res.json({
      code: 200,
      message: 'success',
      data: {
        projectId: project.id,
        projectName: project.project_name,
        projectCode: project.project_code,
        applicantName: project.applicant_name,
        applicantContact: project.applicant_contact,
        applicantPhone: project.applicant_phone,
        projectAddress: project.project_address,
        evaluationType: project.evaluation_type,
        status: currentVersion?.status || 'draft',
        progress: {
          control: currentVersion?.progress_control || 0,
          system: currentVersion?.progress_system || 0,
          facility: currentVersion?.progress_facility || 0
        },
        buildings: (currentVersion?.buildings || []).map(b => {
          // 动态判定竣工是否未满一年
          let isWithinOneYear = false;
          if (b.completion_date) {
            const now = new Date();
            const compDate = new Date(b.completion_date);
            if (!isNaN(compDate.getTime())) {
              const oneYearLater = new Date(compDate);
              oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);
              isWithinOneYear = now < oneYearLater;
            }
          }
          return {
            buildingId: b.id,
            buildingName: b.building_name,
            buildingType: b.building_type,
            floorArea: b.floor_area,
            buildingHeight: b.building_height,
            floorCount: b.floor_count,
            completionDate: b.completion_date,
            isWithinOneYear,
            address: b.address
          };
        }),
        createdAt: project.created_at,
        engineerName: currentVersion?.creator?.real_name
      }
    });
  } catch (error) {
    console.error('获取项目详情错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取项目详情过程发生错误',
      data: null
    });
  }
});

// 更新项目状态
router.patch('/:projectId/status', [
  body('status').isIn(['draft', 'submitted', 'scoring', 'scored', 'calculated', 'completed']).withMessage('无效的状态')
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

    const { projectId } = req.params;
    const { status } = req.body;

    const project = await Project.findByPk(projectId, {
      include: [{
        model: ProjectVersion,
        as: 'versions'
      }]
    });

    if (!project) {
      return res.status(404).json({
        code: 404,
        message: '项目不存在',
        data: null
      });
    }

    // 权限检查
    if (req.user.role !== 'admin' && project.created_by !== req.user.userId) {
      return res.status(403).json({
        code: 403,
        message: '无权修改此项目',
        data: null
      });
    }

    const currentVersion = project.versions.find(v => v.id === project.current_version_id);
    
    if (!currentVersion) {
      return res.status(404).json({
        code: 404,
        message: '当前版本不存在',
        data: null
      });
    }

    const updateData = { status };
    
    if (status === 'submitted') {
      updateData.submitted_at = new Date();
    } else if (status === 'completed') {
      updateData.completed_at = new Date();
    }

    await currentVersion.update(updateData);

    res.json({
      code: 200,
      message: '状态更新成功',
      data: {
        projectId,
        status
      }
    });
  } catch (error) {
    console.error('更新项目状态错误:', error);
    res.status(500).json({
      code: 500,
      message: '更新状态过程发生错误',
      data: null
    });
  }
});

// 创建复评版本
router.post('/:projectId/re-evaluation', async (req, res) => {
  try {
    const { projectId } = req.params;
    const { remark } = req.body;

    const project = await Project.findByPk(projectId, {
      include: [{
        model: ProjectVersion,
        as: 'versions'
      }]
    });

    if (!project) {
      return res.status(404).json({
        code: 404,
        message: '项目不存在',
        data: null
      });
    }

    // 权限检查
    if (req.user.role !== 'admin' && project.created_by !== req.user.userId) {
      return res.status(403).json({
        code: 403,
        message: '无权操作此项目',
        data: null
      });
    }

    const currentVersion = project.versions.find(v => v.id === project.current_version_id);
    const newVersionNumber = (currentVersion?.version_number || 1) + 1;

    // 创建新版本
    const newVersion = await ProjectVersion.create({
      project_id: projectId,
      version_number: newVersionNumber,
      version_type: 're_evaluation',
      status: 'draft',
      previous_version_id: currentVersion?.id,
      remark,
      created_by: req.user.userId
    });

    // 复制建筑信息
    if (currentVersion?.buildings) {
      const buildingPromises = currentVersion.buildings.map((b, index) => Building.create({
        version_id: newVersion.id,
        building_name: b.building_name,
        building_type: b.building_type,
        floor_area: b.floor_area,
        building_height: b.building_height,
        floor_count: b.floor_count,
        completion_date: b.completion_date,
        is_within_one_year: b.is_within_one_year,
        address: b.address,
        sort_order: index
      }));

      await Promise.all(buildingPromises);
    }

    // 更新项目当前版本
    await project.update({ current_version_id: newVersion.id });

    res.json({
      code: 200,
      message: '复评版本创建成功',
      data: {
        projectId,
        versionId: newVersion.id,
        versionNumber: newVersionNumber,
        status: 'draft'
      }
    });
  } catch (error) {
    console.error('创建复评版本错误:', error);
    res.status(500).json({
      code: 500,
      message: '创建复评版本过程发生错误',
      data: null
    });
  }
});

// 更新项目基本信息及建筑列表
router.put('/:projectId', [
  body('projectName').trim().optional().notEmpty().withMessage('项目名称不能为空'),
  body('applicantName').trim().optional(),
  body('applicantContact').trim().optional(),
  body('projectAddress').trim().optional(),
  body('buildings').optional().isArray().withMessage('建筑必须是数组')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ code: 400, message: errors.array()[0].msg, data: null });
    }

    const { projectId } = req.params;
    const { projectName, applicantName, applicantContact, projectAddress, buildings } = req.body;

    const project = await Project.findByPk(projectId, {
      include: [{ model: ProjectVersion, as: 'versions', order: [['version_number', 'DESC']] }]
    });
    if (!project) {
      return res.status(404).json({ code: 404, message: '项目不存在', data: null });
    }
    if (req.user.role !== 'admin' && project.created_by !== req.user.userId) {
      return res.status(403).json({ code: 403, message: '无权修改此项目', data: null });
    }

    // 更新项目基本信息
    await project.update({
      ...(projectName !== undefined && { project_name: projectName }),
      ...(applicantName !== undefined && { applicant_name: applicantName }),
      ...(applicantContact !== undefined && { applicant_contact: applicantContact }),
      ...(projectAddress !== undefined && { project_address: projectAddress })
    });

    // 更新建筑列表（如有传入 buildings）
    if (Array.isArray(buildings)) {
      const currentVersion = project.current_version_id && project.versions
        ? project.versions.find(v => v.id === project.current_version_id) || project.versions[0]
        : project.versions?.[0];

      if (!currentVersion) {
        return res.status(400).json({ code: 400, message: '项目版本不存在，无法更新建筑', data: null });
      }

      // 获取已有建筑
      const existingBuildings = await Building.findAll({ where: { version_id: currentVersion.id } });
      const existingIds = existingBuildings.map(b => b.id.toString());
      const incomingIds = buildings.filter(b => b.buildingId).map(b => b.buildingId.toString());

      // 删除：前端未传回的建筑 → 删除
      const toDelete = existingIds.filter(id => !incomingIds.includes(id));
      if (toDelete.length > 0) {
        await Building.destroy({ where: { id: { [Op.in]: toDelete }, version_id: currentVersion.id } });
      }

      // 更新已有建筑 + 创建新建筑
      for (const b of buildings) {
        if (b.buildingId && existingIds.includes(b.buildingId.toString())) {
          // 更新
          await Building.update(
            {
              building_name: b.buildingName,
              building_type: b.buildingType,
              floor_area: b.floorArea,
              completion_date: b.completionDate || null
            },
            { where: { id: b.buildingId, version_id: currentVersion.id } }
          );
        } else if (!b.buildingId) {
          // 新建
          await Building.create({
            version_id: currentVersion.id,
            building_name: b.buildingName,
            building_type: b.buildingType,
            floor_area: b.floorArea || null,
            completion_date: b.completionDate || null
          });
        }
      }
    }

    res.json({
      code: 200,
      message: '项目信息更新成功',
      data: { projectId: project.id }
    });
  } catch (error) {
    console.error('更新项目错误:', error);
    res.status(500).json({ code: 500, message: '更新项目过程发生错误', data: null });
  }
});

// 删除项目
router.delete('/:projectId', async (req, res) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findByPk(projectId);
    if (!project) {
      return res.status(404).json({ code: 404, message: '项目不存在', data: null });
    }
    if (req.user.role !== 'admin' && project.created_by !== req.user.userId) {
      return res.status(403).json({ code: 403, message: '无权删除此项目', data: null });
    }
    // 级联删除版本、建筑等由数据库外键处理，这里只删项目主记录
    await project.destroy();
    res.json({ code: 200, message: '项目已删除', data: { projectId } });
  } catch (error) {
    console.error('删除项目错误:', error);
    res.status(500).json({ code: 500, message: '删除项目过程发生错误', data: null });
  }
});

// 获取项目的建筑列表
router.get('/:projectId/buildings', async (req, res) => {
  try {
    const { projectId } = req.params;

    const project = await Project.findByPk(projectId, {
      include: [
        {
          model: ProjectVersion,
          as: 'versions',
          include: [
            {
              model: Building,
              as: 'buildings'
            }
          ]
        }
      ]
    });

    if (!project) {
      return res.status(404).json({
        code: 404,
        message: '项目不存在',
        data: null
      });
    }

    // 权限检查
    if (req.user.role !== 'admin' && project.created_by !== req.user.userId) {
      return res.status(403).json({
        code: 403,
        message: '无权访问此项目',
        data: null
      });
    }

    // 优先取 current_version_id 对应的版本，没有则取第一个版本
    let currentVersion = null;
    if (project.current_version_id) {
      currentVersion = project.versions?.find(v => v.id === project.current_version_id);
    }
    if (!currentVersion) {
      currentVersion = project.versions?.[0];
    }
    const buildings = currentVersion?.buildings || [];

    // 动态判定竣工是否未满一年（与 calculate.js 逻辑一致）
    res.json({
      code: 200,
      message: 'success',
      data: buildings.map(b => {
        // 根据 completion_date 实时计算，而非依赖数据库字段
        let isWithinOneYear = false;
        if (b.completion_date) {
          const now = new Date();
          const compDate = new Date(b.completion_date);
          if (!isNaN(compDate.getTime())) {
            const oneYearLater = new Date(compDate);
            oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);
            isWithinOneYear = (now < oneYearLater);
          }
        }
        return {
          id: b.id,
          buildingName: b.building_name,
          buildingType: b.building_type,
          floorArea: b.floor_area,
          buildingHeight: b.building_height,
          floorCount: b.floor_count,
          completionDate: b.completion_date,
          isWithinOneYear,
          address: b.address
        };
      })
    });
  } catch (error) {
    console.error('获取建筑列表错误:', error);
    res.status(500).json({
      code: 500,
      message: '获取建筑列表过程发生错误',
      data: null
    });
  }
});

module.exports = router;
