'use strict';
// E2E 全局准备：等服务器就绪 → 注册管理员/普通用户 → 播种 AI 配置 + 几条图片记录 → 落地 .auth.json
const fs = require('fs');
const path = require('path');
const { registerAndLogin } = require('../helpers/auth');
const { http } = require('../helpers/http');

module.exports = async () => {
  const baseUrl = process.env.E2E_BASE_URL;

  // 等待 webServer 就绪（轮询公开页）
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try {
      const r = await http('GET', `${baseUrl}/login.html`);
      if (r.status === 200) { ready = true; break; }
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!ready) throw new Error('E2E: 测试服务器未在预期时间内就绪');

  const admin = await registerAndLogin(baseUrl, 'zrh');        // role=admin
  const user = await registerAndLogin(baseUrl, 'uitester');    // role=user

  // 播种 AI 配置：key 非空 + 自定义 baseUrl（配合 fixtures 里 page.route 拦截 mock）
  await http('POST', `${baseUrl}/api/settings/ai_config`, {
    token: admin.token,
    body: { ai6800Key: 'e2e-key', ai6800BaseUrl: 'https://mock.ai6800.local', deepseekKey: 'e2e-key' },
  });

  // 播种几张图片记录，让画廊/搜索/弹窗有内容
  await http('POST', `${baseUrl}/api/imgcopy/items`, {
    token: admin.token,
    body: { urls: ['img/ImgCopy/e2e-cat.png', 'img/ImgCopy/e2e-dog.png', 'img/ImgCopy/e2e-bird.png'], scope: 'private' },
  });
  const list = await http('GET', `${baseUrl}/api/imgcopy/items?view=my&limit=50`, { token: admin.token });
  const items = (list.body && list.body.items) || [];
  if (items[0]) {
    await http('PUT', `${baseUrl}/api/imgcopy/items/${items[0].id}`, {
      token: admin.token,
      body: { card_username: '猫咪摄影', card_link: '', card_text: '一只可爱的小猫 KITTEN', card_text_2: '', card_text_3: '' },
    });
  }

  fs.writeFileSync(
    path.join(__dirname, '.auth.json'),
    JSON.stringify({ baseUrl, admin, user, firstItemId: items[0] ? items[0].id : null }, null, 2),
  );
};
