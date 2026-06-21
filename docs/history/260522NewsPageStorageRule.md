# News 页面存储与读取规则说明书

日期：2026-05-22

用途：

- 这份文档不是普通说明，而是“改造规范”。
- 以后如果你把这份文档导入给我，我应默认按这份规则，把其他页面的数据存储、读取、保存、冲突处理、回收站、草稿机制，改造成 `News` 页同款架构。

适用范围：

- 适合“内容列表型页面”
- 例如：博客、案例、文章、动态、资源库、公告、资讯、知识卡片
- 不适合直接照搬到“日历/日程/白板/画板”这类高频碎片化编辑页面

---

## 1. 目标架构

`News` 页的数据架构目标是：

1. 服务端 `SQLite` 是最终真相源
2. 前端 `localStorage` 只是本地缓存和离线兜底
3. 编辑器草稿、编辑历史只存在本地，不直接覆盖正式数据
4. 所有正式内容通过统一 API 读写
5. 保存时带 revision，避免静默覆盖他人内容
6. 删除不直接硬删，而是先进回收站

一句话原则：

> 正式内容以服务端为准，本地缓存只做加速和兜底，编辑临时状态与正式数据分离。

---

## 2. News 规则的核心设计逻辑

### 2.1 三层数据职责

`News` 页实际分三层数据：

#### 第一层：正式内容数据

- 变量：`newsItems`
- 本地缓存键：`localStorage['zrh_news_items']`
- 服务端接口：`/api/news`
- 数据库表：`news`

职责：

- 存页面真正要展示的正式资讯列表
- 列表里的每一项都是完整内容对象

#### 第二层：编辑器临时草稿

- 前缀：`zrh_news_editor_draft_*`
- 本地保存，不进数据库

职责：

- 防止用户在弹窗里编辑时误关闭、误刷新、崩溃丢内容
- 只能作为恢复候选，不能直接当正式内容源

#### 第三层：编辑历史快照

- 前缀：`zrh_news_editor_history_*`
- 本地保存，不进数据库

职责：

- 保存每次手动保存时的本地快照
- 用于“恢复此版”，但恢复后仍需要再次正式保存

---

## 3. 必须遵守的总规则

以后任何页面要按 `News` 规则改造，必须遵守以下约束：

### 3.1 正式数据必须走 API

不能只写 `localStorage` 就当保存完成。

正确做法：

- 读取正式数据时，最终一定要拉一次服务端
- 保存正式数据时，最终一定要提交到服务端

### 3.2 本地缓存只是缓存，不是唯一真相

本地缓存的作用：

- 首屏加速
- 断网兜底
- 接口异常时临时展示旧数据

不允许：

- 长期只靠本地缓存作为最终来源
- 页面逻辑绕过 API 直接修改正式数据

### 3.3 草稿和正式数据必须分离

草稿只能保存“当前编辑中的临时状态”，不能和正式内容共用同一个 key。

必须拆开：

- 正式内容列表：一个缓存 key
- 编辑器草稿：单独 key 前缀
- 编辑器历史：单独 key 前缀

### 3.4 保存必须做并发检测

保存时必须带 revision。

不允许：

- 无版本号直接覆盖服务端
- 两个窗口同时保存时静默互相覆盖

### 3.5 删除必须走回收站

内容型页面不应默认硬删。

必须提供：

- 回收站列表
- 恢复
- 彻底删除
- 清空回收站

---

## 4. News 页的真实存储模型

### 4.1 前端正式数据

前端用一个数组保存正式内容：

```js
const LS_KEY = 'zrh_news_items';
let newsItems = [];
```

数组每一项代表一条资讯。

### 4.2 后端正式数据

服务端数据库：

- 表名：`news`
- 字段：
  - `id TEXT PRIMARY KEY`
  - `data TEXT`

也就是：

- 每条内容单独一行
- 真实业务字段全放在 `data` 这个 JSON 字符串里

### 4.3 回收站数据

服务端数据库：

- 表名：`deleted_news`
- 字段：
  - `id TEXT PRIMARY KEY`
  - `data TEXT`

删除时：

- 正式表中移除
- 或至少放入 `deleted_news`
- 用户恢复时再回写到 `news`

### 4.4 角标 / 配置类数据

这类不是正文内容，但和页面有关的辅助数据，单独放 `settings`：

- 例如：`zrh_news_badges`

规则：

- 配置型数据不要混进 `news` 主表
- 要和正文内容分离存放

---

## 5. News 规则下的读取逻辑

### 5.1 标准读取顺序

任何按 `News` 规则改造的内容页，都应按这个顺序读取：

1. 先读本地缓存
2. 再请求服务端接口
3. 如果服务端成功，覆盖本地缓存
4. 如果服务端失败，继续使用本地缓存渲染

标准目标：

- 让页面能秒开
- 也保证最终仍以服务端为准

### 5.2 标准初始化流程

推荐流程：

```js
let items = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
let revision = '';

async function init() {
  await fetchItemsFromServer();
  renderView();
}
```

### 5.3 标准服务端读取函数

```js
async function fetchItemsFromServer() {
  const res = await fetch('/api/xxx', {
    headers: { 'Authorization': 'Bearer ' + localStorage.getItem('auth_token') }
  });

  if (!res.ok) return;

  const data = await res.json();
  revision = res.headers.get('X-Page-Revision') || '';

  if (Array.isArray(data)) {
    items = data.map(normalizeItem);
    localStorage.setItem(LS_KEY, JSON.stringify(items));
  }
}
```

关键点：

- 一定要把服务端返回的数据重新 `normalize`
- 一定要把 revision 保存下来
- 一定要同步覆盖本地缓存

---

## 6. News 规则下的新增逻辑

### 6.1 新增时的原则

新增不是“直接塞入数组就结束”，而是：

1. 先创建一个完整的标准对象
2. 打开编辑器
3. 用户确认保存后，再写入正式数组并提交服务端

### 6.2 新增对象必须有标准字段

至少应包含：

```js
{
  id: genId(),
  title: '',
  summary: '',
  content: '',
  imgs: [],
  tags: [],
  badges: [],
  status: 'draft',
  publishAt: '',
  createdAt: Date.now(),
  updatedAt: Date.now()
}
```

说明：

- `id` 必须稳定
- `createdAt` / `updatedAt` 必须明确
- 内容页字段允许扩展，但基础字段建议统一

### 6.3 新增后的正式落库时机

规则：

- “点击新增”只是进入编辑态
- “点击保存”才真正进入 `items` 并提交后端

不要在用户刚点新增时就直接写数据库。

---

## 7. News 规则下的保存逻辑

### 7.1 标准保存原则

正式保存必须满足：

1. 提交完整 `items` 数组
2. 带上 revision
3. 服务端成功后再更新本地缓存
4. 若冲突，必须回滚到服务端最新版本

### 7.2 标准保存函数

```js
async function save(options = {}) {
  const { silent = false } = options;

  const { res, data } = await pageServices.saveCollection(items, {
    headers: {
      'If-Match': revision || ''
    }
  });

  if (res.status === 409) {
    if (Array.isArray(data?.items)) {
      items = data.items.map(normalizeItem);
      localStorage.setItem(LS_KEY, JSON.stringify(items));
      revision = data.revision || res.headers.get('X-Page-Revision') || '';
      renderView();
    }
    return { ok: false, reason: 'conflict' };
  }

  if (!res.ok) {
    return { ok: false, reason: 'error' };
  }

  revision = res.headers.get('X-Page-Revision') || revision;
  localStorage.setItem(LS_KEY, JSON.stringify(items));
  return { ok: true };
}
```

### 7.3 保存顺序的严格要求

推荐顺序：

1. 提交服务端
2. 服务端确认成功
3. 更新 revision
4. 写本地缓存

不要默认先写本地，再假装服务端一定成功。

这样能避免本地长期带着“伪成功状态”。

---

## 8. News 规则下的并发控制逻辑

### 8.1 必须使用 revision

服务端返回：

- `X-News-Revision`

前端保存时发送：

- `If-Match: newsRevision`

### 8.2 revision 的正确设计

正确做法：

- revision 要基于完整内容计算哈希
- 不能只基于 `id`
- 最好也不要只基于 `updatedAt`

推荐后端算法：

1. 取所有 item
2. 保证顺序稳定
3. 对每条 item 的完整内容做标准化
4. 用 `sha256(JSON.stringify(...))`

### 8.3 冲突时必须返回最新数据

服务端发现 revision 不一致时：

- 返回 `409`
- 返回最新 revision
- 最好同时返回当前服务端最新 `items`

这样前端可以：

- 立即刷新到最新状态
- 告知用户“请重新应用刚才修改”

---

## 9. News 规则下的编辑器草稿逻辑

### 9.1 草稿的定位

草稿不是正式内容。

它只是：

- 编辑中未保存的临时状态
- 用来防止用户丢内容

### 9.2 草稿 key 规则

统一格式：

```js
zrh_news_editor_draft_${id}
```

对于新建未落库内容：

```js
zrh_news_editor_draft_new
```

### 9.3 草稿保存时机

推荐：

- 编辑器内容变化后延迟 700ms 自动保存草稿
- 手动保存前也可以立即持久化一次

### 9.4 草稿恢复规则

打开编辑器时：

1. 读取对应草稿
2. 若草稿时间比正式内容新，询问是否恢复
3. 用户确认后再覆盖编辑器

不能默认无提示覆盖正式内容。

---

## 10. News 规则下的编辑历史逻辑

### 10.1 历史记录的定位

历史记录不是服务端版本库。

它只是本地的“恢复快照”。

### 10.2 历史记录保存时机

建议：

- 每次用户点击手动保存时
- 把当前编辑器快照写入历史列表

### 10.3 历史记录规则

- 每个内容单独一组历史
- 保留上限，例如 20 条
- 恢复历史时，只恢复到编辑器
- 用户仍需再次点击正式保存

---

## 11. News 规则下的删除与回收站逻辑

### 11.1 标准删除流程

不要直接删正式表。

标准做法：

1. 当前 item 先写入 `deleted_news`
2. 正式列表移除该 item
3. 再保存正式列表

### 11.2 回收站必须支持

- 列表查看
- 恢复
- 永久删除
- 清空回收站

### 11.3 回收站接口规范

推荐保留：

- `GET /api/recycle-bin/news`
- `POST /api/recycle-bin/news`
- `POST /api/recycle-bin/news/:id/restore`
- `DELETE /api/recycle-bin/news/:id`
- `DELETE /api/recycle-bin/news/clear`

---

## 12. News 规则下的后端设计逻辑

### 12.1 数据表设计

正式表：

```sql
CREATE TABLE IF NOT EXISTS news (
  id TEXT PRIMARY KEY,
  data TEXT
);
```

回收站表：

```sql
CREATE TABLE IF NOT EXISTS deleted_news (
  id TEXT PRIMARY KEY,
  data TEXT
);
```

### 12.2 GET 接口规则

`GET /api/news`

职责：

- 读取数据库全部内容
- 解析 `data`
- 按 `updatedAt` 倒序排序
- 在响应头附带 revision

### 12.3 POST 接口规则

`POST /api/news`

职责：

1. 校验提交体必须是数组
2. 拿服务端当前数据算 revision
3. 比对客户端 `If-Match`
4. 若冲突，返回 409 和最新数据
5. 若不冲突，事务性重写整表

### 12.4 为什么 News 用“整包重写”

因为它的页面模型是：

- 前端把当前整个内容列表视为一个工作集
- 保存时直接提交全量工作集

优点：

- 简单
- 清晰
- 页面逻辑易维护

缺点：

- 不是增量写
- 多用户同时编辑不同条目时，也会发生整包级冲突

所以：

- `News` 当前方案适合中低并发内容后台
- 不适合多人实时协同编辑

---

## 13. 以后改造其他页面时，必须新增哪些代码逻辑

如果以后要把别的页面改成 `News` 规则，必须至少新增以下几块：

### 13.1 前端必须新增

#### A. 正式数据缓存 key

例如：

```js
const LS_KEY = 'xxx_items';
```

#### B. 正式数据数组变量

```js
let items = [];
let revision = '';
```

#### C. 标准化函数

```js
function normalizeItem(item = {}) {
  return {
    id: item.id || genId(),
    title: item.title || '',
    summary: item.summary || '',
    content: item.content || '',
    createdAt: Number(item.createdAt || Date.now()),
    updatedAt: Number(item.updatedAt || Date.now()),
    ...item
  };
}
```

#### D. 初始化读取函数

- 本地读取
- 远端拉取
- 覆盖本地

#### E. 正式保存函数

- 带 revision
- 处理 401 / 403 / 409 / 500

#### F. 编辑器草稿机制

- `draft key`
- 自动保存
- 恢复逻辑

#### G. 编辑历史机制

- 历史 key
- 快照写入
- 恢复逻辑

#### H. 回收站控制器

- 列表
- 恢复
- 删除
- 清空

### 13.2 后端必须新增

#### A. 正式表

```sql
CREATE TABLE IF NOT EXISTS xxx (
  id TEXT PRIMARY KEY,
  data TEXT
);
```

#### B. 回收站表

```sql
CREATE TABLE IF NOT EXISTS deleted_xxx (
  id TEXT PRIMARY KEY,
  data TEXT
);
```

#### C. GET /api/xxx

- 返回数组
- 返回 revision

#### D. POST /api/xxx

- 校验数组
- 做 revision 冲突检测
- 用事务整包保存

#### E. recycle-bin 系列接口

- 列表
- 加入回收站
- 恢复
- 删除
- 清空

---

## 14. 以后按 News 规则改页面时的标准步骤

以后如果你要求我：

> “把某某页面改成 News 页的存储规则”

我应默认按以下步骤执行：

### 第一步：确认目标页是不是内容列表页

如果是：

- 博客
- 文章
- 资源
- 案例
- 动态
- 卡片内容

则可以使用 `News` 规则。

如果是：

- 日程
- 日历
- 白板
- 多维表
- 富交互工作台

则不能生搬硬套。

### 第二步：新增统一服务层

优先复用：

- `content-page-services.js`

通过：

```js
window.xxxPageServices = window.createContentPageServices({
  pageName: '某某页面',
  saveEndpoint: '/api/xxx',
  recycleEndpoint: '/api/recycle-bin/xxx'
});
```

### 第三步：把正式数据改成“数组 + 本地缓存 + API”

必须具备：

- 本地缓存
- 服务端读取
- 服务端保存
- revision

### 第四步：把编辑器临时态独立出去

必须拆出：

- 草稿
- 历史

不要把这些临时态混进正式数组的存储 key。

### 第五步：补齐回收站

不能只做删除按钮。

必须带：

- 回收站入口
- 恢复
- 彻底删除

### 第六步：补齐冲突处理

冲突时必须：

- 刷新到服务端最新内容
- 告知用户重新应用修改

不能无提示覆盖。

---

## 15. 推荐模板代码骨架

### 15.1 前端模板

```js
const LS_KEY = 'xxx_items';
let items = [];
let revision = '';

function normalizeItem(item = {}) {
  const safe = item && typeof item === 'object' ? item : {};
  return {
    id: safe.id || genId(),
    title: safe.title || '',
    summary: safe.summary || '',
    content: safe.content || '',
    createdAt: Number(safe.createdAt || Date.now()),
    updatedAt: Number(safe.updatedAt || Date.now()),
    ...safe
  };
}

async function fetchItemsFromServer() {
  try {
    const res = await fetch('/api/xxx', {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('auth_token') }
    });
    if (!res.ok) return;
    const data = await res.json();
    revision = res.headers.get('X-Page-Revision') || '';
    if (Array.isArray(data)) {
      items = data.map(normalizeItem);
      localStorage.setItem(LS_KEY, JSON.stringify(items));
    }
  } catch (err) {
    console.error(err);
  }
}

async function save() {
  const { res, data } = await window.xxxPageServices.saveCollection(items, {
    headers: { 'If-Match': revision || '' }
  });

  if (res.status === 409) {
    if (Array.isArray(data?.items)) {
      items = data.items.map(normalizeItem);
      localStorage.setItem(LS_KEY, JSON.stringify(items));
      revision = data.revision || res.headers.get('X-Page-Revision') || '';
      renderView();
    }
    return { ok: false, reason: 'conflict' };
  }

  if (!res.ok) return { ok: false, reason: 'error' };

  revision = res.headers.get('X-Page-Revision') || revision;
  localStorage.setItem(LS_KEY, JSON.stringify(items));
  return { ok: true };
}
```

### 15.2 后端模板

```js
app.get('/api/xxx', (req, res) => {
  loadItems((err, data) => {
    if (err) return res.status(500).json({ error: err.message });
    res.set('X-Page-Revision', computeRevision(data));
    res.json(data);
  });
});

app.post('/api/xxx', (req, res) => {
  const items = req.body;
  if (!Array.isArray(items)) return res.status(400).json({ error: 'Expected an array' });

  loadItems((readErr, currentItems) => {
    if (readErr) return res.status(500).json({ error: readErr.message });

    const currentRevision = computeRevision(currentItems);
    const clientRevision = String(req.headers['if-match'] || '');

    if (clientRevision && clientRevision !== currentRevision) {
      res.set('X-Page-Revision', currentRevision);
      return res.status(409).json({
        success: false,
        revision: currentRevision,
        items: currentItems
      });
    }

    // BEGIN TRANSACTION
    // DELETE FROM xxx
    // INSERT 全部 items
    // COMMIT
  });
});
```

---

## 16. 明确禁止的做法

以后我按这份文档改页面时，默认不要这样做：

### 16.1 不要只用 localStorage 当正式存储

除非你明确要求纯离线页，否则默认必须有服务端正式存储。

### 16.2 不要把草稿和正式数据存同一个 key

这样会导致：

- 临时编辑污染正式列表
- 草稿恢复逻辑混乱

### 16.3 不要无 revision 保存

否则多个页面或多个标签页同时编辑时，极易静默覆盖。

### 16.4 不要删除后直接硬删

内容后台默认应有回收站。

### 16.5 不要把配置型数据混入正式内容表

例如：

- badge 配置
- 页面布局配置
- 显示开关

这些应该走 `settings` 或单独配置表。

---

## 17. 如果以后我要按这份文档改造页面，我应该怎么理解

以后只要你把这份文档发给我，我应该自动理解为：

### 17.1 我需要做的事情

- 把目标页面的正式内容改造成：
  - `SQLite 主存`
  - `localStorage 缓存`
  - `API 读取`
  - `revision 冲突控制`
  - `回收站`
  - `本地草稿`
  - `本地编辑历史`

### 17.2 我不应该做的事情

- 不应再把目标页面做成“只有 localStorage”
- 不应把临时编辑内容直接当正式内容
- 不应缺少冲突控制
- 不应删除后不可恢复

### 17.3 我默认参考的实现来源

前端参考：

- `News.html`
- `content-page-services.js`
- `news-editor-runtime-shared.js`

后端参考：

- `server.js` 中 `/api/news`
- `server.js` 中 `/api/recycle-bin/news`

---

## 18. 最终结论

`News` 规则最适合作为“通用内容管理页”的标准模板。

原因：

- 数据源清晰
- 服务端是真相源
- 本地缓存只是辅助
- 冲突控制明确
- 草稿和正式数据分离
- 支持回收站
- 维护成本较低

以后如果你说：

> “按 News 页规则改这个页面”

我应默认理解为：

> 把它改造成 `服务端正式存储 + 本地缓存 + revision 并发控制 + 回收站 + 本地草稿/历史` 的标准内容页架构。

