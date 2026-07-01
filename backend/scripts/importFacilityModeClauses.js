const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { sequelize, FacilityModeCategory, FacilityModeClause, FacilityCategory } = require('../src/models');

const MD_PATH = path.resolve(__dirname, '..', '..', '..', '认证审查条款.md');

// 39 个设施模式类别与现有 facility_category 的映射（按目录顺序 1-based）
const TOC_CATEGORY_MAP = [
  { code: 'landscaping', chapter: 'Q1' },
  { code: 'tactile_path', chapter: 'Q1' },
  { code: 'curb_ramp', chapter: 'Q1' },
  { code: 'handrail', chapter: 'Q1' },
  { code: 'residential_road', chapter: 'Q3' },
  { code: 'residential_green', chapter: 'Q3' },
  { code: 'accessible_parking', chapter: 'Q1' },
  { code: 'accessible_circulation', chapter: 'Q1' },
  { code: 'access_passage', chapter: 'Q1' },
  { code: 'wheelchair_ramp', chapter: 'Q1' },
  { code: 'entrance_ratio', chapter: 'Q1' },
  { code: 'access_entrance', chapter: 'Q1' },
  { code: 'door_config', chapter: 'Q1' },
  { code: 'door_main', chapter: 'Q1' },
  { code: 'door_toilet_auto', chapter: 'Q1' },
  { code: 'door_toilet_manual', chapter: 'Q1' },
  { code: 'public_rest_area', chapter: 'Q1' },
  { code: 'wheelchair_seat', chapter: 'Q1' },
  { code: 'low_service', chapter: 'Q2' },
  { code: 'elevator_basic', chapter: 'Q2' },
  { code: 'elevator_detail', chapter: 'Q1' },
  { code: 'stairs_steps', chapter: 'Q1' },
  { code: 'sanitary_facility', chapter: 'Q2' },
  { code: 'public_toilet', chapter: 'Q1' },
  { code: 'toilet_stall', chapter: 'Q2' },
  { code: 'toilet_basin', chapter: 'Q2' },
  { code: 'toilet_urinal', chapter: 'Q2' },
  { code: 'accessible_toilet_1', chapter: 'Q2' },
  { code: 'nursing_room', chapter: 'Q1' },
  { code: 'public_bathroom', chapter: 'Q2' },
  { code: 'family_toilet', chapter: 'Q1' },
  { code: 'bathroom_interior', chapter: 'Q2' },
  { code: 'bathroom_config', chapter: 'Q2' },
  { code: 'bathroom_basin', chapter: 'Q2' },
  { code: 'bathroom_shower', chapter: 'Q2' },
  { code: 'bathroom_bathtub', chapter: 'Q2' },
  { code: 'bathroom_locker', chapter: 'Q2' },
  { code: 'info_service', chapter: 'Q4' },
  { code: 'accessible_accommodation', chapter: 'Q3' }
];

function normalizeClauseNumber(line) {
  const match = line.match(/^\*\*条款\s+(.+?)\s*\*\*$/);
  if (!match) return '';
  let inner = match[1].trim();
  // 优先取最后一对全角括号内的编号
  const parenMatch = inner.match(/[（(]([^（()）]+)[）)]\s*$/);
  if (parenMatch) {
    inner = parenMatch[1].trim();
  } else {
    // 否则取最后一个 / 后的 token，或最后一个空格后的 token
    const tokens = inner.split(/[/／]/).map(t => t.trim()).filter(Boolean);
    inner = tokens.length > 0 ? tokens[tokens.length - 1] : inner;
  }
  let cleaned = inner
    .replace(/\s+/g, '')
    .replace(/[（(]/g, '(')
    .replace(/[）)]/g, ')')
    .replace(/[、，,]/g, '');
  // 修正 markdown 中偶发的多余前导数字，例如 55.3.5.1 -> 5.3.5.1
  cleaned = cleaned.replace(/^(\d)(\d+\.\d+\.\d+\.\d+)$/, '$1$2');
  cleaned = cleaned.replace(/^(\d{2,})(\.\d+\.\d+\.\d+)$/, '$1$2');
  // 通用兜底：若前两位是相同数字且后面是 4 段式编号，则合并前缀，例如 111.1.1.1 -> 11.1.1.1
  const m = cleaned.match(/^(\d)(\d)(\.\d+\.\d+\.\d+)$/);
  if (m && m[1] === m[2]) {
    cleaned = m[1] + m[3];
  }
  return cleaned;
}

function parseClauseTitle(line) {
  const match = line.match(/^\*\*【(.+)】\*\*$/);
  return match ? match[1].trim() : '';
}

function parseScore(line) {
  const scoreMatch = line.match(/标准分值[：:]\s*(.+?)\*\*/);
  if (!scoreMatch) return { isControl: false, score: 0 };
  const scoreText = scoreMatch[1].trim();
  if (scoreText.includes('控制项')) return { isControl: true, score: 0 };
  const numMatch = scoreText.match(/[\d.]+/);
  return { isControl: false, score: numMatch ? parseFloat(numMatch[0]) : 0 };
}

function parseOptionLine(line) {
  if (!/^[○●]/.test(line)) return [];
  const options = [];
  const tokens = line.split(/(?=[○●])/);
  for (const token of tokens) {
    if (!token.trim()) continue;
    const isSelected = token.startsWith('●');
    let cleaned = token.replace(/^[○●]\s*/, '').replace(/\s+/g, ' ').trim();
    const scoreMatch = cleaned.match(/[（(]\s*\+?\s*([\d.]+)\s*分\s*[）)]/);
    const score = scoreMatch ? parseFloat(scoreMatch[1]) : 0;
    let label = cleaned.replace(/[（(]\s*\+?[\d.]+\s*分\s*[）)]/g, '').trim();
    // 修正“是（+3分）否”这类缺少 ○ 分隔的异常行
    if (label.endsWith('否')) {
      label = label.replace(/否$/, '').trim();
      if (!label) label = '是';
    }
    // 去掉选项中残留的“（+3分）”描述，让 label 只剩“是/否/不参评”
    label = label.replace(/[（(]\s*\+?\s*[\d.]+\s*分\s*[）)]/g, '').trim();
    if (!label && score > 0) label = '是';
    let status = 'passed';
    if (/不参评/.test(cleaned) || /不参评/.test(label)) status = 'na';
    else if (score === 0) status = 'failed';
    if (label || score > 0) options.push({ label, score, status, isSelected: false });
  }
  return options;
}

function parseSubItems(text) {
  const subItems = [];
  const lines = text.split('\n');
  let currentSub = null;
  const subStartRegex = /^([a-z][）).．]|\([a-z]\)|\d+\s+)/;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (subStartRegex.test(line)) {
      if (currentSub) subItems.push(currentSub);
      const afterPrefix = line.replace(subStartRegex, '').trim();
      const optionSplit = afterPrefix.split(/(?=[○●])/);
      const label = optionSplit[0].trim();
      currentSub = { label, optionLines: [] };
      if (optionSplit.length > 1) {
        currentSub.optionLines.push(optionSplit.slice(1).join(''));
      }
    } else if (currentSub) {
      currentSub.optionLines.push(line);
    }
  }
  if (currentSub) subItems.push(currentSub);

  // 部分多选题没有 a) b) c) 子项前缀，直接用 ○/● 选项列出，此时把每个选项作为一个 sub-item
  if (subItems.length === 0 && /分别评分并累计|多选/.test(text)) {
    const optionLines = text.split('\n').map(l => l.trim()).filter(l => /^[○●]/.test(l));
    for (const line of optionLines) {
      const options = parseOptionLine(line);
      if (options.length > 0) {
        subItems.push({ label: options[0].label, optionLines: [line] });
      }
    }
  }
  return subItems;
}

function detectScoreType(text, totalScore, isControl) {
  const optionLines = text.split('\n').map(l => l.trim()).filter(l => /^[○●]/.test(l));
  let totalOptions = 0;
  for (const l of optionLines) {
    const tokens = l.split(/(?=[○●])/);
    totalOptions += tokens.filter(t => /^[○●]/.test(t.trim())).length;
  }
  if (totalOptions < 2) return 'boolean';
  if (/分别评分并累计|多选/.test(text)) return 'multiple';
  const subStartRegex = /^([a-z][）).．]|\([a-z]\)|\d+\s+)/;
  const subLines = text.split('\n').filter(l => subStartRegex.test(l.trim()));
  if (subLines.length >= 2 && totalOptions >= subLines.length) return 'multiple';
  if (isControl) return 'boolean';
  const scores = [];
  for (const l of optionLines) {
    const tokens = l.split(/(?=[○●])/);
    for (const token of tokens) {
      const m = token.match(/[（(]\s*\+?\s*([\d.]+)\s*分\s*[）)]/);
      if (m) scores.push(parseFloat(m[1]));
    }
  }
  if (scores.length >= 2) {
    const maxScore = Math.max(...scores);
    if (Math.abs(maxScore - totalScore) < 0.01 || totalScore === 0) return 'single_choice';
  }
  return 'boolean';
}

function parseScoreOptions(text, totalScore, isControl) {
  const type = detectScoreType(text, totalScore, isControl);
  if (type === 'multiple') {
    const subItems = parseSubItems(text);
    return {
      type,
      subItems: subItems.map(sub => ({
        label: sub.label,
        options: sub.optionLines.flatMap(parseOptionLine)
      })).filter(si => si.options.length > 0)
    };
  }
  const options = text.split('\n').map(l => l.trim()).filter(l => /^[○●]/.test(l)).flatMap(parseOptionLine);
  return { type, options };
}

function inferClauseTypeAndChapter(clauseNumber, categoryChapter) {
  if (/^5\.2/.test(clauseNumber)) return { clauseType: 'system', chapter: 'Q1' };
  if (/^6\.2/.test(clauseNumber)) return { clauseType: 'system', chapter: 'Q2' };
  if (/^7\.2/.test(clauseNumber)) return { clauseType: 'system', chapter: 'Q3' };
  if (/^8\.2/.test(clauseNumber)) return { clauseType: 'system', chapter: 'Q4' };
  if (/^11\.1/.test(clauseNumber)) return { clauseType: 'system', chapter: 'Q5' };
  if (/^9\./.test(clauseNumber)) return { clauseType: 'control', chapter: 'construction' };
  if (/^10\./.test(clauseNumber)) return { clauseType: 'control', chapter: 'maintenance' };
  if (/^5\.1|^6\.1|^7\.1|^8\.1|^9\.1|^10\.1/.test(clauseNumber)) return { clauseType: 'control', chapter: categoryChapter };
  return { clauseType: 'facility', chapter: categoryChapter };
}

function parseMarkdown(content) {
  const lines = content.split(/\r?\n/);
  const categories = [];
  let currentCategory = null;
  let currentClause = null;
  let inToc = false;
  let categoryIndex = 0;

  function pushClause() {
    if (currentClause && currentCategory) {
      currentCategory.clauses.push(currentClause);
    }
    currentClause = null;
  }

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) continue;

    if (line === '## 目录') {
      inToc = true;
      continue;
    }
    if (inToc) {
      if (line.startsWith('## ')) inToc = false;
      else continue;
    }

    if (line.startsWith('## ')) {
      pushClause();
      categoryIndex++;
      const categoryName = line.replace(/^##\s*/, '').trim();
      const map = TOC_CATEGORY_MAP[categoryIndex - 1] || { code: `fm_${crypto.createHash('sha256').update(categoryName).digest('hex').slice(0, 8)}`, chapter: 'Q1' };
      currentCategory = {
        name: categoryName,
        categoryCode: map.code,
        chapter: map.chapter,
        clauses: []
      };
      categories.push(currentCategory);
    } else if (line.startsWith('### ')) {
      // 子设施名称，仅作为展示补充，不拆分类别
      const subName = line.replace(/^###\s*/, '').trim();
      if (currentCategory && !currentCategory.subFacilityName) {
        currentCategory.subFacilityName = subName;
      }
    } else if (/^\*\*【(.+)】\*\*$/.test(line)) {
      if (!currentClause) currentClause = { title: '', number: '', content: '', score: 0, isControl: false };
      currentClause.title = parseClauseTitle(line);
    } else if (line.startsWith('**条款')) {
      if (currentClause && currentClause.number) pushClause();
      if (!currentClause) currentClause = { title: '', number: '', content: '', score: 0, isControl: false };
      const num = normalizeClauseNumber(line);
      if (num) currentClause.number = num;
    } else if (/^>\s*\*\*.*标准分值[：:]\s*.+?\*\*/.test(line)) {
      if (currentClause) {
        const parsed = parseScore(line);
        currentClause.isControl = parsed.isControl;
        currentClause.score = parsed.score;
      }
      pushClause();
    } else if (currentClause) {
      currentClause.content += line + '\n';
    }
  }
  pushClause();
  return categories;
}

async function importFacilityModeClauses() {
  if (!fs.existsSync(MD_PATH)) {
    console.error(`错误：找不到文件 ${MD_PATH}`);
    process.exit(1);
  }

  const content = fs.readFileSync(MD_PATH, 'utf-8');
  const categories = parseMarkdown(content);

  // 同步模型
  await sequelize.sync();

  // 确保现有 facility_category 中存在映射的类别
  const existingCategoryCodes = new Set(
    (await FacilityCategory.findAll({ attributes: ['category_code'] })).map(c => c.category_code)
  );
  for (const cat of categories) {
    if (!existingCategoryCodes.has(cat.categoryCode)) {
      await FacilityCategory.create({
        category_code: cat.categoryCode,
        category_name: cat.name,
        chapter: cat.chapter,
        max_score: 10,
        sort_order: 0
      });
      existingCategoryCodes.add(cat.categoryCode);
    }
  }

  let categoryCount = 0;
  let clauseCount = 0;
  let skipCount = 0;

  for (let idx = 0; idx < categories.length; idx++) {
    const category = categories[idx];
    const [cat, created] = await FacilityModeCategory.findOrCreate({
      where: { category_code: category.categoryCode },
      defaults: {
        category_name: category.name,
        chapter: category.chapter,
        sort_order: idx + 1,
        max_score: 0,
        is_active: true
      }
    });
    if (created) categoryCount++;

    let effectiveMaxScore = 0;

    // 先预处理条款，按标准编号自然排序
    const preparedClauses = category.clauses
      .map((clause, cidx) => ({ ...clause, originalNumber: clause.number || String(cidx + 1) }))
      .filter(clause => {
        if (!clause.number && !clause.title) {
          skipCount++;
          return false;
        }
        const description = `[${clause.title || clause.originalNumber}] ${clause.content.trim()}`.trim();
        if (!description || description === '[]') {
          skipCount++;
          return false;
        }
        if (!clause.isControl && clause.score <= 0) {
          skipCount++;
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        return a.originalNumber.localeCompare(b.originalNumber, undefined, { numeric: true, sensitivity: 'base' });
      });

    for (let cidx = 0; cidx < preparedClauses.length; cidx++) {
      const clause = preparedClauses[cidx];
      const originalNumber = clause.originalNumber;
      const clauseNumber = `${category.categoryCode}-${originalNumber}`;
      const effectiveScore = clause.isControl ? 0 : clause.score;
      effectiveMaxScore += effectiveScore;

      const { clauseType, chapter } = inferClauseTypeAndChapter(originalNumber, category.chapter);
      const scoreOptions = parseScoreOptions(clause.content, clause.score, clause.isControl);

      await FacilityModeClause.findOrCreate({
        where: { clause_number: clauseNumber },
        defaults: {
          standard_clause_number: originalNumber,
          category_code: category.categoryCode,
          chapter,
          clause_type: clauseType,
          title: clause.title || originalNumber,
          content: clause.content.trim(),
          max_score: effectiveScore,
          is_control: clause.isControl,
          score_type: scoreOptions.type,
          score_options: scoreOptions.type === 'boolean' ? null : scoreOptions,
          sort_order: cidx + 1,
          is_active: true
        }
      });
      clauseCount++;
    }

    await cat.update({ max_score: effectiveMaxScore });
  }

  console.log(`设施模式导入完成：类别 ${categoryCount} 个，条款 ${clauseCount} 条，跳过 ${skipCount} 条`);
  console.log(`总类别数: ${await FacilityModeCategory.count()}`);
  console.log(`总条款数: ${await FacilityModeClause.count()}`);
}

if (require.main === module) {
  importFacilityModeClauses()
    .then(() => process.exit(0))
    .catch(err => {
      console.error('导入失败:', err);
      process.exit(1);
    });
}

module.exports = importFacilityModeClauses;
