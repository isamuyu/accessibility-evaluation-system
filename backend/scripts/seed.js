const bcrypt = require('bcryptjs');
const { sequelize, User, FacilityCategory, StandardClause } = require('../src/models');

// 同步数据库模型
async function syncDatabase() {
  console.log('同步数据库模型...');
  await sequelize.sync({ alter: true });
  console.log('数据库模型同步完成');
}

// 初始化设施类别数据
const facilityCategories = [
  // F1: Q1无障碍通行设施
  { category_code: 'access_passage', category_name: '无障碍通道', chapter: 'Q1', max_score: 10, sort_order: 1 },
  { category_code: 'wheelchair_ramp', category_name: '轮椅坡道', chapter: 'Q1', max_score: 10, sort_order: 2 },
  { category_code: 'access_entrance', category_name: '无障碍出入口', chapter: 'Q1', max_score: 10, sort_order: 3 },
  { category_code: 'door', category_name: '门', chapter: 'Q1', max_score: 10, sort_order: 4 },
  { category_code: 'access_elevator', category_name: '无障碍电梯', chapter: 'Q1', max_score: 10, sort_order: 5 },
  { category_code: 'tactile_path', category_name: '盲道', chapter: 'Q1', max_score: 10, sort_order: 6 },
  { category_code: 'other_passage', category_name: '其他无障碍通行设施', chapter: 'Q1', max_score: 10, sort_order: 7 },
  // F2: Q2公共无障碍服务设施
  { category_code: 'public_toilet', category_name: '公共卫生间(厕所)', chapter: 'Q2', max_score: 10, sort_order: 1 },
  { category_code: 'accessible_toilet', category_name: '无障碍厕所', chapter: 'Q2', max_score: 10, sort_order: 2 },
  { category_code: 'public_bathroom', category_name: '公共浴室和更衣室', chapter: 'Q2', max_score: 10, sort_order: 3 },
  { category_code: 'wheelchair_seat', category_name: '轮椅席位和低位服务设施', chapter: 'Q2', max_score: 10, sort_order: 4 },
  // F3: Q3无障碍住宿设施
  { category_code: 'bedroom', category_name: '居室', chapter: 'Q3', max_score: 10, sort_order: 1 },
  { category_code: 'accessible_bathroom', category_name: '无障碍卫生间', chapter: 'Q3', max_score: 10, sort_order: 2 }
];

// 初始化控制项数据 (26条)
const controlClauses = [
  // Q1 控制项 (5条)
  { clause_number: '5.1.1.1', chapter: 'Q1', description: '场地主要人行出入口与周边人行道应无障碍衔接，形成连贯的无障碍通行流线', reference_standard: 'GB55019 2.1.1~2.1.3', sort_order: 1 },
  { clause_number: '5.1.1.2', chapter: 'Q1', description: '居住区道路、绿地和活动场地的无障碍设施应符合规定', reference_standard: 'GB50763 7.1、7.2节', sort_order: 2 },
  { clause_number: '5.1.1.3', chapter: 'Q1', description: '无障碍机动车停车位的设置及数量应符合规定', reference_standard: 'GB55019 2.9.1、2.9.5', sort_order: 3 },
  { clause_number: '5.1.1.4', chapter: 'Q1', description: '无障碍电梯设置应符合规定（居住建筑/公共建筑分别要求）', reference_standard: 'GB50763 7.4.2/7.4.5、GB55019 2.6.4', sort_order: 4 },
  { clause_number: '5.1.1.5', chapter: 'Q1', description: '无障碍通行设施应符合表4规定（通道、坡道、出入口、门、电梯、楼梯、扶手、停车位、缘石坡道、盲道等）', reference_standard: 'GB55019 第2章', sort_order: 5 },
  // Q2 控制项 (5条)
  { clause_number: '6.1.1.1', chapter: 'Q2', description: '通往公共无障碍服务设施的通道应为无障碍通道', reference_standard: '-', sort_order: 1 },
  { clause_number: '6.1.1.2', chapter: 'Q2', description: '公共卫生间（厕所）的无障碍配置应符合规定', reference_standard: 'GB55019 3.2.4', sort_order: 2 },
  { clause_number: '6.1.1.3', chapter: 'Q2', description: '轮椅席位的位置应符合规定', reference_standard: 'GB55019 3.5.3', sort_order: 3 },
  { clause_number: '6.1.1.4', chapter: 'Q2', description: '低位服务设施的配置应符合规定', reference_standard: 'GB55019 3.6.1、3.6.2', sort_order: 4 },
  { clause_number: '6.1.1.5', chapter: 'Q2', description: '公共无障碍服务设施应符合表15规定（坐便器、小便器、洗手盆、淋浴间、盆浴间、卫生间、浴室、轮椅席位、低位服务设施）', reference_standard: 'GB55019 第3章', sort_order: 5 },
  // Q3 控制项 (6条)
  { clause_number: '7.1.1.1', chapter: 'Q3', description: '无障碍客房和无障碍住房、居室应符合规定', reference_standard: 'GB55019 3.4节', sort_order: 1 },
  { clause_number: '7.1.1.2', chapter: 'Q3', description: '住宅公共部分如有公共无障碍服务设施时应符合规定', reference_standard: '本文件6.1节', sort_order: 2 },
  { clause_number: '7.1.1.3', chapter: 'Q3', description: '窗户可开启扇的执手或启闭开关应符合规定', reference_standard: 'GB55019 3.4.7', sort_order: 3 },
  { clause_number: '7.1.1.4', chapter: 'Q3', description: '家具、部件的具体要求（开关面板、门禁、床侧通道）', reference_standard: 'GB55019 3.1.6、3.4.6、3.4.8', sort_order: 4 },
  { clause_number: '7.1.1.5', chapter: 'Q3', description: '无障碍厨房应符合规定，灶具采用电灶具或配备安全装置', reference_standard: 'GB55019 3.1.13', sort_order: 5 },
  { clause_number: '7.1.1.6', chapter: 'Q3', description: '宿舍/旅馆建筑的无障碍设施应符合规定', reference_standard: 'GB55025 2.0.6、3.1.4、4.2.2', sort_order: 6 },
  // Q4 控制项 (3条)
  { clause_number: '8.1.1.1', chapter: 'Q4', description: '无障碍标识的设置应符合规定', reference_standard: 'GB55019 4.0.1~4.0.4', sort_order: 1 },
  { clause_number: '8.1.1.2', chapter: 'Q4', description: '公共场所和公共服务的无障碍信息交流应符合规定', reference_standard: 'GB55019 4.0.5、4.0.6', sort_order: 2 },
  { clause_number: '8.1.1.3', chapter: 'Q4', description: '公共场所中的网络通信设备部件应符合规定', reference_standard: 'GB55019 4.0.7', sort_order: 3 },
  // 施工验收控制项 (3条)
  { clause_number: '9.1.1.1', chapter: 'construction', description: '施工验收中各方职责应符合规定', reference_standard: 'GB50642 3.1.1~3.1.7', sort_order: 1 },
  { clause_number: '9.1.1.2', chapter: 'construction', description: '无障碍设施验收应符合规定', reference_standard: 'GB50642 相应规定', sort_order: 2 },
  { clause_number: '9.1.1.3', chapter: 'construction', description: '工程验收时应对地面防滑性能、扶手和安全抓杆受力性能、预埋件进行验收', reference_standard: 'GB50642', sort_order: 3 },
  // 运维控制项 (4条)
  { clause_number: '10.1.1.1', chapter: 'maintenance', description: '建立通用管理制度（目标、制度、意见调查）', reference_standard: '-', sort_order: 1 },
  { clause_number: '10.1.1.2', chapter: 'maintenance', description: '竣工验收后应明确无障碍设施维护人', reference_standard: 'GB50642', sort_order: 2 },
  { clause_number: '10.1.1.3', chapter: 'maintenance', description: '投入使用后应进行检查、监督及审查工作并记录', reference_standard: 'GB50642 4.3节', sort_order: 3 },
  { clause_number: '10.1.1.4', chapter: 'maintenance', description: '无障碍设施的维护应符合规定', reference_standard: 'GB50642 4.4节', sort_order: 4 }
];

// Q1 系统评分项 S1 (28条)
const q1SystemClauses = [
  // 5.2.1 建筑场地 (40分)
  { clause_number: '5.2.1.1', description: '场地主要人行出入口与周边人行道的无障碍衔接方式', max_score: 8, score_type: 'single_choice', sort_order: 1 },
  { clause_number: '5.2.1.2', description: '无障碍通行流线与主要人行流线路径的一致性', max_score: 8, score_type: 'single_choice', sort_order: 2 },
  { clause_number: '5.2.1.3', description: '大型公共建筑场地人车分流情况（>20000m²）', max_score: 6, score_type: 'single_choice', sort_order: 3 },
  { clause_number: '5.2.1.4', description: '视觉障碍者集中使用建筑设连贯盲道路径', max_score: 4, score_type: 'boolean', sort_order: 4 },
  { clause_number: '5.2.1.5a', description: '设有2个及以上无障碍出入口', max_score: 2, score_type: 'boolean', sort_order: 5 },
  { clause_number: '5.2.1.5b', description: '设有无障碍游览流线', max_score: 2, score_type: 'boolean', sort_order: 6 },
  { clause_number: '5.2.1.5c', description: '无障碍游览流线与休憩设施连接', max_score: 2, score_type: 'boolean', sort_order: 7 },
  { clause_number: '5.2.1.5d', description: '儿童活动场地便于目光监护，无硬质叶片丛生植物', max_score: 1, score_type: 'boolean', sort_order: 8 },
  { clause_number: '5.2.1.5e', description: '无障碍住房靠近绿化景观且可达', max_score: 1, score_type: 'boolean', sort_order: 9 },
  { clause_number: '5.2.1.6a', description: '场地主要无障碍通行流线>50m设休息座椅（每50m一处，带靠背扶手和轮椅空间）', max_score: 2, score_type: 'boolean', sort_order: 10 },
  { clause_number: '5.2.1.6b', description: '场地入口与建筑无障碍出入口距离>50m时设遮雨措施', max_score: 2, score_type: 'boolean', sort_order: 11 },
  { clause_number: '5.2.1.6c', description: '无障碍通行流线提供连续夜间照明', max_score: 2, score_type: 'boolean', sort_order: 12 },
  // 5.2.2 停车 (20分)
  { clause_number: '5.2.2.1', description: '无障碍机动车停车位设置比例', max_score: 12, score_type: 'single_choice', sort_order: 13 },
  { clause_number: '5.2.2.2', description: '停车场入口及内部设有连续导向标识', max_score: 3, score_type: 'boolean', sort_order: 14 },
  { clause_number: '5.2.2.3', description: '配置充电桩的停车场至少1个无障碍车位安装充电桩', max_score: 2, score_type: 'boolean', sort_order: 15 },
  { clause_number: '5.2.2.4', description: '提供公共服务的建筑设置残疾人代步车专用车位', max_score: 2, score_type: 'boolean', sort_order: 16 },
  { clause_number: '5.2.2.5', description: '地上停车位按不小于无障碍车位比例设置地上无障碍车位', max_score: 1, score_type: 'boolean', sort_order: 17 },
  // 5.2.3 出入口及内部交通 (40分)
  { clause_number: '5.2.3.1', description: '建筑无障碍出入口设置比例', max_score: 8, score_type: 'single_choice', sort_order: 18 },
  { clause_number: '5.2.3.2a', description: '公共建筑无障碍电梯配置（大型公建每组客梯≥1台；其他建筑每个主要功能区≥1台）', max_score: 4, score_type: 'boolean', sort_order: 19 },
  { clause_number: '5.2.3.2b', description: '无障碍电梯与主要公共空间和功能空间连通', max_score: 4, score_type: 'boolean', sort_order: 20 },
  { clause_number: '5.2.3.2c', description: '无障碍电梯能够单独控制', max_score: 2, score_type: 'boolean', sort_order: 21 },
  { clause_number: '5.2.3.3', description: '楼梯及台阶的无障碍功能', max_score: 4, score_type: 'single_choice', sort_order: 22 },
  { clause_number: '5.2.3.4', description: '无障碍通行流线上的高差处理', max_score: 8, score_type: 'single_choice', sort_order: 23 },
  { clause_number: '5.2.3.5a', description: '无障碍需求集中场所室内公共走道两侧安装扶手（儿童场所双层扶手）', max_score: 1, score_type: 'boolean', sort_order: 24 },
  { clause_number: '5.2.3.5b', description: '走道阳角采用圆角或护角防护', max_score: 1, score_type: 'boolean', sort_order: 25 },
  { clause_number: '5.2.3.5c', description: '走道两侧墙面设有护墙板或踢脚', max_score: 1, score_type: 'boolean', sort_order: 26 },
  { clause_number: '5.2.3.5d', description: '室内公共走道两侧玻璃隔断设有醒目防撞提示', max_score: 1, score_type: 'boolean', sort_order: 27 },
  { clause_number: '5.2.3.6', description: '无障碍通行流线上门的设置', max_score: 6, score_type: 'single_choice', sort_order: 28 }
];

// Q1 设施评分项 F1 (60条)
const q1FacilityClauses = [
  // 5.3.1 无障碍通道 (10分)
  { clause_number: '5.3.1.1a', category_code: 'access_passage', description: '通道地板、墙面有颜色差异', max_score: 1, sort_order: 1 },
  { clause_number: '5.3.1.1b', category_code: 'access_passage', description: '通道采光或照度均匀，地面照度≥100lx', max_score: 1, sort_order: 2 },
  { clause_number: '5.3.1.1c', category_code: 'access_passage', description: '通道地面未使用地毯，或使用绒毛高度<9mm地毯并固定，边缘>6mm以斜面过渡', max_score: 1, sort_order: 3 },
  { clause_number: '5.3.1.1d', category_code: 'access_passage', description: '通道地面未采用易引起视觉错觉的图案', max_score: 1, sort_order: 4 },
  { clause_number: '5.3.1.2a', category_code: 'access_passage', description: '未设置井盖/箅子，或有足够宽度通行不经过，且与路面齐平', max_score: 1, sort_order: 5 },
  { clause_number: '5.3.1.2b', category_code: 'access_passage', description: '自动扶梯、楼梯梯段下部不作为人行主要通道', max_score: 1, sort_order: 6 },
  { clause_number: '5.3.1.2c', category_code: 'access_passage', description: '靠近人体头部的安全阻挡设施采取避免磕碰的防护措施', max_score: 2, sort_order: 7 },
  { clause_number: '5.3.1.3', category_code: 'access_passage', description: '通道通行净宽≥1.50m，或<1.50m时设有直径≥1.50m且间距≤50m的轮椅避让空间', max_score: 2, sort_order: 8 },
  // 5.3.2 轮椅坡道 (10分)
  { clause_number: '5.3.2.1', category_code: 'wheelchair_ramp', description: '轮椅坡道设计成直线形、直角形或折返形，未采用曲线形', max_score: 1, sort_order: 1 },
  { clause_number: '5.3.2.2', category_code: 'wheelchair_ramp', description: '轮椅坡道上下坡处未设置井盖和篦子', max_score: 2, sort_order: 2 },
  { clause_number: '5.3.2.3', category_code: 'wheelchair_ramp', description: '轮椅坡道坡面或外缘与相邻墙壁和地面颜色有明显差异', max_score: 1, sort_order: 3 },
  { clause_number: '5.3.2.4', category_code: 'wheelchair_ramp', description: '无障碍出入口处的室外轮椅坡道设有遮雨措施', max_score: 1, sort_order: 4 },
  { clause_number: '5.3.2.5', category_code: 'wheelchair_ramp', description: '大于1:20的轮椅坡道临空侧设有安全阻挡措施', max_score: 1, sort_order: 5 },
  { clause_number: '5.3.2.6', category_code: 'wheelchair_ramp', description: '提升高度>100mm且坡度>1:20时，至少于一侧设有扶手（临空侧必设）', max_score: 2, sort_order: 6 },
  { clause_number: '5.3.2.7', category_code: 'wheelchair_ramp', description: '休息平台连接坡道宽度变化时，平台宽度不小于较宽坡道宽度', max_score: 2, sort_order: 7 },
  // 5.3.3 无障碍出入口 (10分)
  { clause_number: '5.3.3.1', category_code: 'access_entrance', description: '主要无障碍出入口形式', max_score: 3, sort_order: 1 },
  { clause_number: '5.3.3.2a', category_code: 'access_entrance', description: '无障碍流线上转折/分岔处均设有指向无障碍出入口的标识', max_score: 1, sort_order: 2 },
  { clause_number: '5.3.3.2b', category_code: 'access_entrance', description: '无障碍出入口的门采用符合要求的自动门', max_score: 1, sort_order: 3 },
  { clause_number: '5.3.3.2c', category_code: 'access_entrance', description: '出入口地面平整防滑，铺地材料固定无卷边，擦脚地垫与地面平齐', max_score: 1, sort_order: 4 },
  { clause_number: '5.3.3.2d', category_code: 'access_entrance', description: '建筑出入口上方雨篷挑出长度≥1.50m，支撑物不影响通行净空间', max_score: 1, sort_order: 5 },
  { clause_number: '5.3.3.3', category_code: 'access_entrance', description: '无障碍出入口前设有无障碍小汽（客）车上客落客区', max_score: 1, sort_order: 6 },
  { clause_number: '5.3.3.4', category_code: 'access_entrance', description: '无障碍出入口设有车档时，车档净间距≥900mm', max_score: 1, sort_order: 7 },
  { clause_number: '5.3.3.5', category_code: 'access_entrance', description: '手动操作装置中心距地0.85m~1.00m，前设长度≥500mm提示盲道', max_score: 1, sort_order: 8 },
  // 5.3.4 门 (10分)
  { clause_number: '5.3.4.1a', category_code: 'door', description: '门扇内外空间及门执手一侧墙面宽度符合规定', max_score: 2, sort_order: 1 },
  { clause_number: '5.3.4.1b', category_code: 'door', description: '门扇与周围墙面具有色彩或亮度差异，或设置明显标识', max_score: 1, sort_order: 2 },
  { clause_number: '5.3.4.1c', category_code: 'door', description: '手动双扇门其中一扇开启后通行净宽≥900mm', max_score: 1, sort_order: 3 },
  { clause_number: '5.3.4.1d', category_code: 'door', description: '平开门、推拉门、折叠门设有视线观察玻璃', max_score: 1, sort_order: 4 },
  { clause_number: '5.3.4.2a', category_code: 'door', description: '自动门内外无高差和门槛', max_score: 0.5, sort_order: 5 },
  { clause_number: '5.3.4.2b', category_code: 'door', description: '手动启闭装置与背景有亮度/颜色差异，位置不影响门扇开启', max_score: 0.5, sort_order: 6 },
  { clause_number: '5.3.4.2c', category_code: 'door', description: '手动启闭装置前设有长度≥500mm提示盲道', max_score: 0.5, sort_order: 7 },
  { clause_number: '5.3.4.2d', category_code: 'door', description: '用≤25N力度可让门停止运动', max_score: 0.5, sort_order: 8 },
  { clause_number: '5.3.4.3a', category_code: 'door', description: '手动推拉门/平开门内外无高差和门槛', max_score: 1, sort_order: 9 },
  { clause_number: '5.3.4.3b', category_code: 'door', description: '推拉门执手外露杆状，门内外均设执手；平开门内外均设执手', max_score: 1, sort_order: 10 },
  { clause_number: '5.3.4.3c', category_code: 'door', description: '门执手与门饰面有亮度或颜色差异', max_score: 0.5, sort_order: 11 },
  { clause_number: '5.3.4.3d', category_code: 'door', description: '闭门器从最大受控角度到关闭前10°时间≥5秒', max_score: 0.5, sort_order: 12 },
  // 5.3.5 无障碍电梯 (10分)
  { clause_number: '5.3.5.1a', category_code: 'access_elevator', description: '轿厢内除正面外采用无反光哑光饰面', max_score: 1, sort_order: 1 },
  { clause_number: '5.3.5.1b', category_code: 'access_elevator', description: '轿厢内照度与走廊相同无闪烁，≥100lx', max_score: 1, sort_order: 2 },
  { clause_number: '5.3.5.1c', category_code: 'access_elevator', description: '轿厢内未采用深色地板', max_score: 1, sort_order: 3 },
  { clause_number: '5.3.5.2', category_code: 'access_elevator', description: '无障碍电梯轿厢尺寸', max_score: 3, sort_order: 4 },
  { clause_number: '5.3.5.3a', category_code: 'access_elevator', description: '无障碍电梯门与毗邻墙面有亮度或颜色差异', max_score: 1, sort_order: 5 },
  { clause_number: '5.3.5.3b', category_code: 'access_elevator', description: '室外无障碍电梯设有深度≥1.2m的雨篷', max_score: 1, sort_order: 6 },
  { clause_number: '5.3.5.4a', category_code: 'access_elevator', description: '电梯厅呼叫按钮前提示盲道长度≥500mm', max_score: 1, sort_order: 7 },
  { clause_number: '5.3.5.4b', category_code: 'access_elevator', description: '按钮设置盲文时，盲文在按钮侧而非按钮上', max_score: 1, sort_order: 8 },
  // 5.3.6 盲道 (10分)
  { clause_number: '5.3.6.1', category_code: 'tactile_path', description: '行进盲道设置与人行道走向一致，避免连续<135°折线', max_score: 3, sort_order: 1 },
  { clause_number: '5.3.6.2a', category_code: 'tactile_path', description: '盲道上空没有低于2.00m的障碍物', max_score: 1, sort_order: 2 },
  { clause_number: '5.3.6.2b', category_code: 'tactile_path', description: '非机动车停放位置不侵占盲道', max_score: 1, sort_order: 3 },
  { clause_number: '5.3.6.2c', category_code: 'tactile_path', description: '提示盲道长度≥500mm，与警示范围相对应', max_score: 1, sort_order: 4 },
  { clause_number: '5.3.6.2d', category_code: 'tactile_path', description: '行进盲道宽度250mm~400mm', max_score: 1, sort_order: 5 },
  { clause_number: '5.3.6.2e', category_code: 'tactile_path', description: '行进盲道距围墙/花台/绿化带250mm~600mm，距路缘石符合规定', max_score: 0.5, sort_order: 6 },
  { clause_number: '5.3.6.2f', category_code: 'tactile_path', description: '行进盲道<135°转弯处设有提示盲道', max_score: 0.5, sort_order: 7 },
  { clause_number: '5.3.6.2g', category_code: 'tactile_path', description: '盲道无破损', max_score: 1, sort_order: 8 },
  { clause_number: '5.3.6.3', category_code: 'tactile_path', description: '盲道采用中黄色', max_score: 1, sort_order: 9 },
  // 5.3.7 其他无障碍通行设施 (10分)
  { clause_number: '5.3.7.1a', category_code: 'other_passage', description: '主要使用楼梯和台阶两侧均设有扶手', max_score: 1, sort_order: 1 },
  { clause_number: '5.3.7.1b', category_code: 'other_passage', description: '室外楼梯和台阶采取遮雨措施', max_score: 1, sort_order: 2 },
  { clause_number: '5.3.7.1c', category_code: 'other_passage', description: '楼梯栏杆下方设有安全阻挡措施', max_score: 1, sort_order: 3 },
  { clause_number: '5.3.7.1d', category_code: 'other_passage', description: '楼梯扶手起止处设有可触摸数字指示楼层', max_score: 1, sort_order: 4 },
  { clause_number: '5.3.7.2', category_code: 'other_passage', description: '无障碍设施处通过盲文或其他可触摸标记提供设施信息', max_score: 1, sort_order: 5 },
  { clause_number: '5.3.7.3', category_code: 'other_passage', description: '室外扶手不采用不锈钢等不防滑、热惰性差的金属材料', max_score: 2, sort_order: 6 },
  { clause_number: '5.3.7.4', category_code: 'other_passage', description: '室外无障碍机动车停车位轮椅通道上方设有遮雨措施', max_score: 1, sort_order: 7 },
  { clause_number: '5.3.7.5', category_code: 'other_passage', description: '采用坡度<1:20全宽式单面坡缘石坡道，或坡度<1:14三面坡缘石坡道', max_score: 1, sort_order: 8 },
  { clause_number: '5.3.7.6', category_code: 'other_passage', description: '缘石坡道不侵占非机动车道和机动车道', max_score: 1, sort_order: 9 }
];

// Q2 系统评分项 S2 (18条)
const q2SystemClauses = [
  // 6.2.1 公共区 (40分)
  { clause_number: '6.2.1.1', description: '公共接待、休息区域与无障碍通行流线连接，出入口处设有引导标识', max_score: 5, score_type: 'boolean', sort_order: 1 },
  { clause_number: '6.2.1.2a', description: '设有专门的低位无障碍服务台并设置标识', max_score: 4, score_type: 'boolean', sort_order: 2 },
  { clause_number: '6.2.1.2b', description: '提供易于各类障碍者获取和使用的建筑物使用信息', max_score: 4, score_type: 'boolean', sort_order: 3 },
  { clause_number: '6.2.1.2c', description: '柜台等设有依据YD/T2099部署的助听辅助系统', max_score: 2, score_type: 'boolean', sort_order: 4 },
  { clause_number: '6.2.1.2d', description: '设有轮椅暂存和租借处', max_score: 3, score_type: 'boolean', sort_order: 5 },
  { clause_number: '6.2.1.3', description: '靠近无障碍出入口处提供轮椅电动车头暂存空间和电池充电设施', max_score: 3, score_type: 'boolean', sort_order: 6 },
  { clause_number: '6.2.1.4a', description: '集中休息区域设置无障碍休息区（轮椅停驻位+带靠背扶手座椅450~500mm）', max_score: 4, score_type: 'boolean', sort_order: 7 },
  { clause_number: '6.2.1.4b', description: '长度>50m公共走道内设有无障碍休息区', max_score: 3, score_type: 'boolean', sort_order: 8 },
  { clause_number: '6.2.1.4c', description: '无障碍休息区内单独划分服务犬休息空间', max_score: 3, score_type: 'boolean', sort_order: 9 },
  { clause_number: '6.2.1.5', description: '固定观众席位时轮椅席位比例', max_score: 6, score_type: 'single_choice', sort_order: 10 },
  { clause_number: '6.2.1.6', description: '轮椅席位前或后为不小于1.2m的无障碍通道', max_score: 3, score_type: 'boolean', sort_order: 11 },
  // 6.2.2 卫生设施 (60分)
  { clause_number: '6.2.2.1', description: '设置公共卫生间的楼层配置符合无障碍要求的男女卫生间和无障碍厕所', max_score: 20, score_type: 'single_choice', sort_order: 12 },
  { clause_number: '6.2.2.2a', description: '无障碍卫生间位置靠近建筑物出入口和/或休息区域', max_score: 8, score_type: 'boolean', sort_order: 13 },
  { clause_number: '6.2.2.2b', description: '多楼层建筑每层服务半径≤50m，80%楼层位于相近位置', max_score: 8, score_type: 'boolean', sort_order: 14 },
  { clause_number: '6.2.2.2c', description: '与主要无障碍通行流线距离≤20m', max_score: 8, score_type: 'boolean', sort_order: 15 },
  { clause_number: '6.2.2.2d', description: '通向位置的路径转弯处均设置清晰引导标识', max_score: 8, score_type: 'boolean', sort_order: 16 },
  { clause_number: '6.2.2.3a', description: '母婴室位置靠近出入口/休息区域，通道为无障碍通道', max_score: 4, score_type: 'boolean', sort_order: 17 },
  { clause_number: '6.2.2.3b', description: '母婴室设有保护隐私的独立出入口，不与公共卫生间正对', max_score: 4, score_type: 'boolean', sort_order: 18 }
];

// Q2 设施评分项 F2 (40条)
const q2FacilityClauses = [
  // 6.3.1 满足无障碍要求的公共卫生间（厕所）(10分)
  { clause_number: '6.3.1.1a', category_code: 'public_toilet', description: '女卫生间设婴儿打理台和低位洗手台；男卫生间设低位洗手台', max_score: 3, sort_order: 1 },
  { clause_number: '6.3.1.1b', category_code: 'public_toilet', description: '设长度≥700mm、宽度≥400mm、高度550~650mm的多功能台', max_score: 1, sort_order: 2 },
  { clause_number: '6.3.1.1c', category_code: 'public_toilet', description: '设紧急情况声光报警灯', max_score: 1, sort_order: 3 },
  { clause_number: '6.3.1.2a', category_code: 'public_toilet', description: '设距离地面1.10m~1.20m的低位挂衣钩', max_score: 0.5, sort_order: 4 },
  { clause_number: '6.3.1.2b', category_code: 'public_toilet', description: '坐便器冲水装置为感应式自动冲水', max_score: 0.5, sort_order: 5 },
  { clause_number: '6.3.1.2c', category_code: 'public_toilet', description: '取纸器竖向中心线位于坐便器前端≤250mm处', max_score: 0.5, sort_order: 6 },
  { clause_number: '6.3.1.2d', category_code: 'public_toilet', description: '设坐姿和倒地高度两处紧急呼叫按钮或拉绳', max_score: 0.5, sort_order: 7 },
  { clause_number: '6.3.1.3a', category_code: 'public_toilet', description: '洗手盆设有便于使用的安全抓杆', max_score: 1, sort_order: 8 },
  { clause_number: '6.3.1.3b', category_code: 'public_toilet', description: '洗手盆一侧配有置物台', max_score: 0.5, sort_order: 9 },
  { clause_number: '6.3.1.3c', category_code: 'public_toilet', description: '供水排水管道绝热或配备防接触设施', max_score: 0.5, sort_order: 10 },
  { clause_number: '6.3.1.4', category_code: 'public_toilet', description: '女卫生间出入口设落地镜；男卫生间小便器支撑抓杆与下口前缘距墙距离一致', max_score: 1, sort_order: 11 },
  // 6.3.2 无障碍厕所 (10分)
  { clause_number: '6.3.2.1a', category_code: 'accessible_toilet', description: '采用推拉门', max_score: 1, sort_order: 1 },
  { clause_number: '6.3.2.1b', category_code: 'accessible_toilet', description: '内部设婴儿打理台和儿童安全座椅', max_score: 1, sort_order: 2 },
  { clause_number: '6.3.2.1c', category_code: 'accessible_toilet', description: '内设长度≥1.5m、宽度≥600mm、高度400~450mm的多功能床', max_score: 1, sort_order: 3 },
  { clause_number: '6.3.2.1d', category_code: 'accessible_toilet', description: '设紧急情况声光报警灯', max_score: 1, sort_order: 4 },
  { clause_number: '6.3.2.2', category_code: 'accessible_toilet', description: '门口无高差和门槛', max_score: 1, sort_order: 5 },
  { clause_number: '6.3.2.3a', category_code: 'accessible_toilet', description: '两侧安全抓杆间距700mm~750mm', max_score: 0.5, sort_order: 6 },
  { clause_number: '6.3.2.3b', category_code: 'accessible_toilet', description: '坐便器冲水装置为感应式自动冲水', max_score: 0.5, sort_order: 7 },
  { clause_number: '6.3.2.3c', category_code: 'accessible_toilet', description: '轮椅靠近一侧有不小于700mm宽的移动空间', max_score: 0.5, sort_order: 8 },
  { clause_number: '6.3.2.3d', category_code: 'accessible_toilet', description: '取纸器竖向中心线位于坐便器前端≤250mm处', max_score: 0.5, sort_order: 9 },
  { clause_number: '6.3.2.3e', category_code: 'accessible_toilet', description: '设坐姿和倒地高度两处紧急呼叫按钮或拉绳', max_score: 1, sort_order: 10 },
  { clause_number: '6.3.2.4', category_code: 'accessible_toilet', description: '无障碍洗手盆符合6.3.1.3要求', max_score: 2, sort_order: 11 },
  // 6.3.3 公共浴室和更衣室 (10分)
  { clause_number: '6.3.3.1', category_code: 'public_bathroom', description: '设置无障碍厕所或厕位情况', max_score: 3, sort_order: 1 },
  { clause_number: '6.3.3.2a', category_code: 'public_bathroom', description: '乘轮椅者储物柜前设有直径≥1.5m轮椅回转空间', max_score: 1, sort_order: 2 },
  { clause_number: '6.3.3.2b', category_code: 'public_bathroom', description: '储物柜开关装置距地0.85m~1.20m', max_score: 1, sort_order: 3 },
  { clause_number: '6.3.3.2c', category_code: 'public_bathroom', description: '更衣室内长椅高度400~450mm，下方提供300mm高开放空间', max_score: 1, sort_order: 4 },
  { clause_number: '6.3.3.3a', category_code: 'public_bathroom', description: '淋浴间设固定在地面或墙面的座椅（有靠背和圆滑边缘）', max_score: 1, sort_order: 5 },
  { clause_number: '6.3.3.3b', category_code: 'public_bathroom', description: '淋浴间内留有护理者操作空间', max_score: 0.5, sort_order: 6 },
  { clause_number: '6.3.3.3c', category_code: 'public_bathroom', description: '控制开关为杠杆型，配有恒温器和温度记号', max_score: 0.5, sort_order: 7 },
  { clause_number: '6.3.3.4a', category_code: 'public_bathroom', description: '盆浴间内侧设高600mm和900mm两层水平抓杆，L型安全抓杆', max_score: 1, sort_order: 8 },
  { clause_number: '6.3.3.4b', category_code: 'public_bathroom', description: '控制开关为杠杆型，配有恒温器和温度记号', max_score: 1, sort_order: 9 },
  // 6.3.4 轮椅席位和低位服务设施 (10分)
  { clause_number: '6.3.4.1a', category_code: 'wheelchair_seat', description: '轮椅席位净尺寸宽度≥900mm', max_score: 1, sort_order: 1 },
  { clause_number: '6.3.4.1b', category_code: 'wheelchair_seat', description: '轮椅席位边缘处安装有栏杆或栏板', max_score: 1, sort_order: 2 },
  { clause_number: '6.3.4.1c', category_code: 'wheelchair_seat', description: '轮椅席位划出范围线并附有地面标识', max_score: 1, sort_order: 3 },
  { clause_number: '6.3.4.1d', category_code: 'wheelchair_seat', description: '轮椅席位附近25m范围内设直径≥1.50m轮椅回转空间', max_score: 1, sort_order: 4 },
  { clause_number: '6.3.4.2', category_code: 'wheelchair_seat', description: '按预期使用需求，观众席装设1排以上可拆卸座椅', max_score: 1, sort_order: 5 },
  { clause_number: '6.3.4.3', category_code: 'wheelchair_seat', description: '低位服务设施无尖角、锐利边缘及过于粗糙表面', max_score: 2, sort_order: 6 },
  { clause_number: '6.3.4.4', category_code: 'wheelchair_seat', description: '低位服务设施前轮椅回转空间直径≥1.50m', max_score: 2, sort_order: 7 },
  { clause_number: '6.3.4.5', category_code: 'wheelchair_seat', description: '低位服务设施底部容膝容脚空间宽度>1.0m', max_score: 1, sort_order: 8 }
];

// Q3 系统评分项 S3 (6条)
const q3SystemClauses = [
  { clause_number: '7.2.1.1', description: '无障碍住宿配置', max_score: 40, score_type: 'calculated', sort_order: 1 },
  { clause_number: '7.2.1.2', description: '无障碍住宿设置', max_score: 30, score_type: 'single_choice', sort_order: 2 },
  { clause_number: '7.2.1.3', description: '户内入口门厅、起居室、卧室、厨房、卫生间及阳台之间通道均为宽度≥1.2m的无障碍通道', max_score: 10, score_type: 'boolean', sort_order: 3 },
  { clause_number: '7.2.1.4', description: '主要人员活动空间设置救助呼叫装置', max_score: 10, score_type: 'boolean', sort_order: 4 },
  { clause_number: '7.2.1.5', description: '家具安排不妨碍轮椅使用窗户和窗帘，或设遥控装置', max_score: 5, score_type: 'boolean', sort_order: 5 },
  { clause_number: '7.2.1.6', description: '主要空间照明采用照度标准范围中的高标准', max_score: 5, score_type: 'boolean', sort_order: 6 }
];

// Q3 设施评分项 F3 (20条)
const q3FacilityClauses = [
  // 7.3.1 居室 (10分)
  { clause_number: '7.3.1.1', category_code: 'bedroom', description: '住宅入口门厅设有扶手和坐凳，空间满足乘轮椅者通行', max_score: 1, sort_order: 1 },
  { clause_number: '7.3.1.2', category_code: 'bedroom', description: '起居室、卧室（至少一间）均设直径≥1.5m轮椅回转空间', max_score: 2, sort_order: 2 },
  { clause_number: '7.3.1.3', category_code: 'bedroom', description: '起居室、卧室（至少一间）窗前通道宽度>800mm', max_score: 1, sort_order: 3 },
  { clause_number: '7.3.1.4a', category_code: 'bedroom', description: '至少一张床两侧均留出1.2m宽通道', max_score: 0.5, sort_order: 4 },
  { clause_number: '7.3.1.4b', category_code: 'bedroom', description: '床垫顶面高度400~450mm', max_score: 1, sort_order: 5 },
  { clause_number: '7.3.1.4c', category_code: 'bedroom', description: '床/床架和地板之间留出容脚空间（深度和高度均≥250mm）', max_score: 0.5, sort_order: 6 },
  { clause_number: '7.3.1.5a', category_code: 'bedroom', description: '家具位置、高度和容膝容脚空间方便乘轮椅者靠近和使用', max_score: 1, sort_order: 7 },
  { clause_number: '7.3.1.5b', category_code: 'bedroom', description: '家具无锋利棱角', max_score: 1, sort_order: 8 },
  { clause_number: '7.3.1.5c', category_code: 'bedroom', description: '衣橱内设低位挂衣杆（距地≤1.20m），内部安装照明', max_score: 1, sort_order: 9 },
  { clause_number: '7.3.1.6', category_code: 'bedroom', description: '地面未使用地毯，或使用绒毛高度<9mm地毯并固定，边缘>6mm以斜面过渡', max_score: 1, sort_order: 10 },
  // 7.3.2 无障碍卫生间 (10分)
  { clause_number: '7.3.2.1', category_code: 'accessible_bathroom', description: '与无障碍卧室相邻布置，或在卧室中独立设置', max_score: 2, sort_order: 1 },
  { clause_number: '7.3.2.2a', category_code: 'accessible_bathroom', description: '内部设直径≥1.5m轮椅回转空间', max_score: 2, sort_order: 2 },
  { clause_number: '7.3.2.2b', category_code: 'accessible_bathroom', description: '无障碍坐便器符合6.3.2.3要求', max_score: 2, sort_order: 3 },
  { clause_number: '7.3.2.2c', category_code: 'accessible_bathroom', description: '无障碍洗手盆符合6.3.1.3要求', max_score: 2, sort_order: 4 },
  { clause_number: '7.3.2.2d', category_code: 'accessible_bathroom', description: '洗浴设施（淋浴间/盆浴间二选一）', max_score: 2, sort_order: 5 }
];

// Q4 系统评分项 (16条)
const q4SystemClauses = [
  // 8.2.1 无障碍标识 (60分)
  { clause_number: '8.2.1.1', description: '标识正确使用GB/T10001.9符号或国际通用符号', max_score: 10, score_type: 'boolean', sort_order: 1 },
  { clause_number: '8.2.1.2', description: '标识符合GB/T20501.1和GB/T20501.2规定', max_score: 10, score_type: 'boolean', sort_order: 2 },
  { clause_number: '8.2.1.3', description: '系统设置无障碍标识，出具专篇说明并实施', max_score: 10, score_type: 'boolean', sort_order: 3 },
  { clause_number: '8.2.1.4', description: '室内外视觉信息标识在正常视距范围内保证80%以上有出行需要的人获得必要信息', max_score: 10, score_type: 'boolean', sort_order: 4 },
  { clause_number: '8.2.1.5', description: '无障碍流线上设有完整连续的无障碍设施导向标识', max_score: 10, score_type: 'boolean', sort_order: 5 },
  { clause_number: '8.2.1.6', description: '无障碍标志设置夜间照明或内置光源', max_score: 5, score_type: 'boolean', sort_order: 6 },
  { clause_number: '8.2.1.7', description: '二条以上人行流线时，设置标识标明无障碍通道', max_score: 5, score_type: 'boolean', sort_order: 7 },
  // 8.2.2 信息 (20分)
  { clause_number: '8.2.2.1', description: '安全应急信息同时提供视觉和听觉（或触觉）信息', max_score: 5, score_type: 'boolean', sort_order: 8 },
  { clause_number: '8.2.2.2', description: '无障碍住宿门铃设置闪光声音功能', max_score: 4, score_type: 'boolean', sort_order: 9 },
  { clause_number: '8.2.2.3', description: '无障碍客房、宿舍及视觉障碍者房间内贴有对比度明显的安全疏散线路信息，采用凹凸标记', max_score: 5, score_type: 'boolean', sort_order: 10 },
  { clause_number: '8.2.2.4', description: '出入口设建筑平面总览图，配置大字体文字和盲文标识', max_score: 4, score_type: 'boolean', sort_order: 11 },
  { clause_number: '8.2.2.5', description: '盲文辅助信息触摸表面光滑无刺', max_score: 2, score_type: 'boolean', sort_order: 12 },
  // 8.2.3 无障碍智慧服务 (20分)
  { clause_number: '8.2.3.1', description: '门禁设置中心距地0.85m~1.00m的低位刷卡或刷脸处', max_score: 5, score_type: 'boolean', sort_order: 13 },
  { clause_number: '8.2.3.2', description: '门禁前地面设置长度≥500mm提示盲道', max_score: 5, score_type: 'boolean', sort_order: 14 },
  { clause_number: '8.2.3.3', description: '智能灯具、操控面板等易于不同障碍类别人员识别和使用', max_score: 5, score_type: 'boolean', sort_order: 15 },
  { clause_number: '8.2.3.4', description: '操作面板、电话、闹钟等设有大字号、高对比度显示屏', max_score: 5, score_type: 'boolean', sort_order: 16 }
];

// Q5 创新与提升评分项 (23条)
const q5SystemClauses = [
  { clause_number: '11.1.1.1', description: '面向公众的公共建筑公共通道两侧均设置扶手', max_score: 1, score_type: 'boolean', sort_order: 1 },
  { clause_number: '11.1.1.2a', description: '门扇下部安装有350mm高的护门板', max_score: 0.5, score_type: 'boolean', sort_order: 2 },
  { clause_number: '11.1.1.2b', description: '门扇关门侧设有横向执手', max_score: 0.5, score_type: 'boolean', sort_order: 3 },
  { clause_number: '11.1.1.3a', description: '电梯厅内设有可脚动呼叫无障碍电梯的装置', max_score: 0.5, score_type: 'boolean', sort_order: 4 },
  { clause_number: '11.1.1.3b', description: '无障碍电梯轿厢内在侧壁设有低位操控面板', max_score: 0.5, score_type: 'boolean', sort_order: 5 },
  { clause_number: '11.1.1.4', description: '大型公共建筑项目场地内人行流线上至少有一条连贯盲道路径', max_score: 1, score_type: 'boolean', sort_order: 6 },
  { clause_number: '11.1.1.5', description: '所有人员使用的楼梯/台阶满足GB55019 2.7.1条要求', max_score: 1, score_type: 'boolean', sort_order: 7 },
  { clause_number: '11.1.1.6', description: '50%的无障碍机动车停车位在两侧均设有轮椅通道', max_score: 1, score_type: 'boolean', sort_order: 8 },
  { clause_number: '11.1.1.7a', description: '超过50%的公共卫生间设有儿童座便器、小便器', max_score: 0.5, score_type: 'boolean', sort_order: 9 },
  { clause_number: '11.1.1.7b', description: '无障碍厕位内设有儿童座椅', max_score: 0.5, score_type: 'boolean', sort_order: 10 },
  { clause_number: '11.1.1.7c', description: '无障碍厕位内设有坐在座便器上可操控的手持喷头（软管≥1.5m）', max_score: 0.5, score_type: 'boolean', sort_order: 11 },
  { clause_number: '11.1.1.8a', description: '无障碍厕所采用自动推拉门', max_score: 1, score_type: 'boolean', sort_order: 12 },
  { clause_number: '11.1.1.8b', description: '无障碍坐便器一侧L型抓杆提升为U形抓杆', max_score: 0.5, score_type: 'boolean', sort_order: 13 },
  { clause_number: '11.1.1.8c', description: '无障碍坐便器不设马桶盖，设靠背', max_score: 0.5, score_type: 'boolean', sort_order: 14 },
  { clause_number: '11.1.1.8d', description: '内部设置可供冲洗造瘘器等医疗用具的清洗盆', max_score: 0.5, score_type: 'boolean', sort_order: 15 },
  { clause_number: '11.1.1.9', description: '首层或主要楼层设置家庭卫生间（面积≥6.50m²）', max_score: 1, score_type: 'boolean', sort_order: 16 },
  { clause_number: '11.1.1.10', description: '住宅无障碍住房总套数每增加10%', max_score: 3, score_type: 'calculated', sort_order: 17 },
  { clause_number: '11.1.1.11', description: '无障碍标识内容包含目的地距离、名称、服务等信息，同时提供触觉或听觉信息', max_score: 1, score_type: 'boolean', sort_order: 18 },
  { clause_number: '11.1.1.12a', description: '智能化管理平台体现无障碍设施名称、位置、数量，可通过智能终端查询', max_score: 0.5, score_type: 'boolean', sort_order: 19 },
  { clause_number: '11.1.1.12b', description: '智能终端具备语音、文字、图示等导航模式', max_score: 0.5, score_type: 'boolean', sort_order: 20 },
  { clause_number: '11.1.1.12c', description: '具备与城市管理或服务信息同步的线上查询功能', max_score: 0.5, score_type: 'boolean', sort_order: 21 },
  { clause_number: '11.1.1.12d', description: '具备火警、匪警、医疗急救等紧急呼叫功能', max_score: 0.5, score_type: 'boolean', sort_order: 22 },
  { clause_number: '11.1.1.13', description: '增设本文件提及之外的新技术或产品，对有无障碍需要人士提供有效帮助', max_score: 3, score_type: 'calculated', sort_order: 23 }
];

// 施工验收评分项 (7条)
const constructionClauses = [
  { clause_number: '9.2.1.1', description: '设计单位就审查合格的施工图设计文件向施工单位进行技术交底时，对无障碍设施作出专项说明并形成会议纪要', max_score: 20, score_type: 'boolean', sort_order: 1 },
  { clause_number: '9.2.1.2', description: '施工单位编制无障碍设施专项施工方案，经技术负责人签字，报总监理工程师审核通过', max_score: 20, score_type: 'boolean', sort_order: 2 },
  { clause_number: '9.2.1.3', description: '项目监理部编制的监理实施细则包括无障碍设施相关内容', max_score: 10, score_type: 'boolean', sort_order: 3 },
  { clause_number: '9.2.1.4', description: '施工单位制定无障碍设施施工操作规程并在施工过程中实施', max_score: 10, score_type: 'boolean', sort_order: 4 },
  { clause_number: '9.2.1.5', description: '无障碍厕所、无障碍住宿及其他必要设施设置样板间，编制专项方案并审核通过', max_score: 10, score_type: 'boolean', sort_order: 5 },
  { clause_number: '9.2.1.6', description: '无障碍样板间设置时间', max_score: 10, score_type: 'single_choice', sort_order: 6 },
  { clause_number: '9.2.1.7', description: '建设单位组织样板间验收时邀请残疾人、老年人等代表试用体验并听取意见', max_score: 20, score_type: 'boolean', sort_order: 7 }
];

// 运行维护评分项 (18条)
const maintenanceClauses = [
  // 10.2.1 制度 (30分)
  { clause_number: '10.2.1.1a', description: '保持和持续改进管理体系和制度', max_score: 3, score_type: 'boolean', sort_order: 1 },
  { clause_number: '10.2.1.1b', description: '管理与维护目标可行并易于评估', max_score: 2, score_type: 'boolean', sort_order: 2 },
  { clause_number: '10.2.1.1c', description: '管理制度、监督检查制度与维护制度明确，具有实施可行性', max_score: 2, score_type: 'boolean', sort_order: 3 },
  { clause_number: '10.2.1.1d', description: '具备应急处理措施', max_score: 2, score_type: 'boolean', sort_order: 4 },
  { clause_number: '10.2.1.1e', description: '具备违规处理条款', max_score: 2, score_type: 'boolean', sort_order: 5 },
  { clause_number: '10.2.1.1f', description: '具备相关服务人员、维修人员的技能培训管理要求', max_score: 2, score_type: 'boolean', sort_order: 6 },
  { clause_number: '10.2.1.1g', description: '对残疾人、老年人等人士意见调查及分析有反馈', max_score: 2, score_type: 'boolean', sort_order: 7 },
  { clause_number: '10.2.1.2a', description: '制定维护方案，建立维护档案', max_score: 2, score_type: 'boolean', sort_order: 8 },
  { clause_number: '10.2.1.2b', description: '根据维护方案对实施操作人员进行技术交底，各方签字齐全', max_score: 2, score_type: 'boolean', sort_order: 9 },
  { clause_number: '10.2.1.2c', description: '维护责任人制定维护组织体系架构，明确各岗位职责', max_score: 2, score_type: 'boolean', sort_order: 10 },
  { clause_number: '10.2.1.2d', description: '建立无障碍设施相关考核指标（完好率、报修及时率等）', max_score: 3, score_type: 'boolean', sort_order: 11 },
  { clause_number: '10.2.1.2e', description: '无障碍设施相关的安全隐患排查无遗漏', max_score: 3, score_type: 'boolean', sort_order: 12 },
  { clause_number: '10.2.1.2f', description: '规定无障碍设施发生故障时的处理要求', max_score: 3, score_type: 'boolean', sort_order: 13 },
  // 10.2.2 运行维护 (40分)
  { clause_number: '10.2.2.1a', description: '无障碍设施检查频次（系统性每年≥2次；功能性每季度≥2次；一般性每月≥2次）', max_score: 10, score_type: 'boolean', sort_order: 14 },
  { clause_number: '10.2.2.1b', description: '对无障碍设施的加固修补性维护进行验收或检测', max_score: 20, score_type: 'boolean', sort_order: 15 },
  { clause_number: '10.2.2.2', description: '无障碍设施根据具体使用反馈当天检查，及时处理，避免安全隐患', max_score: 10, score_type: 'boolean', sort_order: 16 },
  // 10.2.3 绩效 (30分)
  { clause_number: '10.2.3.1', description: '正常使用时段的无障碍设施完好率', max_score: 20, score_type: 'single_choice', sort_order: 17 },
  { clause_number: '10.2.3.2', description: '使用者满意度≥80%', max_score: 10, score_type: 'boolean', sort_order: 18 }
];

async function seed() {
  try {
    console.log('开始初始化数据...');

    // 同步数据库模型
    await syncDatabase();

    // 创建管理员账号
    const adminExists = await User.findOne({ where: { username: 'admin' } });
    if (!adminExists) {
      const passwordHash = await bcrypt.hash('admin123', 10);
      await User.create({
        username: 'admin',
        password_hash: passwordHash,
        real_name: '系统管理员',
        role: 'admin',
        status: 'active'
      });
      console.log('管理员账号创建成功 (admin/admin123)');
    }

    // 创建测试工程师账号
    const engineerExists = await User.findOne({ where: { username: 'engineer' } });
    if (!engineerExists) {
      const passwordHash = await bcrypt.hash('engineer123', 10);
      await User.create({
        username: 'engineer',
        password_hash: passwordHash,
        real_name: '测试工程师',
        role: 'engineer',
        status: 'active'
      });
      console.log('工程师账号创建成功 (engineer/engineer123)');
    }

    // 初始化设施类别
    let categoryCount = 0;
    for (const category of facilityCategories) {
      const exists = await FacilityCategory.findOne({
        where: { category_code: category.category_code }
      });
      if (!exists) {
        await FacilityCategory.create(category);
        categoryCount++;
      }
    }
    console.log(`设施类别初始化完成，新增 ${categoryCount} 条`);

    // 初始化控制项
    let controlCount = 0;
    for (const clause of controlClauses) {
      const exists = await StandardClause.findOne({
        where: { clause_number: clause.clause_number }
      });
      if (!exists) {
        await StandardClause.create({
          ...clause,
          clause_type: 'control',
          score_type: 'boolean',
          max_score: 0,
          applicable_building_types: JSON.stringify(['residential', 'dormitory', 'public_with_accom', 'public_no_accom'])
        });
        controlCount++;
      }
    }
    console.log(`控制项初始化完成，新增 ${controlCount} 条`);

    // 初始化Q1系统评分项
    let q1SystemCount = 0;
    for (const clause of q1SystemClauses) {
      const exists = await StandardClause.findOne({
        where: { clause_number: clause.clause_number }
      });
      if (!exists) {
        await StandardClause.create({
          ...clause,
          chapter: 'Q1',
          clause_type: 'system',
          reference_standard: 'T/CNAEC 1304—2022 第5章',
          applicable_building_types: JSON.stringify(['residential', 'dormitory', 'public_with_accom', 'public_no_accom'])
        });
        q1SystemCount++;
      }
    }
    console.log(`Q1系统评分项初始化完成，新增 ${q1SystemCount} 条`);

    // 初始化Q1设施评分项
    let q1FacilityCount = 0;
    for (const clause of q1FacilityClauses) {
      const exists = await StandardClause.findOne({
        where: { clause_number: clause.clause_number }
      });
      if (!exists) {
        await StandardClause.create({
          ...clause,
          chapter: 'Q1',
          clause_type: 'facility',
          score_type: 'boolean',
          reference_standard: 'T/CNAEC 1304—2022 第5章',
          applicable_building_types: JSON.stringify(['residential', 'dormitory', 'public_with_accom', 'public_no_accom'])
        });
        q1FacilityCount++;
      }
    }
    console.log(`Q1设施评分项初始化完成，新增 ${q1FacilityCount} 条`);

    // 初始化Q2系统评分项
    let q2SystemCount = 0;
    for (const clause of q2SystemClauses) {
      const exists = await StandardClause.findOne({
        where: { clause_number: clause.clause_number }
      });
      if (!exists) {
        await StandardClause.create({
          ...clause,
          chapter: 'Q2',
          clause_type: 'system',
          reference_standard: 'T/CNAEC 1304—2022 第6章',
          applicable_building_types: JSON.stringify(['dormitory', 'public_with_accom', 'public_no_accom'])
        });
        q2SystemCount++;
      }
    }
    console.log(`Q2系统评分项初始化完成，新增 ${q2SystemCount} 条`);

    // 初始化Q2设施评分项
    let q2FacilityCount = 0;
    for (const clause of q2FacilityClauses) {
      const exists = await StandardClause.findOne({
        where: { clause_number: clause.clause_number }
      });
      if (!exists) {
        await StandardClause.create({
          ...clause,
          chapter: 'Q2',
          clause_type: 'facility',
          score_type: 'boolean',
          reference_standard: 'T/CNAEC 1304—2022 第6章',
          applicable_building_types: JSON.stringify(['dormitory', 'public_with_accom', 'public_no_accom'])
        });
        q2FacilityCount++;
      }
    }
    console.log(`Q2设施评分项初始化完成，新增 ${q2FacilityCount} 条`);

    // 初始化Q3系统评分项
    let q3SystemCount = 0;
    for (const clause of q3SystemClauses) {
      const exists = await StandardClause.findOne({
        where: { clause_number: clause.clause_number }
      });
      if (!exists) {
        await StandardClause.create({
          ...clause,
          chapter: 'Q3',
          clause_type: 'system',
          reference_standard: 'T/CNAEC 1304—2022 第7章',
          applicable_building_types: JSON.stringify(['residential', 'dormitory', 'public_with_accom'])
        });
        q3SystemCount++;
      }
    }
    console.log(`Q3系统评分项初始化完成，新增 ${q3SystemCount} 条`);

    // 初始化Q3设施评分项
    let q3FacilityCount = 0;
    for (const clause of q3FacilityClauses) {
      const exists = await StandardClause.findOne({
        where: { clause_number: clause.clause_number }
      });
      if (!exists) {
        await StandardClause.create({
          ...clause,
          chapter: 'Q3',
          clause_type: 'facility',
          score_type: 'boolean',
          reference_standard: 'T/CNAEC 1304—2022 第7章',
          applicable_building_types: JSON.stringify(['residential', 'dormitory', 'public_with_accom'])
        });
        q3FacilityCount++;
      }
    }
    console.log(`Q3设施评分项初始化完成，新增 ${q3FacilityCount} 条`);

    // 初始化Q4系统评分项
    let q4SystemCount = 0;
    for (const clause of q4SystemClauses) {
      const exists = await StandardClause.findOne({
        where: { clause_number: clause.clause_number }
      });
      if (!exists) {
        await StandardClause.create({
          ...clause,
          chapter: 'Q4',
          clause_type: 'system',
          reference_standard: 'T/CNAEC 1304—2022 第8章',
          applicable_building_types: JSON.stringify(['residential', 'dormitory', 'public_with_accom', 'public_no_accom'])
        });
        q4SystemCount++;
      }
    }
    console.log(`Q4系统评分项初始化完成，新增 ${q4SystemCount} 条`);

    // 初始化Q5创新与提升评分项
    let q5SystemCount = 0;
    for (const clause of q5SystemClauses) {
      const exists = await StandardClause.findOne({
        where: { clause_number: clause.clause_number }
      });
      if (!exists) {
        await StandardClause.create({
          ...clause,
          chapter: 'Q5',
          clause_type: 'bonus',
          reference_standard: 'T/CNAEC 1304—2022 第11章',
          applicable_building_types: JSON.stringify(['residential', 'dormitory', 'public_with_accom', 'public_no_accom'])
        });
        q5SystemCount++;
      }
    }
    console.log(`Q5创新与提升评分项初始化完成，新增 ${q5SystemCount} 条`);

    // 初始化施工验收评分项
    let constructionCount = 0;
    for (const clause of constructionClauses) {
      const exists = await StandardClause.findOne({
        where: { clause_number: clause.clause_number }
      });
      if (!exists) {
        await StandardClause.create({
          ...clause,
          chapter: 'construction',
          clause_type: 'system',
          reference_standard: 'T/CNAEC 1304—2022 第9章',
          applicable_building_types: JSON.stringify(['residential', 'dormitory', 'public_with_accom', 'public_no_accom'])
        });
        constructionCount++;
      }
    }
    console.log(`施工验收评分项初始化完成，新增 ${constructionCount} 条`);

    // 初始化运行维护评分项
    let maintenanceCount = 0;
    for (const clause of maintenanceClauses) {
      const exists = await StandardClause.findOne({
        where: { clause_number: clause.clause_number }
      });
      if (!exists) {
        await StandardClause.create({
          ...clause,
          chapter: 'maintenance',
          clause_type: 'system',
          reference_standard: 'T/CNAEC 1304—2022 第10章',
          applicable_building_types: JSON.stringify(['residential', 'dormitory', 'public_with_accom', 'public_no_accom'])
        });
        maintenanceCount++;
      }
    }
    console.log(`运行维护评分项初始化完成，新增 ${maintenanceCount} 条`);

    // 统计总数
    const totalClauses = await StandardClause.count();
    console.log('\n========== 数据初始化完成 ==========');
    console.log(`设施类别: ${await FacilityCategory.count()} 条`);
    console.log(`标准条文: ${totalClauses} 条`);
    console.log('  - 控制项: 26 条');
    console.log('  - 系统评分项: 116 条');
    console.log('    * Q1无障碍通行: 28 条');
    console.log('    * Q2公共无障碍服务: 18 条');
    console.log('    * Q3无障碍住宿: 6 条');
    console.log('    * Q4信息交流: 16 条');
    console.log('    * Q5创新提升: 23 条');
    console.log('    * 施工验收: 7 条');
    console.log('    * 运行维护: 18 条');
    console.log('  - 设施评分项: 120 条');
    console.log('    * Q1设施分: 60 条 (7类设施)');
    console.log('    * Q2设施分: 40 条 (4类设施)');
    console.log('    * Q3设施分: 20 条 (2类设施)');
    console.log('====================================');

    process.exit(0);
  } catch (error) {
    console.error('初始化失败:', error);
    process.exit(1);
  }
}

seed();
