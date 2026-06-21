'use strict';
// 接口测试：登录/注册 + 页面访问门禁（cookie 鉴权 + 按权限放行）
// 这一组专门覆盖之前“推送到首页空白”的根因：页面级 302/403/200 行为。
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer } = require('../helpers/server');
const { makeClient } = require('../helpers/http');
const { seedUsers, INVITE_CODE, DEFAULT_PASSWORD } = require('../helpers/auth');

let srv, api, U;

before(async () => {
  srv = await startTestServer();
  api = makeClient(srv.baseUrl);
  U = await seedUsers(srv.baseUrl); // 注册 zrh(admin) / uitester / uitester2
});
after(async () => { if (srv) await srv.stop(); });

describe('POST /api/login & /api/register', () => {
  test('错误密码 → 401', async () => {
    const r = await api.post('/api/login', { username: 'uitester', password: 'wrong-pass' });
    assert.equal(r.status, 401);
  });

  test('正确登录 → 返回 token 且下发会话 cookie', async () => {
    const r = await api.post('/api/login', { username: 'uitester', password: DEFAULT_PASSWORD });
    assert.equal(r.status, 200);
    assert.ok(r.body.token, '应返回 token');
    assert.match(r.headers.get('set-cookie') || '', /zrh_session_token=/);
  });

  test('邀请码错误 → 400', async () => {
    const r = await api.post('/api/register', { username: 'whoever', password: 'x', inviteCode: 'definitely-wrong' });
    assert.equal(r.status, 400);
  });

  test('重复用户名 → 400', async () => {
    const r = await api.post('/api/register', { username: 'uitester', password: 'x', inviteCode: INVITE_CODE });
    assert.equal(r.status, 400);
  });
});

describe('页面门禁 GET /ImgCopy.html', () => {
  test('无 cookie → 302 跳转 /login.html', async () => {
    const r = await api.get('/ImgCopy.html');
    assert.equal(r.status, 302);
    assert.match(r.headers.get('location') || '', /login\.html/);
  });

  test('无 ImgCopy.html 权限的普通用户 → 403', async () => {
    const r = await api.get('/ImgCopy.html', { cookie: U.user.cookie });
    assert.equal(r.status, 403);
  });

  test('管理员 → 200，且页面含关键资源链接', async () => {
    const r = await api.get('/ImgCopy.html', { cookie: U.admin.cookie });
    assert.equal(r.status, 200);
    assert.match(r.text, /imgcopy\/imgcopy\.css/);
    assert.match(r.text, /imgcopy\/ai-workbench\.js/);
  });
});

describe('静态资源不被鉴权拦截', () => {
  test('GET /imgcopy/imgcopy.css → 200 text/css', async () => {
    const r = await api.get('/imgcopy/imgcopy.css');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type') || '', /text\/css/);
  });

  test('GET /imgcopy/ai-workbench.js → 200 javascript', async () => {
    const r = await api.get('/imgcopy/ai-workbench.js');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type') || '', /javascript/);
  });
});
