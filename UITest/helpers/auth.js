'use strict';
// 通过真实的 /api/register + /api/login 拿到登录态（Bearer token + 会话 cookie）。
// 说明：
//  - 邀请码取自项目 server/utils/auth.js 的 INVITE_CODE（可用环境变量 INVITE_CODE 覆盖）。
//  - 用户名为 'zrh' 时服务端会赋予 admin 角色（管理员绕过页面权限），适合"有权限/200"用例。
//  - 普通用户名（如 'tester'）拿到默认权限，其中【不含】ImgCopy.html，适合"无权限/403"用例。
//  - API 接口只校验 token→用户，不校验页面权限，所以普通用户即可测 imgcopy 接口。

const { http } = require('./http');

const INVITE_CODE = process.env.INVITE_CODE || 'zrh528965226';
const DEFAULT_PASSWORD = 'UiTest_123456';

async function registerAndLogin(baseUrl, username, password = DEFAULT_PASSWORD) {
  // 注册（如果用户已存在会返回 400，忽略即可，登录步骤会校验）
  await http('POST', `${baseUrl}/api/register`, { body: { username, password, inviteCode: INVITE_CODE } });

  const login = await http('POST', `${baseUrl}/api/login`, { body: { username, password } });
  if (login.status !== 200 || !login.body || !login.body.token) {
    throw new Error(`登录失败 (${username}): ${login.status} ${JSON.stringify(login.body)}`);
  }

  const setCookie = login.headers.get('set-cookie') || '';
  const cookie = setCookie.split(';')[0] || ''; // e.g. "zrh_session_token=xxxx"

  return {
    token: login.body.token,
    cookie,
    user: login.body.user, // { id, username, role, permissions }
  };
}

// 常用：一次性准备一个管理员 + 一个普通用户
async function seedUsers(baseUrl) {
  const admin = await registerAndLogin(baseUrl, 'zrh');           // role=admin（页面权限全通过）
  const user = await registerAndLogin(baseUrl, 'uitester');       // role=user（默认权限，无 ImgCopy.html）
  const user2 = await registerAndLogin(baseUrl, 'uitester2');     // 第二个普通用户（用于越权/跨用户测试）
  return { admin, user, user2 };
}

module.exports = { registerAndLogin, seedUsers, INVITE_CODE, DEFAULT_PASSWORD };
