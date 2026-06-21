# server.js 拆分方案

## 目标

这份文档用于给当前项目的 `server.js` 做一次中期工程化拆分规划。

当前目标不是立刻大改代码，而是先明确：

- `server.js` 现在到底承担了哪些职责
- 哪些职责应该拆出去
- 拆分顺序应该怎么排
- 如何在不影响现有页面运行的前提下，渐进式完成拆分

---

## 当前现状判断

`server.js` 现在已经不只是一个简单的启动文件，而是同时承担了以下角色：

1. 应用启动入口
2. 全局中间件注册
3. 缓存策略控制
4. 登录态与权限控制
5. 静态资源访问控制
6. SQLite 初始化与表迁移
7. 文件上传与图片处理
8. 博客、News、Prompts、白板、存储、统计、AI、日志、用户等全部业务接口
9. 本地开发启动输出

这意味着：

- 任何一个小改动都要进入同一个超大文件
- 一个业务模块的改动容易影响别的模块
- 调试和查找问题的成本越来越高

---

## 当前主要职责分组

结合现在的代码结构，`server.js` 大致可以分成下面几块：

### 1. 应用基础层

包括：

- `express` 初始化
- `cors`
- `express.json`
- 全局缓存控制
- `express.static`
- 图片目录、缩略图目录、下载目录初始化

这部分属于“应用壳层”，应该保留在主入口附近，但相关工具函数可以抽走。

---

### 2. 认证与页面访问控制

包括：

- session token 生成和 cookie 读写
- 从请求中获取用户
- `/api` 权限中间件
- 页面级访问权限判断
- 登录、登出、注册、重置密码
- 用户管理

这部分已经形成完整的“认证域”，适合优先拆分。

---

### 3. 数据库与迁移

包括：

- SQLite 初始化
- `dbAllAsync` / `dbRunAsync`
- 初始化建表
- 老数据迁移
- 白板旧数据迁移

这部分现在和业务代码混在一起，后面最适合拆成：

- 数据库连接层
- 初始化/迁移层

---

### 4. 内容类业务接口

包括：

- Prompts
- Blog
- News
- 回收站
- 批量保存
- 单项保存
- 标签/角标统计

这部分是当前项目最核心的一组业务，但现在被分散在多个大段中。

它们其实非常适合拆成“内容中心”式结构。

---

### 5. 文件与图片处理

包括：

- `/api/storage/*`
- 本地文件管理
- 图片上传
- 图片删除
- AI 生成图片保存
- 缩略图生成
- 原图与缩略图访问控制

这部分的特点是：

- 同时涉及磁盘、路径、权限、图片处理
- 风险高
- 独立性强

非常适合单独模块化。

---

### 6. 管理后台与统计

包括：

- `/api/stats`
- `/api/activities`
- `/api/ai/logs`
- 各类配置保存，如 `settings`

这些接口和 `users.html`、后台工作台直接相关，建议形成单独的“admin / dashboard”域。

---

### 7. AI 相关能力

包括：

- `/api/ai-writing`
- `/api/ai-images`
- `/api/ai-drawings`

这块已经形成明确的 AI 业务边界，适合独立拆分。

---

### 8. 特殊页面能力

包括：

- 白板
- Markdown 草稿
- ImgCopy

这些功能虽然不是主线内容页，但都已经是独立业务模块，不适合长期继续塞在主入口里。

---

## 推荐拆分后的目录结构

建议未来逐步形成下面这种结构：

```text
server/
  app.js
  bootstrap/
    init-db.js
    migrate-db.js
  core/
    cache.js
    constants.js
    db.js
    paths.js
  middleware/
    api-auth.js
    page-auth.js
    static-cache.js
    require-role.js
  utils/
    auth.js
    files.js
    images.js
    sanitize.js
  routes/
    auth.routes.js
    users.routes.js
    settings.routes.js
    prompts.routes.js
    blogs.routes.js
    news.routes.js
    recycle.routes.js
    storage.routes.js
    upload.routes.js
    whiteboard.routes.js
    dashboard.routes.js
    activities.routes.js
    ai.routes.js
    md.routes.js
    imgcopy.routes.js
  services/
    prompts.service.js
    blogs.service.js
    news.service.js
    storage.service.js
    ai.service.js
```

同时根目录保留：

- `server.js`

但它的角色改成非常薄的一层，只负责：

- 创建 app
- 注册中间件
- 挂载 routes
- 调用启动逻辑

---

## 推荐拆分原则

### 原则 1：先拆“职责块”，不要先拆“函数碎片”

不要一上来把一堆小函数零散搬走。

应该先按业务边界拆：

- 认证
- 内容
- 文件
- AI
- 后台

这样拆完后目录才有稳定语义。

### 原则 2：先抽公共依赖，再拆路由

比如这些内容应该先抽成公共层：

- 数据库连接
- 缓存头工具
- 权限判断工具
- 路径和文件工具

否则后面每拆一个路由文件，都会复制一遍依赖。

### 原则 3：保持接口路径不变

拆分的目标是“内部结构重组”，不是“前端全部重写”。

所以现有接口路径尽量不变，例如：

- `/api/blogs`
- `/api/news`
- `/api/prompts`
- `/api/stats`

这样前端页面几乎不用动。

### 原则 4：一次只拆一组

不要一口气把 `server.js` 全部拆掉。

推荐一次只拆一个域，并且每拆完一组就验证。

---

## 推荐拆分优先级

### 第一优先级：基础能力层

建议先抽走：

- 数据库连接
- 缓存控制工具
- session / auth 工具
- 路径和文件工具

原因：

- 这些是后面所有模块都会复用的基础层
- 先抽它们，后面拆业务时阻力最小

建议目标文件：

- `server/core/db.js`
- `server/core/constants.js`
- `server/utils/auth.js`
- `server/utils/files.js`
- `server/core/cache.js`

---

### 第二优先级：认证与用户管理

建议优先拆这块，因为边界很清晰：

- 登录
- 注册
- 登出
- 重置密码
- 用户管理
- 页面权限判断

建议目标文件：

- `server/routes/auth.routes.js`
- `server/routes/users.routes.js`
- `server/middleware/api-auth.js`
- `server/middleware/page-auth.js`

这一步拆完后，主入口会立刻清爽很多。

---

### 第三优先级：设置与后台配置

建议把这些抽成配置域：

- `/api/settings/:key`
- AI 配置读取与保存
- 全局配置
- 后台相关辅助设置

建议目标文件：

- `server/routes/settings.routes.js`

这块和 `users.html` 的配置中心最相关，后续维护价值很高。

---

### 第四优先级：内容中心

建议按下面方式拆：

- Prompts
- Blogs
- News
- Recycle Bin

推荐目标文件：

- `server/routes/prompts.routes.js`
- `server/routes/blogs.routes.js`
- `server/routes/news.routes.js`
- `server/routes/recycle.routes.js`

进一步可选：

- `server/services/prompts.service.js`
- `server/services/blogs.service.js`
- `server/services/news.service.js`

这是整个项目最值得长期规范化的一组模块。

---

### 第五优先级：文件与图片能力

建议把这些拆成单独能力域：

- storage
- upload-images
- delete-image
- ai image saving
- img / img_thumb 访问控制

目标文件建议：

- `server/routes/storage.routes.js`
- `server/routes/upload.routes.js`
- `server/utils/images.js`
- `server/utils/sanitize.js`

这一块逻辑复杂，建议在内容中心稳定之后再拆。

---

### 第六优先级：AI 与特殊工具页

建议后续再拆：

- `server/routes/ai.routes.js`
- `server/routes/whiteboard.routes.js`
- `server/routes/md.routes.js`
- `server/routes/imgcopy.routes.js`

原因：

- 这些模块虽然独立，但对整体主线稳定性影响略低于认证、内容、文件模块

---

### 第七优先级：统计与活动

建议单独形成后台域：

- `server/routes/dashboard.routes.js`
- `server/routes/activities.routes.js`

其中：

- `/api/stats` 逻辑较长，后续甚至可以再拆到 service 层

---

## 最推荐的实际执行顺序

如果按最稳妥方式推进，我建议按下面顺序做：

1. 抽 `db.js`、`cache.js`、`auth.js`、`files.js`
2. 拆认证与用户管理
3. 拆 settings
4. 拆 blogs
5. 拆 news
6. 拆 prompts
7. 拆 recycle bin
8. 拆 storage / upload / image
9. 拆 stats / activities / ai

这样做的好处是：

- 每一步都很清楚
- 不会一次动太多
- 前端无需跟着大改
- 一旦某一步出现问题，回滚成本低

---

## 第一轮最适合先落的最小版本

如果现在就准备开始真正动 `server.js`，最建议先做下面这组：

### 第一步

抽出：

- `server/core/db.js`
- `server/core/cache.js`
- `server/utils/auth.js`

### 第二步

把下面这组接口先搬走：

- `/api/register`
- `/api/login`
- `/api/logout`
- `/api/reset-password`
- `/api/users`

### 第三步

把页面权限判断和 `/api` 鉴权中间件搬到：

- `server/middleware/api-auth.js`
- `server/middleware/page-auth.js`

这一轮完成后：

- `server.js` 体量会明显下降
- 风险仍然可控
- 后续拆内容类接口时会轻松很多

---

## 当前不建议马上做的事

### 1. 不建议一口气重写成完全不同架构

例如：

- 不建议现在直接换成完整 MVC
- 不建议现在强上 TypeScript
- 不建议现在强行引入新框架

原因：

- 当前项目已经在线使用
- 当前最重要的是降低维护难度，不是全面重构

### 2. 不建议先拆最复杂的文件上传和图片链路

这部分涉及：

- 磁盘路径
- 中文文件名
- 缩略图
- 鉴权
- 原图访问

风险高，应该放后面。

---

## 拆分完成后的收益

如果按这个方案推进，后面会有几个明显收益：

1. 改博客接口时，不再翻整份 `server.js`
2. 改登录权限时，不再和图片上传逻辑混在一起
3. 查 Bug 时可以先定位模块，再定位接口
4. 新增接口时更容易知道放哪儿
5. 后续如果想把某些模块独立成更稳定的服务层，也更容易推进

---

## 一句话结论

当前 `server.js` 最适合采用“渐进式模块拆分”策略：

- 先抽基础层
- 再拆认证
- 再拆设置和内容中心
- 最后拆文件、AI、统计和特殊模块

这样既能降低风险，又能真正把这个单体文件慢慢收成一套可长期维护的结构。
