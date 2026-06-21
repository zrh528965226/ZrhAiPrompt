# Debug Session: timeline-white-screen [OPEN]

## 症状
- 首页进入时间轴模式后仍然出现白屏和持续加载。
- 用户观察到 `http://localhost:3000/favicon.ico` 返回 404。

## 预期
- 时间轴应优先显示已有内容或正常骨架，并在请求完成后稳定展示内容。
- 续载时不应出现整屏白闪。

## 当前假设
1. 时间轴主数据请求失败或超时，`favicon.ico` 404 只是无关噪音。
2. 数据已返回，但 skeleton/加载态没有正确退场。
3. 存在重复初始化或状态回滚，导致时间轴被重新置为 loading。
4. 有运行时 JS 错误中断渲染。
5. 除 `favicon.ico` 外还有其他资源/API 失败影响首屏渲染。

## 计划
- 先收集运行时网络与控制台证据。
- 仅在证据明确后再做最小修复。

## 证据
- Playwright 打开 `http://localhost:3000/timeline.html` 后，实际落在 `http://localhost:3000/login.html`。
- 浏览器可见文本为登录页内容，不是时间轴页面。
- 浏览器 `localStorage` 中 `auth_token / auth_role / auth_permissions` 均为 `null`。
- 控制台错误为 `401 Unauthorized`，并伴随 `nav-auth.js` 获取全局页面配置失败。
- `timeline.html` 顶部存在前置鉴权脚本：无 `auth_token` 时直接跳转 `login.html`。
- 当前调试服务器未收到时间轴页面日志，说明时间轴主体逻辑并未真正进入可观察阶段。

## 假设结论
1. 假设 1：成立。当前主问题是鉴权/登录态，不是 `favicon`。
2. 假设 2：暂未证实。当前运行时还没进入真正的时间轴渲染阶段。
3. 假设 3：暂未证实。当前先被前置重定向拦截。
4. 假设 4：暂未证实。未发现时间轴页主体运行时报错。
5. 假设 5：部分成立。确有 `401`，但不是 `favicon.ico` 404 导致白屏。
