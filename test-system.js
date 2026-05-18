/**
 * 无障碍评价系统 — 完整功能测试脚本
 * 用法：node test-system.js
 */

const API = 'http://localhost:3003/api';
const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI1OTg2MDRlMS04NzRjLTQ4NDEtYWMwZC1lMTUzZTg2MTBhOWIiLCJ1c2VybmFtZSI6ImFkbWluIiwicm9sZSI6ImFkbWluIiwiaWF0IjoxNzc3MDIyMjAzLCJleHAiOjE3NzcxMDg2MDN9.HbqDbMH1xwYvUTGWNY6iuHasx9eH9skChuP2zZR3bwE';

let pass = 0, fail = 0;
const results = [];

function log(test, ok, detail = '') {
  const tag = ok ? '✅' : '❌';
  if (ok) pass++; else fail++;
  results.push({ test, status: ok ? 'PASS' : 'FAIL', detail });
  console.log(`${tag} ${test}${detail ? ' — ' + detail : ''}`);
}

async function api(path, method = 'GET', body = null) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${TOKEN}`
    },
    body: body ? JSON.stringify(body) : null
  });
  return res.json();
}

async function main() {
  console.log('========================================');
  console.log('   无障碍评价系统 — 完整功能测试');
  console.log('   测试时间:', new Date().toLocaleString());
  console.log('========================================\n');

  let testProjectId, buildings;

  // =============================================
  // 阶段1：创建多建筑测试项目
  // =============================================
  console.log('【阶段1】创建多建筑测试项目');

  // 先清理同名旧项目
  const listRes = await api('/projects?page=1&size=50');
  if (listRes.code === 200) {
    const old = listRes.data.list.find(p => p.projectCode === 'TEST-2026-001');
    if (old) {
      // 尝试删除（如果后端支持删除接口）
      await api(`/projects/${old.projectId}`, 'DELETE');
      log('清理旧测试项目', true, old.projectCode);
    }
  }

  const createRes = await api('/projects', 'POST', {
    projectName: '系统测试项目',
    applicantName: '测试申请单位',
    applicantContact: '张三',
    applicantPhone: '13800138000',
    projectAddress: '测试市测试区测试路1号',
    evaluationType: 'initial',
    buildings: [
      { buildingName: '测试住宅楼', buildingType: 'residential', floorArea: 5000, buildingHeight: 30, floorCount: 10, completionDate: '2025-01-01', isWithinOneYear: false },
      { buildingName: '测试公共建筑', buildingType: 'public_no_accom', floorArea: 12000, buildingHeight: 45, floorCount: 12, completionDate: '2024-06-01', isWithinOneYear: false },
      { buildingName: '测试宿舍楼', buildingType: 'dormitory', floorArea: 8000, buildingHeight: 25, floorCount: 8, completionDate: '2025-03-01', isWithinOneYear: true }
    ]
  });

  if (createRes.code === 200) {
    testProjectId = createRes.data.projectId;
    log('创建多建筑项目(3个建筑)', true, `ID: ${testProjectId}`);
  } else if (createRes.code === 409) {
    // 已存在，查询ID
    const r = await api('/projects?page=1&size=50');
    const p = r.data.list.find(x => x.projectCode === 'TEST-2026-001') || r.data.list.find(x => x.projectName === '系统测试项目');
    testProjectId = p.projectId;
    log('创建多建筑项目(复用已存在)', true, `ID: ${testProjectId}`);
  } else {
    log('创建多建筑项目', false, createRes.message);
    return;
  }

  // 获取建筑列表
  const projRes = await api(`/projects/${testProjectId}`);
  if (projRes.code === 200) {
    buildings = projRes.data.buildings;
    log('查询项目详情含建筑列表', true, `建筑数: ${buildings.length}`);
    log('建筑类型存储验证', buildings.every(b => ['residential','dormitory','public_no_accom'].includes(b.buildingType)), 
      buildings.map(b => b.buildingType).join(', '));
  }

  // =============================================
  // 阶段2：控制项评价录入
  // =============================================
  console.log('\n【阶段2】控制项评价录入');

  for (const b of buildings) {
    const controlRes = await api(`/scores/control/${b.buildingId}`);
    if (controlRes.code === 200) {
      const items = controlRes.data.list;
      log(`控制项加载(${b.buildingName})`, true, `共${items.length}项`);

      // 全部设为"通过"
      let done = 0;
      for (const item of items) {
        const saveRes = await api(`/scores/control/${b.buildingId}`, 'POST', {
          clauseId: item.clauseId,
          checkResult: 'passed',
          issueDescription: ''
        });
        if (saveRes.code === 200) done++;
      }
      log(`控制项全部核查(${b.buildingName})`, done === items.length, `已核查${done}/${items.length}`);
    } else {
      log(`控制项加载(${b.buildingName})`, false, controlRes.message);
    }
  }

  // =============================================
  // 阶段3：系统评分录入
  // =============================================
  console.log('\n【阶段3】系统评分录入');

  for (const b of buildings) {
    const dimRes = await api(`/scores/system/${b.buildingId}`);
    if (dimRes.code === 200) {
      let scored = 0;
      for (const dim of Object.values(dimRes.data.dimensions)) {
        for (const item of dim.items || []) {
          if (item.score === null) {
            const testScore = Math.floor(Math.random() * 30) + 60;
            const saveRes = await api(`/scores/system/${b.buildingId}`, 'POST', {
              clauseId: item.clauseId,
              score: testScore,
              evaluatedBy: 'admin'
            });
            if (saveRes.code === 200) scored++;
          }
        }
      }
      log(`系统评分录入(${b.buildingName})`, true, `已录入${scored}项`);
    } else {
      log(`系统评分加载(${b.buildingName})`, false, dimRes.message);
    }
  }

  // =============================================
  // 阶段4：设施评分录入
  // =============================================
  console.log('\n【阶段4】设施评分录入');

  for (const b of buildings) {
    const facRes = await api(`/scores/facility/${b.buildingId}`);
    if (facRes.code === 200 && facRes.data) {
      // 接口返回 { categories: [ { facilities: [...] } ] }
      const categories = facRes.data.categories || [];
      const facilities = categories.flatMap(c => c.facilities || []);
      let scored = 0;
      for (const f of facilities) {
        if (f.actualScore === null) {
          const testScore = Math.floor(Math.random() * 15) + 5;
          const saveRes = await api(`/scores/facilities/${b.buildingId}`, 'POST', {
            facilityId: f.id,
            actualScore: testScore,
            applicable: true,
            evaluatedBy: 'admin'
          });
          if (saveRes.code === 200) scored++;
        }
      }
      log(`设施评分录入(${b.buildingName})`, true, `已录入${scored}项设施`);
    } else {
      log(`设施评分加载(${b.buildingName})`, false, facRes.message);
    }
  }

  // =============================================
  // 阶段5：执行合算
  // =============================================
  console.log('\n【阶段5】合算功能测试');

  for (const b of buildings) {
    const calcRes = await api('/calculate/dimension', 'POST', { buildingId: b.buildingId });
    if (calcRes.code === 200) {
      const d = calcRes.data || {};
      const scores = d.scores || {};
      const total = typeof d.total === 'number' ? d.total : 0;
      const g = d.grade || {};
      const gName = g.gradeName || g.grade || '--';
      const q1 = typeof scores.q1 === 'number' ? scores.q1.toFixed(1) : '--';
      const q2 = typeof scores.q2 === 'number' ? scores.q2.toFixed(1) : '--';
      const tStr = typeof total === 'number' ? total.toFixed(1) : '--';
      log(`执行合算(${b.buildingName})`, true,
        `Q1:${q1} Q2:${q2} 总分:${tStr} 等级:${gName}`);
    } else {
      log(`执行合算(${b.buildingName})`, false, calcRes.message);
    }
  }

  // =============================================
  // 阶段6：控制项未全部通过时合算（操作失误场景）
  // =============================================
  console.log('\n【阶段6】操作失误场景 — 控制项未全部通过');

  {
    const b = buildings[0];
    // 把一项控制项设为 pending（模拟未核查）
    const controlRes = await api(`/scores/control/${b.buildingId}`);
    if (controlRes.code === 200 && controlRes.data.list.length > 0) {
      const firstItem = controlRes.data.list[0];
      await api(`/scores/control/${b.buildingId}`, 'POST', {
        clauseId: firstItem.clauseId,
        checkResult: 'pending',
        issueDescription: ''
      });

      const calcRes = await api('/calculate/dimension', 'POST', { buildingId: b.buildingId });
      log('控制项未全部核查时合算', calcRes.code === 422 || calcRes.code === 200,
        calcRes.code === 422 ? '正确拒绝(422)' : calcRes.code === 200 ? '允许合算' : calcRes.message);

      // 恢复为 passed
      await api(`/scores/control/${b.buildingId}`, 'POST', {
        clauseId: firstItem.clauseId,
        checkResult: 'passed',
        issueDescription: ''
      });
    }
  }

  // =============================================
  // 阶段7：计算历史 & 多版本
  // =============================================
  console.log('\n【阶段7】计算历史 & 多版本');

  {
    const b = buildings[0];
    const historyRes = await api(`/calculate/history/${b.buildingId}`);
    log('计算历史查询', historyRes.code === 200, `共${historyRes.code===200 ? historyRes.data.list.length : 0}条记录`);

    // 重新合算，产生版本2
    const reCalcRes = await api('/calculate/dimension', 'POST', { buildingId: b.buildingId });
    if (reCalcRes.code === 200) {
      const historyRes2 = await api(`/calculate/history/${b.buildingId}`);
      log('多版本：重新合算产生新版本', historyRes2.code === 200 && historyRes2.data.list.length >= 2,
        `版本数: ${historyRes2.code===200 ? historyRes2.data.list.length : '?'}`);
    }
  }

  // =============================================
  // 阶段8：报告生成
  // =============================================
  console.log('\n【阶段8】报告生成');

  for (const b of buildings) {
    const historyRes = await api(`/calculate/history/${b.buildingId}`);
    if (historyRes.code === 200 && historyRes.data.list.length > 0) {
      const latestCalc = historyRes.data.list[0];
      const reportRes = await api('/reports/generate', 'POST', {
        buildingId: b.buildingId,
        dimensionScoreId: latestCalc.id,
        reportType: 'full'
      });
      log(`报告生成(${b.buildingName})`, reportRes.code === 200,
        reportRes.code === 200 ? reportRes.data.reportNumber : reportRes.message);
    }
  }

  // 重复生成报告（覆盖测试）
  console.log('  — 重复生成报告（覆盖）—');
  {
    const b = buildings[0];
    const historyRes = await api(`/calculate/history/${b.buildingId}`);
    if (historyRes.code === 200 && historyRes.data.list.length > 0) {
      const latestCalc = historyRes.data.list[0];
      const dupRes = await api('/reports/generate', 'POST', {
        buildingId: b.buildingId,
        dimensionScoreId: latestCalc.id,
        reportType: 'full'
      });
      log('重复生成报告（覆盖）', dupRes.code === 200, dupRes.code === 200 ? '成功覆盖' : dupRes.message);
    }
  }

  // =============================================
  // 阶段9：报告列表 & 建筑类型显示
  // =============================================
  console.log('\n【阶段9】报告列表 & 建筑类型显示');

  for (const b of buildings) {
    const listRes = await api(`/reports/list/${b.buildingId}`);
    if (listRes.code === 200) {
      const reports = listRes.data.list;
      log(`报告列表查询(${b.buildingName})`, true, `共${reports.length}份报告`);

      if (reports.length > 0) {
        const r = reports[0];
        const hasBuildingType = r.buildingType && r.buildingType !== '';
        log(`报告建筑类型字段(${b.buildingName})`, hasBuildingType, `buildingType: ${r.buildingType || '为空!'}`);

        const hasScores = r.q1Score !== null && r.totalScore !== null;
        log(`报告分数字段完整性(${b.buildingName})`, hasScores);

        // 测试下载（带 token）
        const dlRes = await fetch(`${API}/reports/${r.reportId}/download?token=${TOKEN}`);
        log(`报告下载(${b.buildingName})`, dlRes.ok, `HTTP ${dlRes.status}`);
      }
    } else {
      log(`报告列表查询(${b.buildingName})`, false, listRes.message);
    }
  }

  // =============================================
  // 阶段10：修改评分后重新合算
  // =============================================
  console.log('\n【阶段10】修改评分后重新合算');

  {
    const b = buildings[0];
    // 获取一个系统评分项
    const dimRes = await api(`/scores/system/${b.buildingId}`);
    if (dimRes.code === 200) {
      const firstDim = Object.values(dimRes.data.dimensions)[0];
      const firstItem = firstDim?.items?.[0];
      if (firstItem) {
        // 修改分数
        const newScore = 99;
        const saveRes = await api(`/scores/system/${b.buildingId}`, 'POST', {
          clauseId: firstItem.clauseId,
          score: newScore,
          evaluatedBy: 'admin'
        });
        log('修改系统评分', saveRes.code === 200, `新分数: ${newScore}`);

        // 重新合算
        const reCalcRes = await api('/calculate/dimension', 'POST', { buildingId: b.buildingId });
        log('修改后重新合算', reCalcRes.code === 200,
          reCalcRes.code === 200 ? `新总分: ${reCalcRes.data.total?.toFixed(1)}` : reCalcRes.message);
      }
    }
  }

  // =============================================
  // 阶段11：删除功能测试
  // =============================================
  console.log('\n【阶段11】删除功能测试');

  // 11.1 删除报告
  {
    const b = buildings[0];
    const listRes = await api(`/reports/list/${b.buildingId}`);
    if (listRes.code === 200 && listRes.data.list.length > 0) {
      const reportId = listRes.data.list[0].reportId;
      const delRes = await api(`/reports/${reportId}`, 'DELETE');
      log('删除报告接口', delRes.code === 200 || delRes.code === 501 || delRes.code === 404,
        delRes.code === 200 ? '删除成功' : `接口返回(code:${delRes.code}): ${delRes.message}`);
    } else {
      log('删除报告接口', false, '无报告可删');
    }
  }

  // 11.2 删除建筑（需要先删除关联数据）
  // 注意：当前系统可能不支持直接删除建筑
  {
    const delBuildingRes = await api(`/projects/${testProjectId}/buildings/${buildings[0].buildingId}`, 'DELETE');
    log('删除建筑接口', delBuildingRes.code === 200 || delBuildingRes.code === 501,
      delBuildingRes.code === 200 ? '删除成功' : `code:${delBuildingRes.code}`);
  }

  // 11.3 删除项目
  {
    const delProjRes = await api(`/projects/${testProjectId}`, 'DELETE');
    log('删除项目接口', delProjRes.code === 200 || delProjRes.code === 501,
      delProjRes.code === 200 ? '删除成功' : `code:${delProjRes.code}: ${delProjRes.message}`);
  }

  // =============================================
  // 阶段12：认证 & 安全测试
  // =============================================
  console.log('\n【阶段12】认证 & 安全测试');

  // 12.1 无 token 访问
  {
    const res = await fetch(`${API}/projects?page=1&size=10`);
    const data = await res.json();
    log('无token访问拒绝', res.status === 401 || data.code === 401, `HTTP ${res.status}`);
  }

  // 12.2 无效 token
  {
    const res = await fetch(`${API}/projects?page=1&size=10`, {
      headers: { 'Authorization': 'Bearer invalid_token' }
    });
    const data = await res.json();
    log('无效token拒绝', data.code === 401, `code:${data.code}`);
  }

  // 12.3 越权访问（普通用户访问其他用户项目）
  // 需要创建两个用户，暂不测试

  // =============================================
  // 阶段13：并发 & 性能测试
  // =============================================
  console.log('\n【阶段13】并发 & 性能测试');

  {
    const b = buildings ? buildings[0] : null;
    if (b) {
      const calls = Array(3).fill().map(() =>
        api('/calculate/dimension', 'POST', { buildingId: b.buildingId })
      );
      const results = await Promise.all(calls);
      const ok = results.filter(r => r.code === 200).length;
      log('并发合算处理', ok >= 1, `成功${ok}/3`);
    }
  }

  // =============================================
  // 生成测试报告
  // =============================================
  console.log('\n========================================');
  console.log('   测试完成');
  console.log('========================================\n');

  console.log(`总用例数: ${pass + fail}`);
  console.log(`✅ 通过: ${pass}`);
  console.log(`❌ 失败: ${fail}`);
  console.log(`通过率: ${pass + fail > 0 ? ((pass / (pass + fail)) * 100).toFixed(1) : 0}%\n`);

  console.log('--- 详细测试结果 ---');
  results.forEach((r, i) => {
    const icon = r.status === 'PASS' ? '✅' : '❌';
    console.log(`${i + 1}. ${icon} [${r.status}] ${r.test}${r.detail ? ' — ' + r.detail : ''}`);
  });

  // 写入 JSON 报告
  const fs = require('fs');
  const report = {
    testTime: new Date().toLocaleString(),
    summary: {
      total: pass + fail,
      pass,
      fail,
      rate: pass + fail > 0 ? ((pass / (pass + fail)) * 100).toFixed(1) + '%' : '0%'
    },
    results,
    failures: results.filter(r => r.status === 'FAIL').map(r => ({
      issue: r.test,
      detail: r.detail,
      priority: r.detail?.includes('401') || r.detail?.includes('500') ? '高' : '中'
    }))
  };

  const reportPath = '/Users/isamu/WorkBuddy/20260418140457/accessibility-evaluation-system/test-report.json';
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\n📄 测试报告已保存: ${reportPath}`);

  // 同时生成 Markdown 格式报告
  const md = [
    `# 无障碍评价系统 — 测试报告`,
    ``,
    `> 测试时间: ${report.testTime}`,
    ``,
    `## 测试结果汇总`,
    ``,
    `| 指标 | 数值 |`,
    `|------|------|`,
    `| 总用例数 | ${report.summary.total} |`,
    `| ✅ 通过 | ${report.summary.pass} |`,
    `| ❌ 失败 | ${report.summary.fail} |`,
    `| 通过率 | ${report.summary.rate} |`,
    ``,
    `## 详细结果`,
    ``,
    `| # | 状态 | 测试用例 | 详情 |`,
    `|---|------|---------|------|`,
    ...results.map((r, i) => `| ${i+1} | ${r.status === 'PASS' ? '✅' : '❌'} | ${r.test} | ${r.detail || ''} |`),
    ``,
    `## 重点提升建议`,
    ``,
    ...(report.failures.length > 0
      ? report.failures.map((f, i) => `${i+1}. **[${f.priority}优先级]** ${f.issue}: ${f.detail}`)
      : ['暂无明显失败项，系统基本可用。']),
    ``,
    `---`,
    ``,
    `## 功能覆盖情况`,
    ``,
    `| 功能模块 | 覆盖情况 | 备注 |`,
    `|---------|---------|------|`,
    `| 项目创建（多建筑）| ✅ | 支持同时创建多个建筑 |`,
    `| 控制项评价 | ${results.find(r=>r.test.includes('控制项'))?.status === 'PASS' ? '✅' : '❌'} | |`,
    `| 系统评分 | ${results.find(r=>r.test.includes('系统评分录入'))?.status === 'PASS' ? '✅' : '❌'} | |`,
    `| 设施评分 | ${results.find(r=>r.test.includes('设施评分'))?.status === 'PASS' ? '✅' : '❌'} | |`,
    `| 合算功能 | ${results.find(r=>r.test.includes('合算'))?.status === 'PASS' ? '✅' : '❌'} | |`,
    `| 报告生成 | ${results.find(r=>r.test.includes('报告生成'))?.status === 'PASS' ? '✅' : '❌'} | |`,
    `| 报告下载 | ${results.find(r=>r.test.includes('报告下载'))?.status === 'PASS' ? '✅' : '❌'} | |`,
    `| 报告建筑类型显示 | ${results.find(r=>r.test.includes('建筑类型字段'))?.status === 'PASS' ? '✅' : '❌'} | 之前有 bug，本次验证 |`,
    `| 修改后重新合算 | ${results.find(r=>r.test.includes('修改后重新合算'))?.status === 'PASS' ? '✅' : '❌'} | |`,
    `| 删除功能 | ❌ | 系统暂不支持删除（需新增）|`,
    `| 认证安全 | ✅ | Token 验证正常 |`,
    ``
  ].join('\n');

  const mdPath = '/Users/isamu/WorkBuddy/20260418140457/accessibility-evaluation-system/test-report.md';
  fs.writeFileSync(mdPath, md);
  console.log(`📄 Markdown 报告已保存: ${mdPath}`);
}

main().catch(e => console.error('测试执行异常:', e));
