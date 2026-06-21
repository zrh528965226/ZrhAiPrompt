# IndexView 系统测试

这个目录用于测试 `frontend/IndexView.html` 的页面功能、接口契约、权限控制、数据安全和基础 UI 渲染。

## 快速运行

先确认本地服务已经启动，并且可以访问：

```cmd
http://127.0.0.1:3000/IndexView.html
```

然后在 cmd 中运行：

```cmd
cd /d F:\26AllDemo\prompt-app\2606Test\IndexTest
run-indexview-tests.cmd
```

运行后会生成：

- `results\indexview-test-result-latest.html`
- `results\indexview-test-result-latest.json`
- `results\indexview-test-result-YYYYMMDD-HHMMSS.html`
- `results\indexview-test-result-YYYYMMDD-HHMMSS.json`
- `allure-results\`
- 如果已安装 Allure CLI：`allure-report\index.html`
- 如果已安装 Allure CLI：`allure-report-single\index.html`

## Allure 报告

脚本每次都会生成 Allure 兼容的原始结果目录：

```cmd
F:\26AllDemo\prompt-app\2606Test\IndexTest\allure-results
```

如果电脑上能找到 `allure` 命令，或者项目里安装了 `node_modules\.bin\allure.cmd`，`run-indexview-tests.cmd` 会自动生成：

```cmd
F:\26AllDemo\prompt-app\2606Test\IndexTest\allure-report\index.html
```

注意：普通 Allure 报告不要直接双击 `allure-report\index.html` 打开。Allure 会在页面里读取 `widgets/*.json`，直接用 `file://` 打开时浏览器可能拦截这些请求，页面上就会出现 `500 NetworkError when attempting to fetch resource`。

正确打开普通 Allure 报告：

```cmd
cd /d F:\26AllDemo\prompt-app\2606Test\IndexTest
open-allure-report.cmd
```

这个命令会启动一个本地 Web 服务并打开报告。查看报告时保持这个 cmd 窗口不要关闭。

如果想直接双击打开，请使用单文件报告：

```cmd
F:\26AllDemo\prompt-app\2606Test\IndexTest\allure-report-single\index.html
```

如果还没有安装 Allure，可以在项目根目录运行：

```cmd
npm.cmd install --save-dev allure-commandline
```

Allure HTML 生成依赖 Java。安装 Allure 后，还需要确保命令行可以执行：

```cmd
java -version
```

如果提示找不到 Java，需要安装 Java 8+，或正确设置 `JAVA_HOME` 和 `PATH`。

之后重新运行：

```cmd
cd /d F:\26AllDemo\prompt-app\2606Test\IndexTest
run-indexview-tests.cmd
```

也可以手动生成 Allure HTML：

```cmd
cd /d F:\26AllDemo\prompt-app
node_modules\.bin\allure.cmd generate 2606Test\IndexTest\allure-results --clean -o 2606Test\IndexTest\allure-report
```

## 默认测试账号

- 普通用户：`zrh006 / 123456`
- 管理员：`zrh / zrh001`

也可以临时覆盖：

```cmd
set INDEX_TEST_BASE_URL=http://127.0.0.1:3000
set INDEX_TEST_USER=zrh006
set INDEX_TEST_PASSWORD=123456
set INDEX_TEST_ADMIN_USER=zrh
set INDEX_TEST_ADMIN_PASSWORD=zrh001
run-indexview-tests.cmd
```

## 覆盖范围

静态检查：

- `IndexView.html` 内联脚本语法检查
- `content-page-services.js`
- `content-recycle-modal-shared.js`
- `nav-auth.js`
- `utils.js`
- `npm.cmd run check:encoding`

鉴权与安全：

- 正确账号登录
- 错误密码登录失败
- 无 token 访问接口返回 401
- 无效 token 访问接口返回 401
- 无编辑权限账号不能创建/更新卡片
- 无编辑权限账号不能批量覆盖卡片库
- 具备编辑权限账号只测试批量导入非法入参，不执行成功覆盖路径
- 删除图片接口拒绝越权路径

Index 卡片读接口：

- `GET /api/prompts`
- `GET /api/prompts?page=1&limit=5`
- `GET /api/prompts?page=2&limit=5`
- `GET /api/prompts?page=1&limit=1`
- `GET /api/prompts?fields=list`
- 搜索关键字
- 普通标签筛选
- 时间标签筛选：`今日上新`、`30日更新`
- 不存在标签返回空列表
- `GET /api/prompt/:index`
- 不存在详情返回 404

Index 卡片写接口：

- 管理员创建单条卡片
- 创建后详情读取
- 管理员更新单条卡片
- 新建卡片可被搜索
- 移入回收站
- 回收站列表包含删除卡片
- 从回收站恢复
- 再次移入回收站并彻底删除
- 空卡片保存返回 400
- 批量导入非数组返回 400
- 批量导入空数组返回 400

自定义标签：

- 创建带临时自定义标签的卡片
- 重命名自定义标签并同步到卡片
- 删除自定义标签并同步到卡片
- 重命名缺少参数返回 400
- 删除缺少参数返回 400

设置接口：

- `GET /api/settings/global_tag_overlay`
- `GET /api/settings/zrh_custom_tags`
- `GET /api/settings/zrh_fav_tags`
- `GET /api/settings/zrh_footer_config`
- `GET /api/settings/nw_cfg3`
- `GET /api/settings/ai_config`
- 不存在的设置 key
- `zrh_fav_tags` 写入、读取、恢复
- `zrh_custom_tags` 写入、读取、恢复
- `zrh_footer_config` 写入、读取、恢复

图片与活动日志：

- 上传空文件数组返回 400
- 删除图片缺少 url 返回 400
- 管理员上传测试图片
- 删除上传测试图片
- 活动日志缺少字段返回 400
- 写入 IndexView 活动日志
- 读取最近活动日志

UI 自动化：

- 登录并打开 `IndexView.html`
- 首屏卡片瀑布流渲染
- 搜索框输入后页面不崩溃
- 桌面端无横向溢出
- 移动端无横向溢出
- 浏览器 console 无硬错误

## 数据安全说明

脚本会创建唯一前缀的临时卡片和临时标签，测试结束后会自动进入回收站并彻底删除。

会覆盖全库的 `/api/prompts` 批量导入接口只测试非法入参，不会执行成功覆盖写入。脚本内部还有硬保护：只要请求是 `POST /api/prompts` 且 body 是非空数组，就会直接中断请求。只有显式设置 `INDEX_TEST_ALLOW_BULK_PROMPTS_WRITE=1` 才会放开，这个开关不建议在正式数据上使用。

脚本会临时修改部分设置项并立即恢复原值。如果中途强制终止，建议重新跑一次脚本，或根据 HTML/JSON/Allure 报告里的 `Run ID` 手动检查。

活动日志接口没有删除接口，因此每次测试会留下 `api-test` 活动记录。

## Playwright 说明

UI 测试依赖 Playwright。如果报告里显示 UI 测试跳过或浏览器启动失败，先在项目根目录运行：

```cmd
npm.cmd install
npx playwright install chromium
```

接口测试和静态测试不依赖浏览器。
