const sequelize = require('../config/database');

// 导入所有模型
const User = require('./User');
const Project = require('./Project');
const ProjectVersion = require('./ProjectVersion');
const Building = require('./Building');
const StandardClause = require('./StandardClause');
const FacilityCategory = require('./FacilityCategory');
const ControlItemCheck = require('./ControlItemCheck');
const ScoreItem = require('./ScoreItem');
const Facility = require('./Facility');
const FacilityScore = require('./FacilityScore');
const FacilityModeCategory = require('./FacilityModeCategory');
const FacilityModeClause = require('./FacilityModeClause');
const FacilityModeInstance = require('./FacilityModeInstance');
const FacilityModeCheck = require('./FacilityModeCheck');
const DimensionScore = require('./DimensionScore');
const Report = require('./Report');
const FileRecord = require('./FileRecord');

// 定义关联关系

// User - Project
User.hasMany(Project, { foreignKey: 'created_by', as: 'projects' });
Project.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

// Project - ProjectVersion
Project.hasMany(ProjectVersion, { foreignKey: 'project_id', as: 'versions' });
ProjectVersion.belongsTo(Project, { foreignKey: 'project_id', as: 'project' });

// ProjectVersion - User (creator)
ProjectVersion.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
User.hasMany(ProjectVersion, { foreignKey: 'created_by', as: 'versions' });

// ProjectVersion - Building
ProjectVersion.hasMany(Building, { foreignKey: 'version_id', as: 'buildings' });
Building.belongsTo(ProjectVersion, { foreignKey: 'version_id', as: 'version' });

// Building - ControlItemCheck
Building.hasMany(ControlItemCheck, { foreignKey: 'building_id', as: 'controlChecks' });
ControlItemCheck.belongsTo(Building, { foreignKey: 'building_id', as: 'building' });

// StandardClause - ControlItemCheck
StandardClause.hasMany(ControlItemCheck, { foreignKey: 'clause_id', as: 'controlChecks' });
ControlItemCheck.belongsTo(StandardClause, { foreignKey: 'clause_id', as: 'clause' });

// Building - ScoreItem
Building.hasMany(ScoreItem, { foreignKey: 'building_id', as: 'scoreItems' });
ScoreItem.belongsTo(Building, { foreignKey: 'building_id', as: 'building' });

// StandardClause - ScoreItem
StandardClause.hasMany(ScoreItem, { foreignKey: 'clause_id', as: 'scoreItems' });
ScoreItem.belongsTo(StandardClause, { foreignKey: 'clause_id', as: 'clause' });

// Building - Facility
Building.hasMany(Facility, { foreignKey: 'building_id', as: 'facilities' });
Facility.belongsTo(Building, { foreignKey: 'building_id', as: 'building' });

// FacilityCategory - Facility
FacilityCategory.hasMany(Facility, { foreignKey: 'category_code', sourceKey: 'category_code', as: 'facilities' });
Facility.belongsTo(FacilityCategory, { foreignKey: 'category_code', targetKey: 'category_code', as: 'category' });

// Facility - FacilityScore
Facility.hasMany(FacilityScore, { foreignKey: 'facility_id', as: 'scores' });
FacilityScore.belongsTo(Facility, { foreignKey: 'facility_id', as: 'facility' });

// StandardClause - FacilityScore
StandardClause.hasMany(FacilityScore, { foreignKey: 'clause_id', as: 'facilityScores' });
FacilityScore.belongsTo(StandardClause, { foreignKey: 'clause_id', as: 'clause' });

// Building - DimensionScore
Building.hasMany(DimensionScore, { foreignKey: 'building_id', as: 'dimensionScores' });
DimensionScore.belongsTo(Building, { foreignKey: 'building_id', as: 'building' });

// Building - Report
Building.hasMany(Report, { foreignKey: 'building_id', as: 'reports' });
Report.belongsTo(Building, { foreignKey: 'building_id', as: 'building' });

// DimensionScore - Report
DimensionScore.hasMany(Report, { foreignKey: 'dimension_score_id', as: 'reports' });
Report.belongsTo(DimensionScore, { foreignKey: 'dimension_score_id', as: 'dimensionScore' });

// FacilityModeCategory - FacilityModeClause
FacilityModeCategory.hasMany(FacilityModeClause, { foreignKey: 'category_code', sourceKey: 'category_code', as: 'clauses' });
FacilityModeClause.belongsTo(FacilityModeCategory, { foreignKey: 'category_code', targetKey: 'category_code', as: 'category' });

// FacilityModeInstance - FacilityModeCheck
FacilityModeInstance.hasMany(FacilityModeCheck, { foreignKey: 'instance_id', as: 'checks' });
FacilityModeCheck.belongsTo(FacilityModeInstance, { foreignKey: 'instance_id', as: 'instance' });

// FacilityModeClause - FacilityModeCheck
FacilityModeClause.hasMany(FacilityModeCheck, { foreignKey: 'clause_id', as: 'checks' });
FacilityModeCheck.belongsTo(FacilityModeClause, { foreignKey: 'clause_id', as: 'clause' });

// Building - FacilityModeInstance
Building.hasMany(FacilityModeInstance, { foreignKey: 'building_id', as: 'facilityModeInstances' });
FacilityModeInstance.belongsTo(Building, { foreignKey: 'building_id', as: 'building' });

module.exports = {
  sequelize,
  User,
  Project,
  ProjectVersion,
  Building,
  StandardClause,
  FacilityCategory,
  ControlItemCheck,
  ScoreItem,
  Facility,
  FacilityScore,
  DimensionScore,
  Report,
  FileRecord,
  FacilityModeCategory,
  FacilityModeClause,
  FacilityModeInstance,
  FacilityModeCheck
};
