# UITest —— ImgCopy 测试套件

系统化测试 ImgCopy 页面。本目录目前已落地**第一层:接口测试**(后续再补 E2E / 视觉 / 静态守卫)。

## 设计原则
- **零新增依赖**:只用 Node 内置 `node:test` + 全局 `fetch` + `child_process`,以及项目已有的 `sqlite3`。
- **完全隔离,不碰真实数据**:每个测试文件启动**独立的服务器实例**(随机端口 + 系统临时目录里的临时 sqlite,跑完即删),绝不写 `database.sqlite`。
- **真实链路**:通过真实的 `/api/register` + `/api/login` 拿登录态(Bearer token + 会话 cookie),黑盒打 HTTP 接口。

## 目录结构
```
UITest/
  helpers/
    http.js     # 极简 HTTP 客户端(redirect:manual,便于断言 302)
    server.js   # 启动/停止隔离测试服务器(随机端口 + 临时 DB)
    auth.js     # 注册+登录,产出 admin / 普通用户 的 token & cookie
  api/
    imgcopy-items.test.js      # 图片记录 增删改查/分页/scope/越权隔离
    imgcopy-history.test.js    # 生成记录 upsert/批量/跨用户守卫/删除清空
    auth-and-page-gate.test.js # 登录注册 + 页面 302/403/200 门禁 + 静态资源
```

## 运行
```bash
# 全部接口测试
npm run test:api

# 或直接用 node 跑(等价)
node --test "UITest/api/*.test.js"

# 单个文件
node --test UITest/api/imgcopy-items.test.js
```
> 要求 Node ≥ 18(内置 fetch);项目用的是 Node 24,已验证通过。每个文件会自启一个服务器,首次运行约 3 秒/文件。

## 覆盖范围(25 个用例,全部通过)
- **/api/imgcopy/items**:缺 token→401;分页结构;创建(返回 id/isOwner);空 urls;读回;PUT 编辑卡片;PATCH 发布公共(公共视图可见);DELETE;**越权**(user2 不能删/改 user 的记录)。
- **/api/imgcopy/history**:缺 token→401;单条/批量 upsert;同用户同 id 覆盖;**跨用户写入守卫**(user2 不能覆盖/看到 user 的同 id 记录 —— 验证 `ON CONFLICT … WHERE user_id`);删单条;清空(不影响他人)。
- **鉴权与页面门禁**:错误密码→401;正确登录返回 token+cookie;邀请码错/重复用户名→400;`GET /ImgCopy.html` 无 cookie→**302**、无权限→**403**、管理员→**200**(并校验页面含 `imgcopy.css`/`ai-workbench.js` 关键资源);静态资源不被拦截(css/js 的 200 与 MIME)。

## 注意 / 已知约束
- 测试通过 `DB_PATH` 环境变量让服务器使用临时数据库。`server.js` 已支持 `process.env.DB_PATH || 默认路径`(向后兼容,默认行为不变)。
- 普通用户(非 admin)默认权限**不含** `ImgCopy.html`,因此页面门禁的"200"用例用管理员账号(`zrh`,服务端自动赋予 admin)。
- 接口写操作里,只有 `/settings`、`/custom-tags` 等需要 admin;`/imgcopy/*` 任意登录用户即可,故大部分用例用普通用户。

## 顺带修复(测试发现的两个真实 bug)
跑这套测试时,服务器在**空数据库首启**时会崩 —— 即全新部署(没有 `database.sqlite`)第一次启动就挂。属于真实生产隐患,接口测试一跑就暴露了:

1. `SQLITE_ERROR: no such column: scope`(`server.js`):`UPDATE … SET scope …` 在列尚未 ALTER 出来时无错误回调执行 → 未捕获异常。已改为"列刚新增时不跑回填(由 `DEFAULT 'private'` 覆盖),仅旧库才回填"。
2. `SQLITE_ERROR: duplicate column name: updated_at`(`server/routes/schedule_api.js`):`schedules` 建表已含 `updated_at`,但随后的 `PRAGMA`→`ALTER` 在建表竞态下会重复添加列 → 未捕获异常。已给两条兜底 `ALTER` 加错误回调吞掉(列本就存在,回退无害)。

> 经验:这类"无错误回调的 `db.run` 迁移语句"在空库/竞态下都可能让进程崩溃。已修的两处之外,`server.js` 里 storage_items / users 的 ALTER 本就带了错误回调,安全。

---

# 第二层:E2E / UI / 视觉(Playwright)

真浏览器跑关键链路 + **视觉快照**(能自动逮住上次那种 CSS/布局崩)。

## 运行
```bash
npx playwright install   # 仅首次,若未装浏览器;本套件默认用系统 Chrome(channel:'chrome'),通常无需此步
npm run test:e2e         # = playwright test -c UITest/e2e/playwright.config.js

# 更新视觉基线(改了 UI 后):
npx playwright test -c UITest/e2e/playwright.config.js --update-snapshots
# 看可视化报告:
npx playwright show-report UITest/e2e/playwright-report
```
> 用**系统 Chrome**(免下载内置 chromium)。Playwright 的 `webServer` 会用**固定端口 + 临时数据库**自动起/停服务器,`globalSetup` 注册管理员账号、播种 AI 配置和几条图片记录。

## 结构
```
UITest/e2e/
  playwright.config.js   固定端口 + 临时库 + webServer + 系统 Chrome
  global-setup.js        等就绪 → 注册 admin/user → 播种 ai_config + 图片 → 写 .auth.json
  global-teardown.js     清理 .auth.json / 临时库
  fixtures.js            imgcopyPage:注入 cookie+localStorage 登录态 + mock 外部 AI + 落在 ImgCopy
  tests/
    imgcopy.spec.js      加载/布局/搜索 + 视觉快照 + **弹窗浮层回归**
    ai-analyze.spec.js   外部 AI 已 mock:选模型→解析→出结果+文案;分段复制/风格字数控件
    *-snapshots/         视觉基线(入库,作参考)
```

## 已覆盖(8 用例,全过)
- 落地 ImgCopy、hero/工具栏可见、**无未捕获 JS 异常**
- **回归:`#moHistory/#moPromptManage/#moEditCard` 默认 `display:none`**(直接防 mojibake 把弹窗变平铺)
- **回归:AI 弹窗 `position:fixed` 且占满视口**(防 `.mo` 浮层样式失效)
- 搜索按文案过滤画廊并可清空恢复
- 视觉快照:hero+工具栏、AI 工作台弹窗(屏蔽会变的源图)
- AI 解析(mock):选模型→开始解析→结果卡+小红书文案;"用此生图"可用;分段复制/风格(5)/字数(3)控件

## 外部 AI 怎么 mock
`fixtures.js` 用 `page.route('https://mock.ai6800.local/**')` 拦截文本补全(解析/文案/标题都走这个 base),返回固定假数据。`global-setup` 把 `ai_config.ai6800BaseUrl` 播种成这个 mock 域名、key 设为非空,这样前端不会因"未配置 key"短路、请求又全部落到 mock 上 → **确定、不烧钱、不依赖外网**。

## 还能继续加(下一步)
- 生图链路(mock `/v1/media/generate`)、推送首页 iframe(`postMessage`)、批量管理、上传(`setInputFiles`/拖拽)、生成记录弹窗
- 更多视觉快照(各弹窗、管理视图、窄屏响应式)

---

# 还没做(规划中)
- **静态守卫**:mojibake / 未闭合引号扫描 + `.mo` 计算样式断言(CI 级、最便宜,专防 CSS 崩)
- **纯函数单测**:jsdom 加载后调 `window.fn`(文案/标签/比例/瀑布流估高等数据变换)
