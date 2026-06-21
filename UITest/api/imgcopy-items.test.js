'use strict';
// 接口测试：图片记录 /api/imgcopy/items （增删改查 + 分页 + scope + 越权隔离）
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer } = require('../helpers/server');
const { makeClient } = require('../helpers/http');
const { seedUsers } = require('../helpers/auth');

let srv, api, U;

before(async () => {
  srv = await startTestServer();
  api = makeClient(srv.baseUrl);
  U = await seedUsers(srv.baseUrl); // { admin, user, user2 }
});
after(async () => { if (srv) await srv.stop(); });

async function createItems(token, urls, extra = {}) {
  const r = await api.post('/api/imgcopy/items', Object.assign({ urls }, extra), { token });
  assert.equal(r.status, 200, '创建应返回 200: ' + JSON.stringify(r.body));
  return r.body.items;
}

describe('GET /api/imgcopy/items', () => {
  test('缺少 token → 401', async () => {
    const r = await api.get('/api/imgcopy/items?view=my');
    assert.equal(r.status, 401);
    assert.equal(r.body.success, false);
  });

  test('返回标准分页结构', async () => {
    const r = await api.get('/api/imgcopy/items?view=my&page=1&limit=24', { token: U.user.token });
    assert.equal(r.status, 200);
    assert.equal(r.body.success, true);
    assert.ok(Array.isArray(r.body.items));
    assert.equal(typeof r.body.total, 'number');
    assert.equal(typeof r.body.page, 'number');
    assert.equal(typeof r.body.totalPages, 'number');
  });
});

describe('POST /api/imgcopy/items', () => {
  test('创建多张图片记录，返回 id 与 isOwner', async () => {
    const items = await createItems(U.user.token, ['img/ImgCopy/a.png', 'img/ImgCopy/b.png'], { scope: 'private' });
    assert.equal(items.length, 2);
    assert.ok(items[0].id, '应返回 id');
    assert.equal(items[0].isOwner, 1);
    assert.equal(items[0].scope, 'private');
  });

  test('空 urls 返回空 items', async () => {
    const r = await api.post('/api/imgcopy/items', { urls: [] }, { token: U.user.token });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.items, []);
  });

  test('创建的记录可在 GET 我的视图中查到', async () => {
    const [it] = await createItems(U.user.token, ['img/ImgCopy/findme.png']);
    const g = await api.get('/api/imgcopy/items?view=my&limit=200', { token: U.user.token });
    assert.ok(g.body.items.some((x) => x.id === it.id));
  });
});

describe('PUT /api/imgcopy/items/:id （编辑卡片）', () => {
  test('更新用户名/链接/文案并能读回', async () => {
    const [it] = await createItems(U.user.token, ['img/ImgCopy/edit.png']);
    const p = await api.put('/api/imgcopy/items/' + it.id, {
      card_username: '小明', card_link: 'https://example.cn', card_text: '文案A', card_text_2: '文案B', card_text_3: '',
    }, { token: U.user.token });
    assert.equal(p.status, 200);
    assert.equal(p.body.success, true);

    const g = await api.get('/api/imgcopy/items?view=my&limit=200', { token: U.user.token });
    const item = g.body.items.find((x) => x.id === it.id);
    assert.equal(item.card_username, '小明');
    assert.equal(item.card_link, 'https://example.cn');
    assert.equal(item.card_text, '文案A');
    assert.equal(item.card_text_2, '文案B');
  });
});

describe('PATCH /api/imgcopy/items/:id/scope （发布到公共）', () => {
  test('改为 public 后在公共视图对其他用户可见', async () => {
    const [it] = await createItems(U.user.token, ['img/ImgCopy/pub.png']);
    const pa = await api.patch('/api/imgcopy/items/' + it.id + '/scope', { scope: 'public' }, { token: U.user.token });
    assert.equal(pa.status, 200);
    assert.equal(pa.body.scope, 'public');

    const pub = await api.get('/api/imgcopy/items?view=public&limit=200', { token: U.user2.token });
    assert.ok(pub.body.items.some((x) => x.id === it.id), '公共视图应能看到已发布的图片');
  });
});

describe('DELETE /api/imgcopy/items/:id', () => {
  test('能删除自己的记录', async () => {
    const [it] = await createItems(U.user.token, ['img/ImgCopy/del.png']);
    const d = await api.del('/api/imgcopy/items/' + it.id, { token: U.user.token });
    assert.equal(d.status, 200);
    const g = await api.get('/api/imgcopy/items?view=my&limit=300', { token: U.user.token });
    assert.ok(!g.body.items.some((x) => x.id === it.id), '删除后不应再出现');
  });
});

describe('越权隔离', () => {
  test('user2 无法删除/篡改 user 的记录', async () => {
    const [it] = await createItems(U.user.token, ['img/ImgCopy/owned.png']);
    // user2 尝试删除与篡改
    await api.del('/api/imgcopy/items/' + it.id, { token: U.user2.token });
    await api.put('/api/imgcopy/items/' + it.id, { card_text: '黑客改的' }, { token: U.user2.token });

    const g = await api.get('/api/imgcopy/items?view=my&limit=300', { token: U.user.token });
    const item = g.body.items.find((x) => x.id === it.id);
    assert.ok(item, 'user 的记录应仍然存在（未被 user2 删除）');
    assert.notEqual(item.card_text, '黑客改的', 'user 的记录不应被 user2 篡改');
  });
});
