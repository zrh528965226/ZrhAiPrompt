# IndexView.html 系统测试报告

测试日期：2026-06-12

## 测试环境

- 本地服务：`http://127.0.0.1:3000`
- 页面：`/IndexView.html`
- 测试账号：`zrh006 / 123456`
- 账号权限：普通用户，未包含详情/编辑类高级权限

## 静态检查

- `IndexView.html` 内联脚本编译：通过，3 个内联脚本，0 个语法错误。
- 关联脚本语法检查：通过。
  - `frontend/content-page-services.js`
  - `frontend/content-recycle-modal-shared.js`
  - `frontend/nav-auth.js`
  - `frontend/utils.js`
- UTF-8 UI 文本检查：通过。
- `git diff --check`：通过，无空白错误。

## 接口冒烟测试

| 接口 | 结果 | 说明 |
| --- | --- | --- |
| `POST /api/login` | 200 | 登录成功，返回 token/user |
| `GET /api/prompts?page=1&limit=5&tag=30日更新&search=&sort=index_desc` | 200 | 返回 `data/total/page/totalPages/limit` |
| `GET /api/prompt/:index` | 200 | 返回卡片详情字段 |
| `GET /api/settings/global_tag_overlay` | 200 | 返回全局标签覆盖配置 |
| `GET /api/settings/zrh_custom_tags` | 200 | 返回自定义标签配置 |
| `GET /api/settings/zrh_fav_tags` | 200 | 返回常用标签配置 |
| `GET /api/settings/zrh_footer_config` | 200 | 返回页脚配置 |
| `GET /api/recycle-bin/prompts` | 200 | 返回回收站数据 |
| `GET /api/prompts` 无 token | 401 | 正确拒绝，返回缺少 Token |

## 功能冒烟测试

- 登录流程：通过。
- 打开 `IndexView.html`：通过。
- 首屏列表加载：通过，普通账号首屏 40 张卡片，总数 103。
- 搜索：通过，搜索 `KFC` 后显示 1 条结果。
- 清除筛选：通过，卡片恢复到 40 条；隐藏的筛选条 DOM 内仍保留旧文本，但不可见。
- 视图切换：通过，切到“中”后 `#wf` 类名为 `wf v2`。
- 排序切换：通过，切到“最新创建”后标签更新。
- 标签栏展开：通过，按钮变为“收起 ▲”，容器增加 `expanded`。
- 分页下一页：通过，卡片更新。
- 卡片详情：普通账号无 `view_details` 权限，页面显示“无权限查看”，未打开弹窗，符合权限预期。

## UI / 响应式测试

| 视口 | 结果 | 说明 |
| --- | --- | --- |
| 1440×900 | 通过 | 无横向溢出，列表 10 列 |
| 768×1024 | 发现问题 | 页面横向溢出，`bodyScrollWidth=1132` |
| 390×844 | 发现问题 | 页面横向溢出，`bodyScrollWidth=1132` |

### 主要 UI 问题

移动端和窄屏下，顶部导航区域会撑宽页面，导致横向滚动。

定位结果：

- `#commonNavArea` 在 390px 视口下从 `x=170` 延伸到 `right=545`。
- `.hd-right` 在 390px 视口下从 `x=561` 延伸到 `right=1132`。
- 搜索容器 `.sb` 固定宽度 `240px`，也参与撑宽。

建议修复方向：

- 在小屏下让 `.hd` 允许换行，或把 `.hd-right` 移到第二行。
- 给 `.nav-area` 和 `.hd-right` 增加 `min-width:0`、`overflow-x:auto` 或响应式折叠。
- 小屏下将 `.sb` 改成弹性宽度，例如 `width:min(240px, 100%)`，或隐藏为搜索图标入口。
- 对 `view-btns`、排序、搜索做移动端分组布局。

## 控制台结果

目标页面未发现阻断性 JS 错误。

观察到一个历史/环境警告：

- `nav-auth.js`：加载全局页面入口配置失败，回退到本地缓存。
- 日志显示为 `HTTP 401`，但页面仍能渲染导航并继续工作。
- 建议后续单独检查 `/api/global-pages` 或对应全局页面配置接口的鉴权策略。

## 未覆盖项

普通账号无法覆盖以下管理员/高级权限流程：

- 查看详情弹窗完整内容。
- 新增卡片。
- 编辑卡片。
- 删除卡片。
- 批量打标签、批量删除的最终写入效果。
- 回收站恢复/彻底删除。
- 页脚编辑保存。
- 自定义标签重命名/删除。

需要使用管理员账号或临时授权账号再做一轮写操作回归。
