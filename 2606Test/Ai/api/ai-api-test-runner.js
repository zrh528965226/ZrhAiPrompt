const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TEST_ROOT = path.resolve(__dirname, '..');
const REPORT_DIR = path.join(TEST_ROOT, 'reports');
const RUN_ID = `ai_api_test_${Date.now()}`;

const config = {
  baseUrl: process.env.AI_TEST_BASE_URL || process.env.INDEX_TEST_BASE_URL || 'http://127.0.0.1:3000',
  timeoutMs: Number(process.env.AI_API_TIMEOUT_MS || 15000),
  accounts: [
    {
      role: 'user',
      label: '普通用户',
      username: process.env.AI_TEST_USER || process.env.INDEX_TEST_USER || 'zrh006',
      password: process.env.AI_TEST_PASSWORD || process.env.INDEX_TEST_PASSWORD || '123456'
    },
    {
      role: 'admin',
      label: '管理员',
      username: process.env.AI_TEST_ADMIN_USER || process.env.INDEX_TEST_ADMIN_USER || 'zrh',
      password: process.env.AI_TEST_ADMIN_PASSWORD || process.env.INDEX_TEST_ADMIN_PASSWORD || 'zrh001'
    }
  ]
};

const results = [];
let authToken = '';
let currentAccount = null;

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function stamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function addResult(suite, name, passed, details = {}) {
  const ts = Date.now();
  results.push({
    uuid: crypto.randomUUID(),
    suite,
    account: currentAccount ? currentAccount.label : '',
    role: currentAccount ? currentAccount.role : '',
    name,
    status: passed ? 'PASS' : 'FAIL',
    passed: !!passed,
    target: details.target || '',
    expected: details.expected || '',
    actual: details.actual || '',
    message: details.message || '',
    data: details.data || null,
    start: ts,
    stop: Date.now()
  });
}

function addSkip(suite, name, details = {}) {
  const ts = Date.now();
  results.push({
    uuid: crypto.randomUUID(),
    suite,
    account: currentAccount ? currentAccount.label : '',
    role: currentAccount ? currentAccount.role : '',
    name,
    status: 'SKIP',
    passed: null,
    target: details.target || '',
    expected: details.expected || '',
    actual: details.actual || '',
    message: details.message || '',
    data: details.data || null,
    start: ts,
    stop: ts
  });
}

async function request(method, apiPath, options = {}) {
  const headers = Object.assign({}, options.headers || {});
  if (authToken && options.auth !== false) headers.Authorization = `Bearer ${authToken}`;
  if (options.body !== undefined && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const res = await fetch(config.baseUrl + apiPath, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch (_) {
      json = null;
    }
    return { res, text, json };
  } finally {
    clearTimeout(timer);
  }
}

function line(out) {
  const keys = out.json && typeof out.json === 'object' ? Object.keys(out.json).slice(0, 8).join(',') : 'none';
  return `${out.res.status}; keys=${keys}; body=${out.text.slice(0, 180)}`;
}

async function runCase(suite, name, fn) {
  try {
    await fn();
  } catch (err) {
    addResult(suite, name, false, { message: err.stack || err.message || String(err) });
  }
}

async function login(account) {
  currentAccount = account;
  authToken = '';
  const out = await request('POST', '/api/login', {
    auth: false,
    body: { username: account.username, password: account.password }
  });
  const ok = out.res.status === 200 && out.json && out.json.token;
  addResult('Auth', '账号登录并返回 token', ok, {
    target: 'POST /api/login',
    expected: '200 + token',
    actual: line(out)
  });
  if (!ok) throw new Error(`${account.label} 登录失败：${line(out)}`);
  authToken = out.json.token;
}

async function securityCases() {
  currentAccount = null;
  authToken = '';
  await runCase('Security', '无 token 读取 AI 日志被拒绝', async () => {
    const out = await request('GET', '/api/ai/logs?limit=1', { auth: false });
    addResult('Security', '无 token 读取 AI 日志被拒绝', [401, 403].includes(out.res.status), {
      target: 'GET /api/ai/logs?limit=1',
      expected: '401/403',
      actual: line(out)
    });
  });
}

async function settingsCases() {
  await runCase('Settings', '读取 ai_config 设置', async () => {
    const out = await request('GET', '/api/settings/ai_config');
    addResult('Settings', '读取 ai_config 设置', out.res.status === 200, {
      target: 'GET /api/settings/ai_config',
      expected: '200 JSON/null',
      actual: line(out)
    });
  });

  addSkip('Settings', '写入 ai_config 成功路径', {
    target: 'POST /api/settings/ai_config',
    expected: 'Skipped',
    actual: 'Skipped by safety guard',
    message: '该接口会覆盖真实 AI 配置，自动化默认不执行。'
  });
}

async function aiLogCases() {
  await runCase('AI日志', '缺少必填字段时保存失败', async () => {
    const out = await request('POST', '/api/ai/logs', { body: { model: 'DeepSeek' } });
    addResult('AI日志', '缺少必填字段时保存失败', out.res.status === 400, {
      target: 'POST /api/ai/logs',
      expected: '400',
      actual: line(out)
    });
  });

  await runCase('AI日志', '保存完整 AI 日志成功', async () => {
    const out = await request('POST', '/api/ai/logs', {
      body: {
        model: 'Ai.html API Test',
        prompt: `自动化测试提示词 ${RUN_ID}`,
        response: '自动化测试响应',
        createdAt: new Date().toISOString()
      }
    });
    addResult('AI日志', '保存完整 AI 日志成功', out.res.status >= 200 && out.res.status < 300, {
      target: 'POST /api/ai/logs',
      expected: '2xx',
      actual: line(out)
    });
  });

  await runCase('AI日志', '按 limit 查询 AI 日志列表', async () => {
    const out = await request('GET', '/api/ai/logs?limit=10');
    const ok = out.res.status === 200 && (Array.isArray(out.json) || Array.isArray(out.json?.logs) || Array.isArray(out.json?.data));
    addResult('AI日志', '按 limit 查询 AI 日志列表', ok, {
      target: 'GET /api/ai/logs?limit=10',
      expected: '200 + array',
      actual: line(out)
    });
  });

  await runCase('AI日志', '按日期区间查询 AI 日志', async () => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
    const out = await request('GET', `/api/ai/logs?startDate=${start}&endDate=${end}`);
    addResult('AI日志', '按日期区间查询 AI 日志', out.res.status === 200, {
      target: 'GET /api/ai/logs?startDate&endDate',
      expected: '200',
      actual: line(out)
    });
  });
}

async function blogCases() {
  if (!currentAccount || currentAccount.role !== 'admin') {
    addSkip('博客导入', '普通用户不执行博客写入清理', { message: '博客写入使用管理员账号执行。' });
    return;
  }

  await runCase('博客导入', '空博客内容保存失败', async () => {
    const out = await request('POST', '/api/blogs/item', { body: null });
    addResult('博客导入', '空博客内容保存失败', out.res.status >= 400, {
      target: 'POST /api/blogs/item',
      expected: '4xx',
      actual: line(out)
    });
  });

  await runCase('博客导入', '保存临时博客成功', async () => {
    const title = `__ai_api_blog_${Date.now()}__`;
    const item = {
      id: `ai-api-${Date.now()}`,
      title,
      content: `Ai.html API 自动化临时内容 ${RUN_ID}`,
      tags: ['ai-api', 'temp'],
      images: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const out = await request('POST', '/api/blogs/item', { body: item });
    const ok = out.res.status >= 200 && out.res.status < 300;
    addResult('博客导入', '保存临时博客成功', ok, {
      target: 'POST /api/blogs/item',
      expected: '2xx',
      actual: line(out)
    });
    if (ok) {
      await request('POST', '/api/recycle-bin/blogs', { body: item }).catch(() => null);
      await request('DELETE', `/api/recycle-bin/blogs/${encodeURIComponent(item.id)}`).catch(() => null);
    }
  });
}

function renderReport(summary) {
  const rows = results.map((r) => `
    <tr class="${r.status.toLowerCase()}">
      <td>${escapeHtml(r.status)}</td>
      <td>${escapeHtml(r.suite)}</td>
      <td>${escapeHtml(r.name)}</td>
      <td>${escapeHtml(r.account)}</td>
      <td>${escapeHtml(r.target)}</td>
      <td>${escapeHtml(r.expected)}</td>
      <td>${escapeHtml(r.actual)}</td>
      <td>${escapeHtml(r.message)}</td>
    </tr>`).join('');
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>Ai.html 接口自动化测试报告</title>
  <style>
    body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;margin:24px;color:#111827;background:#f8fafc}
    h1{font-size:22px;margin:0 0 12px}
    .summary{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0}
    .card{background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:12px 16px}
    table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e5e7eb}
    th,td{border-bottom:1px solid #e5e7eb;padding:8px 10px;text-align:left;vertical-align:top;font-size:13px}
    th{background:#111827;color:#fff;position:sticky;top:0}
    tr.pass td:first-child{color:#059669;font-weight:700}
    tr.fail td:first-child{color:#dc2626;font-weight:700}
    tr.skip td:first-child{color:#d97706;font-weight:700}
  </style>
</head>
<body>
  <h1>Ai.html 接口自动化测试报告</h1>
  <div>目标地址：${escapeHtml(config.baseUrl)}　运行时间：${escapeHtml(summary.runAt)}</div>
  <div class="summary">
    <div class="card">总数：${summary.total}</div>
    <div class="card">通过：${summary.pass}</div>
    <div class="card">失败：${summary.fail}</div>
    <div class="card">跳过：${summary.skip}</div>
  </div>
  <table>
    <thead><tr><th>状态</th><th>套件</th><th>用例</th><th>账号</th><th>目标</th><th>预期</th><th>实际</th><th>备注</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
}

async function main() {
  ensureDir(REPORT_DIR);
  console.log(`Ai API test started: ${new Date().toISOString()}`);
  console.log(`Target: ${config.baseUrl}`);

  await securityCases();
  for (const account of config.accounts) {
    await login(account);
    await settingsCases();
    await aiLogCases();
    await blogCases();
  }

  const summary = {
    runAt: new Date().toISOString(),
    runId: RUN_ID,
    baseUrl: config.baseUrl,
    total: results.length,
    pass: results.filter((r) => r.status === 'PASS').length,
    fail: results.filter((r) => r.status === 'FAIL').length,
    skip: results.filter((r) => r.status === 'SKIP').length
  };

  const report = { summary, results };
  const jsonPath = path.join(REPORT_DIR, `api-result-${stamp()}.json`);
  const htmlPath = path.join(REPORT_DIR, `api-result-${stamp()}.html`);
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf8');
  fs.writeFileSync(htmlPath, renderReport(summary), 'utf8');
  fs.copyFileSync(jsonPath, path.join(REPORT_DIR, 'api-result-latest.json'));
  fs.copyFileSync(htmlPath, path.join(REPORT_DIR, 'api-result-latest.html'));

  console.log(`Total: ${summary.total}, PASS: ${summary.pass}, FAIL: ${summary.fail}, SKIP: ${summary.skip}`);
  console.log(`HTML: ${path.join(REPORT_DIR, 'api-result-latest.html')}`);
  console.log(`JSON: ${path.join(REPORT_DIR, 'api-result-latest.json')}`);
  if (summary.fail > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
