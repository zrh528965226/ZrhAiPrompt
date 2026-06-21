'use strict';
// 接口测试：生成记录 /api/imgcopy/history （单条/批量 upsert + 跨用户守卫 + 删除/清空）
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer } = require('../helpers/server');
const { makeClient } = require('../helpers/http');
const { seedUsers } = require('../helpers/auth');

let srv, api, U;

before(async () => {
  srv = await startTestServer();
  api = makeClient(srv.baseUrl);
  U = await seedUsers(srv.baseUrl);
});
after(async () => { if (srv) await srv.stop(); });

const uid = (p) => `${p}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;

async function getHistory(token) {
  const g = await api.get('/api/imgcopy/history?page=1&limit=500', { token });
  assert.equal(g.status, 200);
  return g.body.records;
}

describe('GET/POST /api/imgcopy/history', () => {
  test('缺少 token → 401', async () => {
    const r = await api.get('/api/imgcopy/history');
    assert.equal(r.status, 401);
  });

  test('POST 单条 record，GET 能取回（含自定义字段）', async () => {
    const id = uid('h');
    const rec = { id, time: Date.now(), analyzeModel: 'GPT-5.4', analyzeResult: '解析结果', drawResult: '-' };
    const p = await api.post('/api/imgcopy/history', { record: rec }, { token: U.user.token });
    assert.equal(p.status, 200);
    assert.equal(p.body.count, 1);

    const recs = await getHistory(U.user.token);
    const got = recs.find((r) => r.id === id);
    assert.ok(got, '应能取回刚写入的记录');
    assert.equal(got.analyzeModel, 'GPT-5.4');
    assert.equal(got.analyzeResult, '解析结果');
  });

  test('POST 批量 records', async () => {
    const a = uid('b'); const b = uid('b');
    const p = await api.post('/api/imgcopy/history', { records: [{ id: a, time: 1 }, { id: b, time: 2 }] }, { token: U.user.token });
    assert.equal(p.body.count, 2);
    const recs = await getHistory(U.user.token);
    assert.ok(recs.some((r) => r.id === a) && recs.some((r) => r.id === b));
  });

  test('同 id 同用户再次提交 → 覆盖更新（upsert）', async () => {
    const id = uid('up');
    await api.post('/api/imgcopy/history', { record: { id, time: 1, v: 'old' } }, { token: U.user.token });
    await api.post('/api/imgcopy/history', { record: { id, time: 2, v: 'new' } }, { token: U.user.token });
    const recs = await getHistory(U.user.token);
    const got = recs.find((r) => r.id === id);
    assert.equal(got.v, 'new', '同用户同 id 应被更新');
  });
});

describe('跨用户写入守卫（ON CONFLICT WHERE user_id）', () => {
  test('user2 不能用相同 id 覆盖 user 的记录，也看不到该记录', async () => {
    const id = uid('x');
    await api.post('/api/imgcopy/history', { record: { id, time: 1, v: 'user-data' } }, { token: U.user.token });
    // user2 用相同 id 提交“恶意”数据
    await api.post('/api/imgcopy/history', { record: { id, time: 9, v: 'hacked' } }, { token: U.user2.token });

    const userRecs = await getHistory(U.user.token);
    const ru = userRecs.find((r) => r.id === id);
    assert.equal(ru.v, 'user-data', 'user 的记录不应被 user2 覆盖');

    const user2Recs = await getHistory(U.user2.token);
    assert.ok(!user2Recs.some((r) => r.id === id), 'user2 不应看到/写入该 id 记录');
  });
});

describe('DELETE /api/imgcopy/history', () => {
  test('删除单条', async () => {
    const id = uid('d');
    await api.post('/api/imgcopy/history', { record: { id, time: 1 } }, { token: U.user.token });
    const d = await api.del('/api/imgcopy/history/' + encodeURIComponent(id), { token: U.user.token });
    assert.equal(d.status, 200);
    const recs = await getHistory(U.user.token);
    assert.ok(!recs.some((r) => r.id === id));
  });

  test('清空当前用户全部记录（不影响其他用户）', async () => {
    // user2 先放一条，确保不被清空
    const keepId = uid('keep');
    await api.post('/api/imgcopy/history', { record: { id: keepId, time: 1 } }, { token: U.user2.token });

    const d = await api.del('/api/imgcopy/history', { token: U.user.token });
    assert.equal(d.status, 200);
    assert.equal((await getHistory(U.user.token)).length, 0, 'user 记录应被清空');
    assert.ok((await getHistory(U.user2.token)).some((r) => r.id === keepId), 'user2 记录不应受影响');
  });
});
