const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const RESULTS_DIR = path.join(__dirname, 'results');
const ALLURE_RESULTS_DIR = path.join(__dirname, 'allure-results');
const RUN_ID = `index_api_test_${Date.now()}`;

const config = {
  baseUrl: process.env.INDEX_TEST_BASE_URL || 'http://127.0.0.1:3000',
  pagePath: '/IndexView.html',
  timeoutMs: Number(process.env.INDEX_TEST_TIMEOUT_MS || 15000),
  accounts: [
    {
      role: 'user',
      label: '普通用户',
      username: process.env.INDEX_TEST_USER || 'zrh006',
      password: process.env.INDEX_TEST_PASSWORD || '123456',
      required: true
    },
    {
      role: 'admin',
      label: '管理员',
      username: process.env.INDEX_TEST_ADMIN_USER || 'zrh',
      password: process.env.INDEX_TEST_ADMIN_PASSWORD || 'zrh001',
      required: true
    }
  ]
};

const results = [];
let authToken = '';
let currentAccount = null;
let currentUser = null;

function nowStamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function cleanDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  ensureDir(dir);
}

function encodeHtml(value) {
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
    account: details.account || (currentAccount ? currentAccount.label : ''),
    role: details.role || (currentAccount ? currentAccount.role : ''),
    name,
    passed: !!passed,
    status: passed ? 'PASS' : 'FAIL',
    target: details.target || '',
    expected: details.expected || '',
    actual: details.actual || '',
    message: details.message || '',
    data: details.data || null,
    start: details.start || ts,
    stop: details.stop || ts
  });
}

function addSkip(suite, name, details = {}) {
  const ts = Date.now();
  results.push({
    uuid: crypto.randomUUID(),
    suite,
    account: details.account || (currentAccount ? currentAccount.label : ''),
    role: details.role || (currentAccount ? currentAccount.role : ''),
    name,
    passed: null,
    status: 'SKIP',
    target: details.target || '',
    expected: details.expected || '',
    actual: details.actual || '',
    message: details.message || '',
    data: details.data || null,
    start: details.start || ts,
    stop: details.stop || ts
  });
}

async function request(method, apiPath, options = {}) {
  if (
    method.toUpperCase() === 'POST'
    && apiPath === '/api/prompts'
    && Array.isArray(options.body)
    && options.body.length > 0
    && process.env.INDEX_TEST_ALLOW_BULK_PROMPTS_WRITE !== '1'
  ) {
    throw new Error('Safety guard: non-empty POST /api/prompts is disabled because it overwrites the full prompt library.');
  }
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

function statusLine(out) {
  const keys = out.json && typeof out.json === 'object' ? Object.keys(out.json).slice(0, 8).join(',') : 'none';
  return `${out.res.status}; keys=${keys}; body=${out.text.slice(0, 160)}`;
}

function expectStatus(suite, name, out, expectedStatus, details = {}) {
  addResult(suite, name, out.res.status === expectedStatus, {
    target: details.target || name,
    expected: `${expectedStatus}`,
    actual: statusLine(out),
    message: details.message || '',
    data: details.data
  });
}

function makePrompt(overrides = {}) {
  const index = overrides.index || (900000000 + Math.floor(Math.random() * 999999));
  return Object.assign({
    index,
    title: `__${RUN_ID}_title_${index}`,
    tags: ['30日更新'],
    customTags: [],
    img: [],
    imgs: [],
    prompt: `__${RUN_ID}_prompt_${index}`,
    prompt_en: `__${RUN_ID}_prompt_en_${index}`,
    note: 'Created by IndexView automated API test. Safe to delete.',
    source: 'IndexView automated test',
    card_username: `__${RUN_ID}_tester`,
    updatedAt: new Date().toISOString()
  }, overrides);
}

function tinyPngDataUrl() {
  return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=';
}

async function login(account) {
  currentAccount = account;
  currentUser = null;
  authToken = '';
  const out = await request('POST', '/api/login', {
    auth: false,
    body: { username: account.username, password: account.password }
  });
  authToken = out.json && out.json.token;
  currentUser = out.json && out.json.user ? out.json.user : null;
  addResult('Auth', '账号登录并返回 token', out.res.status === 200 && !!authToken && !!out.json.user, {
    target: 'POST /api/login',
    expected: '200 + token + user',
    actual: statusLine(out),
    data: out.json && out.json.user ? { user: out.json.user } : null
  });
  return !!authToken;
}

function permissions() {
  return currentUser && Array.isArray(currentUser.permissions) ? currentUser.permissions : [];
}

function hasAnyPermission(names) {
  const set = new Set(permissions());
  return names.some((name) => set.has(name));
}

function canEditIndexContent() {
  return currentUser && (
    currentUser.role === 'admin'
    || currentUser.username === 'zrh'
    || hasAnyPermission(['content_edit_mode', 'edit_card', 'edit_index', 'add_card'])
  );
}

function unwrapSettingValue(value) {
  return value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'value') ? value.value : value;
}

async function getFirstPrompt() {
  const out = await request('GET', '/api/prompts?page=1&limit=1&fields=list');
  const item = out.json && Array.isArray(out.json.data) ? out.json.data[0] : null;
  return { out, item };
}

function itemContainsTag(item, tag) {
  return Array.isArray(item.tags) && item.tags.includes(tag);
}

async function runAuthNegativeTests() {
  const wrong = await request('POST', '/api/login', {
    auth: false,
    body: { username: config.accounts[0].username, password: '__wrong_password__' }
  });
  expectStatus('Auth', '错误密码不能登录', wrong, 401, { target: 'POST /api/login' });

  const noAuth = await request('GET', '/api/prompts?page=1&limit=1', { auth: false });
  expectStatus('Security', '无 token 访问 prompts 被拒绝', noAuth, 401, { target: 'GET /api/prompts?page=1&limit=1' });

  const oldToken = authToken;
  authToken = '__invalid_token__';
  const invalidToken = await request('GET', '/api/prompts?page=1&limit=1');
  expectStatus('Security', '无效 token 访问 prompts 被拒绝', invalidToken, 401, { target: 'GET /api/prompts?page=1&limit=1' });
  authToken = oldToken;
}

async function runPromptReadTests() {
  const listAll = await request('GET', '/api/prompts');
  addResult('API-Read', 'GET /api/prompts 兼容全量数组', listAll.res.status === 200 && Array.isArray(listAll.json), {
    target: 'GET /api/prompts',
    expected: '200 + array',
    actual: `${listAll.res.status}; count=${Array.isArray(listAll.json) ? listAll.json.length : 'n/a'}`
  });

  const page1 = await request('GET', '/api/prompts?page=1&limit=5&sort=index_desc');
  const page1Data = page1.json || {};
  addResult('API-Read', '分页第一页返回结构正确', page1.res.status === 200 && Array.isArray(page1Data.data) && Number(page1Data.page) === 1, {
    target: 'GET /api/prompts?page=1&limit=5&sort=index_desc',
    expected: '200 + data/page/total/totalPages',
    actual: `${page1.res.status}; count=${Array.isArray(page1Data.data) ? page1Data.data.length : 'n/a'}; page=${page1Data.page}; total=${page1Data.total}; totalPages=${page1Data.totalPages}`,
    data: { total: page1Data.total, page: page1Data.page, totalPages: page1Data.totalPages }
  });

  const page2 = await request('GET', '/api/prompts?page=2&limit=5');
  addResult('API-Read', '分页第二页不会报错', page2.res.status === 200 && Array.isArray((page2.json || {}).data), {
    target: 'GET /api/prompts?page=2&limit=5',
    expected: '200 + data array',
    actual: `${page2.res.status}; count=${Array.isArray((page2.json || {}).data) ? page2.json.data.length : 'n/a'}`
  });

  const limit1 = await request('GET', '/api/prompts?page=1&limit=1');
  addResult('API-Read', 'limit=1 只返回最多一条', limit1.res.status === 200 && Array.isArray((limit1.json || {}).data) && limit1.json.data.length <= 1, {
    target: 'GET /api/prompts?page=1&limit=1',
    expected: 'data.length <= 1',
    actual: `${limit1.res.status}; count=${Array.isArray((limit1.json || {}).data) ? limit1.json.data.length : 'n/a'}`
  });

  const fieldsList = await request('GET', '/api/prompts?page=1&limit=3&fields=list');
  const firstLite = fieldsList.json && Array.isArray(fieldsList.json.data) ? fieldsList.json.data[0] : null;
  addResult('API-Read', 'fields=list 返回轻量卡片字段', fieldsList.res.status === 200 && firstLite && !Object.prototype.hasOwnProperty.call(firstLite, 'prompt_en'), {
    target: 'GET /api/prompts?page=1&limit=3&fields=list',
    expected: '200 + list fields, no prompt_en',
    actual: `${fieldsList.res.status}; keys=${firstLite ? Object.keys(firstLite).join(',') : 'none'}`,
    data: firstLite
  });

  const { item } = await getFirstPrompt();
  if (!item) {
    addSkip('API-Read', '搜索、标签和详情测试', { message: '当前列表没有可用于抽样的卡片。' });
    return;
  }

  const detail = await request('GET', `/api/prompt/${encodeURIComponent(item.index)}`);
  addResult('API-Read', '详情接口返回完整卡片', detail.res.status === 200 && (detail.json || {}).index === item.index, {
    target: `GET /api/prompt/${item.index}`,
    expected: '200 + same index',
    actual: `${detail.res.status}; index=${detail.json && detail.json.index}; title=${detail.json && detail.json.title}`,
    data: { index: detail.json && detail.json.index, title: detail.json && detail.json.title, tags: detail.json && detail.json.tags }
  });

  const keyword = encodeURIComponent(String(item.title || item.prompt || '').slice(0, 4));
  if (keyword) {
    const search = await request('GET', `/api/prompts?page=1&limit=10&search=${keyword}`);
    addResult('API-Read', '搜索关键字接口可用', search.res.status === 200 && Array.isArray((search.json || {}).data), {
      target: `GET /api/prompts?search=${decodeURIComponent(keyword)}`,
      expected: '200 + data array',
      actual: `${search.res.status}; count=${Array.isArray((search.json || {}).data) ? search.json.data.length : 'n/a'}`
    });
  }

  const allRows = Array.isArray(listAll.json) ? listAll.json : [];
  const taggedSample = allRows.find((row) => Array.isArray(row.tags) && row.tags.length > 0);
  if (taggedSample) {
    const tag = taggedSample.tags[0];
    const tagOut = await request('GET', `/api/prompts?page=1&limit=10&tag=${encodeURIComponent(tag)}`);
    const tagRows = tagOut.json && Array.isArray(tagOut.json.data) ? tagOut.json.data : [];
    addResult('API-Read', '普通标签筛选接口可用', tagOut.res.status === 200 && Array.isArray(tagRows) && (tagRows.length === 0 || tagRows.every((row) => itemContainsTag(row, tag))), {
      target: `GET /api/prompts?tag=${tag}`,
      expected: '200 + every returned row contains tag',
      actual: `${tagOut.res.status}; count=${tagRows.length}`
    });
  } else {
    addSkip('API-Read', '普通标签筛选接口可用', {
      message: '当前 prompts 数据里没有带普通 tags 的抽样卡片，仅执行时间标签筛选测试。'
    });
  }

  const timeTags = ['今日上新', '30日更新'];
  for (const timeTag of timeTags) {
    const out = await request('GET', `/api/prompts?page=1&limit=5&tag=${encodeURIComponent(timeTag)}`);
    addResult('API-Read', `${timeTag} 时间标签筛选不报错`, out.res.status === 200 && Array.isArray((out.json || {}).data), {
      target: `GET /api/prompts?tag=${timeTag}`,
      expected: '200 + data array',
      actual: `${out.res.status}; count=${Array.isArray((out.json || {}).data) ? out.json.data.length : 'n/a'}`
    });
  }

  const unknownTag = `__${RUN_ID}_missing_tag__`;
  const unknown = await request('GET', `/api/prompts?page=1&limit=5&tag=${encodeURIComponent(unknownTag)}`);
  addResult('API-Read', '不存在标签返回空列表而不是报错', unknown.res.status === 200 && Array.isArray((unknown.json || {}).data) && unknown.json.data.length === 0, {
    target: `GET /api/prompts?tag=${unknownTag}`,
    expected: '200 + empty data',
    actual: `${unknown.res.status}; count=${Array.isArray((unknown.json || {}).data) ? unknown.json.data.length : 'n/a'}`
  });

  const badDetail = await request('GET', '/api/prompt/__not_exists__');
  expectStatus('API-Negative', '不存在详情返回 404', badDetail, 404, { target: 'GET /api/prompt/__not_exists__' });
}

async function runSettingsTests() {
  const keys = ['global_tag_overlay', 'zrh_custom_tags', 'zrh_fav_tags', 'zrh_footer_config', 'nw_cfg3', 'ai_config'];
  for (const key of keys) {
    const out = await request('GET', `/api/settings/${key}`);
    addResult('API-Settings', `读取设置 ${key}`, out.res.status === 200, {
      target: `GET /api/settings/${key}`,
      expected: '200 JSON',
      actual: statusLine(out)
    });
  }

  const missing = await request('GET', `/api/settings/__${RUN_ID}_missing__`);
  addResult('API-Settings', '不存在的设置 key 返回 200/null', missing.res.status === 200, {
    target: `GET /api/settings/__${RUN_ID}_missing__`,
    expected: '200 + null or object',
    actual: statusLine(missing)
  });

  if (currentAccount.role !== 'admin') {
    if (canEditIndexContent() || hasAnyPermission(['create_tag'])) {
      await withSettingRoundtrip('zrh_custom_tags', (oldValue) => {
        const arr = Array.isArray(unwrapSettingValue(oldValue)) ? unwrapSettingValue(oldValue).slice() : [];
        arr.push(`__${RUN_ID}_custom_by_${currentAccount.username}__`);
        return { value: arr };
      }, (value) => Array.isArray(unwrapSettingValue(value)) && unwrapSettingValue(value).includes(`__${RUN_ID}_custom_by_${currentAccount.username}__`));
    } else {
      const write = await request('POST', '/api/settings/zrh_custom_tags', { body: { value: [`__${RUN_ID}_user_forbidden__`] } });
      addResult('Security', '无标签权限账号不能写全局自定义标签设置', write.res.status === 403, {
        target: 'POST /api/settings/zrh_custom_tags',
        expected: '403',
        actual: statusLine(write)
      });
    }
    return;
  }

  await withSettingRoundtrip('zrh_fav_tags', (oldValue) => {
    const arr = Array.isArray(unwrapSettingValue(oldValue)) ? unwrapSettingValue(oldValue).slice() : [];
    arr.push(`__${RUN_ID}_fav__`);
    return { value: arr };
  }, (value) => Array.isArray(unwrapSettingValue(value)) && unwrapSettingValue(value).includes(`__${RUN_ID}_fav__`));

  await withSettingRoundtrip('zrh_custom_tags', (oldValue) => {
    const arr = Array.isArray(unwrapSettingValue(oldValue)) ? unwrapSettingValue(oldValue).slice() : [];
    arr.push(`__${RUN_ID}_custom__`);
    return { value: arr };
  }, (value) => Array.isArray(unwrapSettingValue(value)) && unwrapSettingValue(value).includes(`__${RUN_ID}_custom__`));

  await withSettingRoundtrip('zrh_footer_config', (oldValue) => {
    const next = oldValue && typeof oldValue === 'object' && !Array.isArray(oldValue) ? Object.assign({}, oldValue) : {};
    next.__indexApiTest = RUN_ID;
    return next;
  }, (value) => value && value.__indexApiTest === RUN_ID);
}

async function withSettingRoundtrip(key, mutate, verify) {
  const before = await request('GET', `/api/settings/${key}`);
  const oldValue = before.json;
  if (before.res.status !== 200) {
    addResult('API-Settings', `${key} 设置备份`, false, {
      target: `GET /api/settings/${key}`,
      expected: '200 before write',
      actual: statusLine(before)
    });
    return;
  }

  const nextValue = mutate(oldValue);
  const write = await request('POST', `/api/settings/${key}`, { body: nextValue });
  const read = await request('GET', `/api/settings/${key}`);
  const ok = write.res.status === 200 && read.res.status === 200 && verify(read.json);
  addResult('API-Settings', `${key} 设置写入-读取-校验`, ok, {
    target: `POST/GET /api/settings/${key}`,
    expected: 'write 200 and read back changed value',
    actual: `write=${write.res.status}; read=${read.res.status}`,
    data: { before: oldValue, after: read.json }
  });

  const restore = await request('POST', `/api/settings/${key}`, { body: oldValue });
  addResult('Cleanup', `${key} 设置恢复`, restore.res.status === 200, {
    target: `POST /api/settings/${key}`,
    expected: '200 restore original value',
    actual: statusLine(restore)
  });
}

async function runPromptWriteLifecycleTests() {
  const prompt = makePrompt();
  let recycled = false;

  try {
    const create = await request('POST', '/api/prompt', { body: prompt });
    addResult('API-Write', '管理员创建单条卡片', create.res.status === 200, {
      target: 'POST /api/prompt',
      expected: '200',
      actual: statusLine(create),
      data: { index: prompt.index, title: prompt.title }
    });

    const detail = await request('GET', `/api/prompt/${prompt.index}`);
    addResult('API-Write', '创建后详情可读取', detail.res.status === 200 && (detail.json || {}).title === prompt.title, {
      target: `GET /api/prompt/${prompt.index}`,
      expected: '200 + created title',
      actual: `${detail.res.status}; title=${detail.json && detail.json.title}`
    });

    const updated = Object.assign({}, prompt, { title: `${prompt.title}_updated`, prompt: `${prompt.prompt}_updated` });
    const update = await request('POST', '/api/prompt', { body: updated });
    const updatedDetail = await request('GET', `/api/prompt/${prompt.index}`);
    addResult('API-Write', '管理员更新单条卡片', update.res.status === 200 && updatedDetail.res.status === 200 && (updatedDetail.json || {}).title === updated.title, {
      target: 'POST /api/prompt',
      expected: '200 and detail changed',
      actual: `write=${update.res.status}; detail=${updatedDetail.res.status}; title=${updatedDetail.json && updatedDetail.json.title}`
    });

    const search = await request('GET', `/api/prompts?page=1&limit=10&search=${encodeURIComponent(updated.title)}`);
    const found = search.json && Array.isArray(search.json.data) && search.json.data.some((row) => row.index === prompt.index);
    addResult('API-Write', '新建卡片可被搜索到', search.res.status === 200 && found, {
      target: `GET /api/prompts?search=${updated.title}`,
      expected: '200 + contains synthetic prompt',
      actual: `${search.res.status}; found=${found}`
    });

    const recycle = await request('POST', '/api/recycle-bin/prompts', { body: updated });
    recycled = recycle.res.status === 200;
    addResult('API-Recycle', '卡片移入回收站', recycled, {
      target: 'POST /api/recycle-bin/prompts',
      expected: '200',
      actual: statusLine(recycle)
    });

    const gone = await request('GET', `/api/prompt/${prompt.index}`);
    addResult('API-Recycle', '移入回收站后详情不可读', gone.res.status === 404, {
      target: `GET /api/prompt/${prompt.index}`,
      expected: '404',
      actual: statusLine(gone)
    });

    const recycleList = await request('GET', '/api/recycle-bin/prompts');
    const inBin = Array.isArray(recycleList.json) && recycleList.json.some((row) => row.index === prompt.index || row.id === prompt.index);
    addResult('API-Recycle', '回收站列表包含已删除卡片', recycleList.res.status === 200 && inBin, {
      target: 'GET /api/recycle-bin/prompts',
      expected: '200 + contains synthetic prompt',
      actual: `${recycleList.res.status}; inBin=${inBin}`
    });

    const restore = await request('POST', `/api/recycle-bin/prompts/${prompt.index}/restore`);
    recycled = false;
    const restoredDetail = await request('GET', `/api/prompt/${prompt.index}`);
    addResult('API-Recycle', '回收站卡片可恢复', restore.res.status === 200 && restoredDetail.res.status === 200, {
      target: `POST /api/recycle-bin/prompts/${prompt.index}/restore`,
      expected: '200 and detail readable',
      actual: `restore=${restore.res.status}; detail=${restoredDetail.res.status}`
    });

    const recycleAgain = await request('POST', '/api/recycle-bin/prompts', { body: updated });
    recycled = recycleAgain.res.status === 200;
    const hardDelete = await request('DELETE', `/api/recycle-bin/prompts/${prompt.index}`);
    recycled = false;
    const finalDetail = await request('GET', `/api/prompt/${prompt.index}`);
    addResult('API-Recycle', '回收站卡片可彻底删除', recycleAgain.res.status === 200 && hardDelete.res.status === 200 && finalDetail.res.status === 404, {
      target: `DELETE /api/recycle-bin/prompts/${prompt.index}`,
      expected: '200 and final detail 404',
      actual: `recycle=${recycleAgain.res.status}; delete=${hardDelete.res.status}; detail=${finalDetail.res.status}`
    });
  } finally {
    await cleanupPrompt(prompt, recycled);
  }
}

async function cleanupPrompt(prompt, knownRecycled) {
  if (!prompt || !prompt.index) return;
  if (!knownRecycled) {
    await request('POST', '/api/recycle-bin/prompts', { body: prompt }).catch(() => null);
  }
  const hardDelete = await request('DELETE', `/api/recycle-bin/prompts/${prompt.index}`).catch(() => null);
  if (hardDelete) {
    addResult('Cleanup', `清理临时卡片 ${prompt.index}`, [200, 404].includes(hardDelete.res.status), {
      target: `DELETE /api/recycle-bin/prompts/${prompt.index}`,
      expected: '200 or already gone',
      actual: statusLine(hardDelete)
    });
  }
}

async function runPromptNegativeAndPermissionTests() {
  if (currentAccount.role === 'admin') {
    const badPrompt = await request('POST', '/api/prompt', { body: {} });
    expectStatus('API-Negative', '空卡片保存返回 400', badPrompt, 400, { target: 'POST /api/prompt' });

    const badBulkObject = await request('POST', '/api/prompts', { body: { data: [] } });
    expectStatus('API-Negative', '批量导入非数组返回 400', badBulkObject, 400, { target: 'POST /api/prompts' });

    const badBulkEmpty = await request('POST', '/api/prompts', { body: [] });
    expectStatus('API-Negative', '批量导入空数组返回 400', badBulkEmpty, 400, { target: 'POST /api/prompts' });
    return;
  }

  if (canEditIndexContent()) {
    const invalidPrompt = await request('POST', '/api/prompt', { body: {} });
    expectStatus('API-Negative', '具备编辑权限账号保存空卡片返回 400', invalidPrompt, 400, { target: 'POST /api/prompt' });

    const invalidBulk = await request('POST', '/api/prompts', { body: { data: [makePrompt()] } });
    expectStatus('API-Negative', '具备编辑权限账号批量导入非数组返回 400', invalidBulk, 400, { target: 'POST /api/prompts' });
    addSkip('Security', '具备编辑权限账号的批量覆盖成功路径', {
      target: 'POST /api/prompts',
      expected: '不执行',
      actual: 'Skipped by safety guard',
      message: '该接口成功路径会覆盖整张 prompts 表，自动化脚本默认只测非法入参和权限边界。'
    });
    return;
  }

  const forbiddenPrompt = await request('POST', '/api/prompt', { body: makePrompt() });
  addResult('Security', '无编辑权限账号不能创建/更新卡片', forbiddenPrompt.res.status === 403, {
    target: 'POST /api/prompt',
    expected: '403',
    actual: statusLine(forbiddenPrompt)
  });

  const forbiddenBulk = await request('POST', '/api/prompts', { body: { data: [makePrompt()] } });
  addResult('Security', '无编辑权限账号不能批量覆盖卡片库', forbiddenBulk.res.status === 403, {
    target: 'POST /api/prompts',
    expected: '403 before payload validation',
    actual: statusLine(forbiddenBulk)
  });
}

async function runCustomTagTests() {
  if (currentAccount.role !== 'admin') return;

  const oldTag = `__${RUN_ID}_old_tag__`;
  const newTag = `__${RUN_ID}_new_tag__`;
  const prompt = makePrompt({ customTags: [oldTag] });
  let created = false;
  try {
    const create = await request('POST', '/api/prompt', { body: prompt });
    created = create.res.status === 200;
    addResult('API-Tags', '创建带临时自定义标签的卡片', created, {
      target: 'POST /api/prompt',
      expected: '200',
      actual: statusLine(create)
    });

    const rename = await request('POST', '/api/prompts/rename-custom-tag', { body: { oldTag, newTag } });
    const afterRename = await request('GET', `/api/prompt/${prompt.index}`);
    const renamed = Array.isArray((afterRename.json || {}).customTags) && afterRename.json.customTags.includes(newTag);
    addResult('API-Tags', '重命名自定义标签同步到卡片', rename.res.status === 200 && renamed, {
      target: 'POST /api/prompts/rename-custom-tag',
      expected: '200 + prompt customTags contains new tag',
      actual: `rename=${rename.res.status}; renamed=${renamed}`
    });

    const del = await request('POST', '/api/prompts/delete-custom-tag', { body: { tag: newTag } });
    const afterDelete = await request('GET', `/api/prompt/${prompt.index}`);
    const deleted = !Array.isArray((afterDelete.json || {}).customTags) || !afterDelete.json.customTags.includes(newTag);
    addResult('API-Tags', '删除自定义标签同步到卡片', del.res.status === 200 && deleted, {
      target: 'POST /api/prompts/delete-custom-tag',
      expected: '200 + prompt customTags no longer contains tag',
      actual: `delete=${del.res.status}; deleted=${deleted}`
    });

    const badRename = await request('POST', '/api/prompts/rename-custom-tag', { body: { oldTag } });
    expectStatus('API-Negative', '重命名标签缺少 newTag 返回 400', badRename, 400, { target: 'POST /api/prompts/rename-custom-tag' });

    const badDelete = await request('POST', '/api/prompts/delete-custom-tag', { body: {} });
    expectStatus('API-Negative', '删除标签缺少 tag 返回 400', badDelete, 400, { target: 'POST /api/prompts/delete-custom-tag' });
  } finally {
    if (created) await cleanupPrompt(prompt, false);
  }
}

async function runUploadTests() {
  const badUpload = await request('POST', '/api/upload-images', { body: { files: [] } });
  expectStatus('API-Negative', '上传空文件数组返回 400', badUpload, 400, { target: 'POST /api/upload-images' });

  const badDeleteMissing = await request('POST', '/api/delete-image', { body: {} });
  expectStatus('API-Negative', '删除图片缺少 url 返回 400', badDeleteMissing, 400, { target: 'POST /api/delete-image' });

  const badDeletePath = await request('POST', '/api/delete-image', { body: { url: '../server.js' } });
  addResult('Security', '删除图片拒绝越权路径', [400, 403].includes(badDeletePath.res.status), {
    target: 'POST /api/delete-image',
    expected: '400 or 403',
    actual: statusLine(badDeletePath)
  });

  if (currentAccount.role !== 'admin') return;

  const upload = await request('POST', '/api/upload-images', {
    body: {
      title: RUN_ID,
      folder: 'index',
      files: [{ name: `${RUN_ID}.png`, dataUrl: tinyPngDataUrl() }]
    }
  });
  const paths = upload.json && (upload.json.paths || upload.json.urls || upload.json.files);
  const firstPath = Array.isArray(paths) ? paths[0] : null;
  addResult('API-Upload', '管理员上传图片到 index 目录', upload.res.status === 200 && !!firstPath, {
    target: 'POST /api/upload-images',
    expected: '200 + saved image path',
    actual: `${upload.res.status}; firstPath=${firstPath || ''}`,
    data: upload.json
  });

  if (firstPath) {
    const del = await request('POST', '/api/delete-image', { body: { url: firstPath } });
    addResult('Cleanup', '删除上传测试图片', del.res.status === 200, {
      target: 'POST /api/delete-image',
      expected: '200',
      actual: statusLine(del)
    });
  }
}

async function runActivityTests() {
  const bad = await request('POST', '/api/activities', { body: { page: 'IndexView' } });
  expectStatus('API-Negative', '活动日志缺少字段返回 400', bad, 400, { target: 'POST /api/activities' });

  const body = {
    username: currentAccount.username,
    page: 'IndexView',
    action: 'api-test',
    target: RUN_ID,
    detail: { role: currentAccount.role }
  };
  const post = await request('POST', '/api/activities', { body });
  addResult('API-Activities', '写入 IndexView 活动日志', post.res.status === 200, {
    target: 'POST /api/activities',
    expected: '200',
    actual: statusLine(post),
    data: post.json
  });

  const list = await request('GET', '/api/activities?limit=5');
  addResult('API-Activities', '读取最近活动日志', list.res.status === 200 && Array.isArray(list.json), {
    target: 'GET /api/activities?limit=5',
    expected: '200 + array',
    actual: `${list.res.status}; count=${Array.isArray(list.json) ? list.json.length : 'n/a'}`
  });
}

function runStaticChecks() {
  const htmlPath = path.join(ROOT, 'frontend', 'IndexView.html');
  const html = fs.readFileSync(htmlPath, 'utf8');
  const scripts = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  let scriptError = '';
  for (let i = 0; i < scripts.length; i += 1) {
    try {
      new Function(scripts[i]);
    } catch (err) {
      scriptError = `inline script ${i + 1}: ${err.message}`;
      break;
    }
  }
  addResult('Static', 'IndexView.html 内联脚本语法检查', !scriptError, {
    target: 'frontend/IndexView.html',
    expected: '所有内联 script 可编译',
    actual: scriptError || `${scripts.length} scripts OK`
  });

  const relatedScripts = [
    'frontend/content-page-services.js',
    'frontend/content-recycle-modal-shared.js',
    'frontend/nav-auth.js',
    'frontend/utils.js'
  ];
  for (const file of relatedScripts) {
    try {
      new Function(fs.readFileSync(path.join(ROOT, file), 'utf8'));
      addResult('Static', `${file} 语法检查`, true, {
        target: file,
        expected: 'Syntax OK',
        actual: 'Syntax OK'
      });
    } catch (err) {
      addResult('Static', `${file} 语法检查`, false, {
        target: file,
        expected: 'Syntax OK',
        actual: String(err.message).slice(0, 500)
      });
    }
  }

  try {
    execFileSync('npm.cmd', ['run', 'check:encoding'], { cwd: ROOT, stdio: 'pipe' });
    addResult('Static', 'UTF-8 中文文本检查', true, {
      target: 'npm.cmd run check:encoding',
      expected: 'Passed',
      actual: 'Passed'
    });
  } catch (err) {
    const msg = String((err.stdout && err.stdout.toString()) || err.message).slice(0, 500);
    if (/spawnSync .* (EPERM|EINVAL)/i.test(msg)) {
      addSkip('Static', 'UTF-8 中文文本检查', {
        target: 'npm.cmd run check:encoding',
        expected: 'Passed',
        actual: msg,
        message: '当前 Node 子进程无法启动 npm.cmd，可在 cmd 中单独运行 npm.cmd run check:encoding 复核。'
      });
      return;
    }
    addResult('Static', 'UTF-8 中文文本检查', false, {
      target: 'npm.cmd run check:encoding',
      expected: 'Passed',
      actual: msg
    });
  }
}

async function tryLoadPlaywright() {
  try {
    return require('playwright');
  } catch (_) {
    return null;
  }
}

async function runUiTests(account) {
  currentAccount = account;
  const playwright = await tryLoadPlaywright();
  if (!playwright || !playwright.chromium) {
    addSkip('UI', '浏览器 UI 自动化', {
      expected: 'playwright package available',
      actual: 'playwright package is not available',
      message: '需要 UI 测试时执行 npm.cmd install，然后 npx playwright install chromium。'
    });
    return;
  }

  let browser;
  try {
    browser = await playwright.chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.setDefaultTimeout(config.timeoutMs);
    const consoleEntries = [];
    page.on('console', (msg) => {
      if (['warning', 'error'].includes(msg.type())) {
        consoleEntries.push({ type: msg.type(), text: msg.text() });
      }
    });

    await page.goto(config.baseUrl + '/login.html', { waitUntil: 'domcontentloaded' });
    await page.fill('#loginUsername', account.username);
    await page.fill('#loginPassword', account.password);
    await Promise.all([
      page.waitForURL(/index\.html|IndexView\.html/, { timeout: config.timeoutMs }).catch(() => null),
      page.click('#loginForm button[type="submit"]')
    ]);
    await page.goto(config.baseUrl + config.pagePath, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);

    const initial = await page.evaluate(() => ({
      cardCount: document.querySelectorAll('.cd').length,
      columns: document.querySelectorAll('.wf-col').length,
      searchExists: !!document.querySelector('#si'),
      filterBar: document.getElementById('filterBar') ? document.getElementById('filterBar').innerText.slice(0, 200) : '',
      pagination: document.getElementById('pg') ? document.getElementById('pg').innerText : ''
    }));
    addResult('UI', 'IndexView 首屏渲染卡片瀑布流', initial.cardCount > 0 && initial.columns > 0 && initial.searchExists, {
      target: config.pagePath,
      expected: 'cards, columns, search input visible',
      actual: `cards=${initial.cardCount}; columns=${initial.columns}; search=${initial.searchExists}`,
      data: initial
    });

    await page.fill('#si', 'KFC');
    await page.waitForTimeout(1200);
    const searchState = await page.evaluate(() => ({
      cardCount: document.querySelectorAll('.cd').length,
      firstCard: document.querySelector('.cd') ? document.querySelector('.cd').innerText.slice(0, 160) : ''
    }));
    addResult('UI', '搜索框输入 KFC 后页面可更新', searchState.cardCount >= 0, {
      target: '#si',
      expected: 'search action completes without crash',
      actual: `cards=${searchState.cardCount}; first=${searchState.firstCard.replace(/\n/g, ' | ')}`
    });

    const desktop = await measureResponsive(page, 1440, 900);
    addResult('UI', '桌面端 1440x900 无横向溢出', !desktop.horizontalOverflow && desktop.cardCount > 0, {
      target: '1440x900',
      expected: 'no horizontal overflow',
      actual: `overflow=${desktop.horizontalOverflow}; scrollWidth=${desktop.bodyScrollWidth}; cards=${desktop.cardCount}`,
      data: desktop
    });

    const mobile = await measureResponsive(page, 390, 844);
    addResult('UI', '移动端 390x844 无横向溢出', !mobile.horizontalOverflow, {
      target: '390x844',
      expected: 'no horizontal overflow',
      actual: `overflow=${mobile.horizontalOverflow}; scrollWidth=${mobile.bodyScrollWidth}; innerWidth=${mobile.innerWidth}`,
      data: mobile
    });

    const hardErrors = consoleEntries.filter((entry) => entry.type === 'error');
    addResult('UI', '浏览器 console 无硬错误', hardErrors.length === 0, {
      target: 'console',
      expected: '0 console errors',
      actual: `${hardErrors.length} errors; ${consoleEntries.length} warnings/errors`,
      data: consoleEntries.slice(0, 20)
    });
  } catch (err) {
    if (/Executable doesn't exist|playwright install|browserType\.launch/i.test(err.message)) {
      addSkip('UI', '浏览器 UI 自动化', {
        expected: 'Playwright Chromium installed',
        actual: err.message,
        message: '执行 npx playwright install chromium 后可启用 UI 检查。'
      });
      return;
    }
    addResult('UI', '浏览器 UI 自动化流程', false, {
      expected: 'Playwright flow completes',
      actual: err.message
    });
  } finally {
    if (browser) await browser.close();
  }
}

async function measureResponsive(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  return await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    bodyScrollWidth: document.body.scrollWidth,
    horizontalOverflow: document.body.scrollWidth > window.innerWidth + 2,
    cardCount: document.querySelectorAll('.cd').length,
    columns: document.querySelectorAll('.wf-col').length,
    overflowCandidates: Array.from(document.querySelectorAll('body *')).map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        id: el.id || '',
        className: String(el.className || '').slice(0, 80),
        x: Math.round(rect.x),
        width: Math.round(rect.width),
        right: Math.round(rect.right),
        text: (el.innerText || el.textContent || '').trim().slice(0, 80)
      };
    }).filter((item) => item.width > 0 && (item.right > window.innerWidth + 2 || item.x < -2)).slice(0, 12)
  }));
}

async function runApiSuite(account) {
  if (!(await login(account))) return;
  if (account.role === 'user') await runAuthNegativeTests();
  await runPromptReadTests();
  await runSettingsTests();
  await runPromptNegativeAndPermissionTests();
  await runCustomTagTests();
  await runUploadTests();
  await runActivityTests();
  if (account.role === 'admin') await runPromptWriteLifecycleTests();
}

function generateHtmlReport(summary, jsonFileName) {
  const rows = results.map((item, idx) => {
    const cls = item.status.toLowerCase();
    const dataHtml = item.data ? `<details><summary>查看数据</summary><pre>${encodeHtml(JSON.stringify(item.data, null, 2))}</pre></details>` : '';
    return `<tr class="${cls}">
      <td>${idx + 1}</td>
      <td>${encodeHtml(item.suite)}</td>
      <td>${encodeHtml(item.account)}</td>
      <td>${encodeHtml(item.role)}</td>
      <td><span class="badge ${cls}">${encodeHtml(item.status)}</span></td>
      <td>${encodeHtml(item.name)}</td>
      <td>${encodeHtml(item.target)}</td>
      <td>${encodeHtml(item.expected)}</td>
      <td>${encodeHtml(item.actual)}</td>
      <td>${encodeHtml(item.message)}${dataHtml}</td>
    </tr>`;
  }).join('\n');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>IndexView 接口与页面测试结果</title>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",Arial,sans-serif;margin:0;background:#f6f7fb;color:#1f2937}
header{padding:24px 28px;background:#111827;color:#fff}
h1{margin:0 0 8px;font-size:24px}
.meta{color:#cbd5e1;font-size:13px;line-height:1.7}
.wrap{padding:22px 28px}
.cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:18px}
.card{background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:14px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.card strong{display:block;font-size:22px;margin-top:4px}
.pass strong{color:#059669}.fail strong{color:#dc2626}.skip strong{color:#6b7280}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden}
th,td{padding:10px 9px;border-bottom:1px solid #eef2f7;text-align:left;vertical-align:top;font-size:13px}
th{background:#f9fafb;color:#475569;font-weight:700;position:sticky;top:0}
tr.fail{background:#fff7f7}tr.skip{background:#fafafa}
.badge{display:inline-flex;min-width:52px;justify-content:center;border-radius:999px;padding:3px 8px;font-size:12px;font-weight:700}
.badge.pass{background:#dcfce7;color:#047857}.badge.fail{background:#fee2e2;color:#b91c1c}.badge.skip{background:#e5e7eb;color:#4b5563}
pre{white-space:pre-wrap;word-break:break-word;background:#111827;color:#e5e7eb;padding:10px;border-radius:6px;max-height:360px;overflow:auto}
a{color:#93c5fd}
@media(max-width:900px){.cards{grid-template-columns:repeat(2,minmax(0,1fr))}.wrap{padding:16px}table{display:block;overflow:auto}}
</style>
</head>
<body>
<header>
  <h1>IndexView.html 接口与页面测试结果</h1>
  <div class="meta">
    运行时间：${encodeHtml(summary.runAt)}<br>
    测试目标：${encodeHtml(config.baseUrl + config.pagePath)}<br>
    测试账号：${encodeHtml(config.accounts.map((account) => `${account.label}:${account.username}`).join(' / '))}<br>
    覆盖范围：鉴权、列表分页、搜索、标签筛选、详情、设置、上传删除、回收站、活动日志、权限与异常入参、基础 UI 渲染<br>
    JSON 原始结果：<a href="./${encodeHtml(jsonFileName)}">${encodeHtml(jsonFileName)}</a>
  </div>
</header>
<main class="wrap">
  <section class="cards">
    <div class="card"><span>总用例</span><strong>${summary.total}</strong></div>
    <div class="card pass"><span>通过</span><strong>${summary.pass}</strong></div>
    <div class="card fail"><span>失败</span><strong>${summary.fail}</strong></div>
    <div class="card skip"><span>跳过</span><strong>${summary.skip}</strong></div>
  </section>
  <table>
    <thead><tr><th>#</th><th>分类</th><th>账号</th><th>角色</th><th>结果</th><th>测试项</th><th>目标</th><th>期望</th><th>实际</th><th>备注/数据</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</main>
</body>
</html>`;
}

function allureStatus(item) {
  if (item.status === 'PASS') return 'passed';
  if (item.status === 'SKIP') return 'skipped';
  return 'failed';
}

function allureSeverity(item) {
  if (item.suite === 'Security') return 'critical';
  if (item.status === 'FAIL') return 'blocker';
  if (/Write|Recycle|Upload|Settings|Tags/.test(item.suite)) return 'normal';
  return 'minor';
}

function writeAllureAttachment(fileName, content, type = 'text/plain') {
  const source = `${fileName}`;
  fs.writeFileSync(path.join(ALLURE_RESULTS_DIR, source), content, 'utf8');
  return { name: fileName.replace(/\.[^.]+$/, ''), source, type };
}

function writeAllureResults(summary) {
  cleanDir(ALLURE_RESULTS_DIR);

  const categories = [
    {
      name: 'Security and permission failures',
      matchedStatuses: ['failed'],
      messageRegex: '.*(权限|token|403|401|Security|覆盖).*'
    },
    {
      name: 'API contract failures',
      matchedStatuses: ['failed'],
      messageRegex: '.*(GET|POST|DELETE|400|404|500|接口|返回).*'
    },
    {
      name: 'UI automation failures',
      matchedStatuses: ['failed', 'skipped'],
      messageRegex: '.*(Playwright|browser|UI|Chromium).*'
    }
  ];
  fs.writeFileSync(path.join(ALLURE_RESULTS_DIR, 'categories.json'), JSON.stringify(categories, null, 2), 'utf8');

  const envLines = [
    `Project=prompt-app`,
    `Page=IndexView.html`,
    `BaseURL=${config.baseUrl}`,
    `RunID=${summary.runId}`,
    `RunAt=${summary.runAt}`,
    `NormalUser=${config.accounts[0].username}`,
    `AdminUser=${config.accounts[1].username}`,
    `Total=${summary.total}`,
    `Pass=${summary.pass}`,
    `Fail=${summary.fail}`,
    `Skip=${summary.skip}`
  ];
  fs.writeFileSync(path.join(ALLURE_RESULTS_DIR, 'environment.properties'), envLines.join('\n'), 'utf8');

  fs.writeFileSync(path.join(ALLURE_RESULTS_DIR, 'executor.json'), JSON.stringify({
    name: 'IndexView local test runner',
    type: 'local',
    buildName: summary.runId,
    reportName: 'IndexView System Test'
  }, null, 2), 'utf8');

  for (const item of results) {
    const safeUuid = item.uuid || crypto.randomUUID();
    const attachments = [];
    const detail = {
      suite: item.suite,
      account: item.account,
      role: item.role,
      target: item.target,
      expected: item.expected,
      actual: item.actual,
      message: item.message,
      data: item.data
    };
    attachments.push(writeAllureAttachment(`${safeUuid}-details.json`, JSON.stringify(detail, null, 2), 'application/json'));

    const result = {
      uuid: safeUuid,
      historyId: crypto.createHash('md5').update(`${item.suite}|${item.role}|${item.account}|${item.name}|${item.target}`).digest('hex'),
      testCaseId: crypto.createHash('md5').update(`${item.suite}|${item.name}|${item.target}`).digest('hex'),
      name: item.name,
      fullName: `IndexView.${item.suite}.${item.role || 'system'}.${item.name}`,
      status: allureStatus(item),
      stage: 'finished',
      statusDetails: {
        message: item.message || item.actual || '',
        trace: [
          `Target: ${item.target}`,
          `Expected: ${item.expected}`,
          `Actual: ${item.actual}`
        ].join('\n')
      },
      labels: [
        { name: 'parentSuite', value: 'IndexView System Test' },
        { name: 'suite', value: item.suite || 'General' },
        { name: 'subSuite', value: item.account ? `${item.account} (${item.role || 'unknown'})` : 'System' },
        { name: 'severity', value: allureSeverity(item) },
        { name: 'framework', value: 'custom-node-runner' },
        { name: 'language', value: 'javascript' },
        { name: 'host', value: 'local' },
        { name: 'tag', value: item.role || 'system' }
      ],
      parameters: [
        { name: 'account', value: item.account || 'system' },
        { name: 'role', value: item.role || 'system' },
        { name: 'target', value: item.target || '' }
      ],
      attachments,
      start: item.start || Date.now(),
      stop: item.stop || item.start || Date.now()
    };
    fs.writeFileSync(path.join(ALLURE_RESULTS_DIR, `${safeUuid}-result.json`), JSON.stringify(result, null, 2), 'utf8');
  }

  return ALLURE_RESULTS_DIR;
}

async function main() {
  ensureDir(RESULTS_DIR);
  const runAt = new Date().toISOString();
  console.log(`IndexView test started: ${runAt}`);
  console.log(`Target: ${config.baseUrl}${config.pagePath}`);
  console.log(`Run ID: ${RUN_ID}`);
  console.log(`Accounts: ${config.accounts.map((account) => `${account.label}:${account.username}`).join(', ')}`);

  runStaticChecks();
  for (const account of config.accounts) {
    currentAccount = account;
    if (!account.password) {
      addSkip('Auth', `${account.label} login and account tests`, {
        account: account.label,
        role: account.role,
        target: account.username,
        expected: 'password configured',
        actual: 'missing password'
      });
      continue;
    }
    await runApiSuite(account);
    await runUiTests(account);
  }

  const summary = {
    runAt,
    runId: RUN_ID,
    baseUrl: config.baseUrl,
    pagePath: config.pagePath,
    accounts: config.accounts.map((account) => ({ label: account.label, role: account.role, username: account.username })),
    total: results.length,
    pass: results.filter((r) => r.status === 'PASS').length,
    fail: results.filter((r) => r.status === 'FAIL').length,
    skip: results.filter((r) => r.status === 'SKIP').length
  };

  const stamp = nowStamp();
  const jsonFileName = `indexview-test-result-${stamp}.json`;
  const htmlFileName = `indexview-test-result-${stamp}.html`;
  const jsonPath = path.join(RESULTS_DIR, jsonFileName);
  const htmlPath = path.join(RESULTS_DIR, htmlFileName);
  const latestJsonPath = path.join(RESULTS_DIR, 'indexview-test-result-latest.json');
  const latestHtmlPath = path.join(RESULTS_DIR, 'indexview-test-result-latest.html');

  fs.writeFileSync(jsonPath, JSON.stringify({ summary, results }, null, 2), 'utf8');
  fs.writeFileSync(latestJsonPath, JSON.stringify({ summary, results }, null, 2), 'utf8');
  const html = generateHtmlReport(summary, jsonFileName);
  fs.writeFileSync(htmlPath, html, 'utf8');
  fs.writeFileSync(latestHtmlPath, html, 'utf8');
  const allureResultsPath = writeAllureResults(summary);

  console.log('');
  console.log(`Total: ${summary.total}, PASS: ${summary.pass}, FAIL: ${summary.fail}, SKIP: ${summary.skip}`);
  console.log(`JSON: ${jsonPath}`);
  console.log(`HTML: ${htmlPath}`);
  console.log(`Latest HTML: ${latestHtmlPath}`);
  console.log(`Allure results: ${allureResultsPath}`);

  if (summary.fail > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
