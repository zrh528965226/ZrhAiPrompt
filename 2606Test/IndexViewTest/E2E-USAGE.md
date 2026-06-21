# IndexView Playwright 功能测试使用说明

功能测试位于：

```cmd
F:\26AllDemo\prompt-app\2606Test\IndexViewTest\e2e
```

它和原来的综合测试不冲突：

- `run-indexview-tests.cmd`：接口、静态检查、基础 UI 回归、Allure 报告。
- `run-indexview-e2e.cmd`：真实浏览器功能测试，自动截图，失败时保留视频和 trace。

## 运行

先确认本地服务可访问：

```cmd
http://127.0.0.1:3000/IndexView.html
```

然后运行：

```cmd
cd /d F:\26AllDemo\prompt-app\2606Test\IndexViewTest
run-indexview-e2e.cmd
```

可选环境变量：

```cmd
set INDEX_TEST_BASE_URL=http://127.0.0.1:3000
set INDEX_TEST_USER=zrh006
set INDEX_TEST_PASSWORD=123456
set INDEX_TEST_ADMIN_USER=zrh
set INDEX_TEST_ADMIN_PASSWORD=zrh001
run-indexview-e2e.cmd
```

## 报告和证据

运行后查看：

```cmd
2606Test\IndexViewTest\reports\e2e-html\index.html
2606Test\IndexViewTest\reports\e2e-evidence
2606Test\IndexViewTest\reports\e2e-artifacts
```

- `e2e-html`：Playwright HTML 报告。
- `e2e-evidence`：用例主动保存的成功截图。
- `e2e-artifacts`：失败时的视频、截图、trace 等证据。

## 当前覆盖

- 登录后打开 `IndexView.html`，检查首屏、分页、桌面/移动端横向溢出、console 错误。
- 搜索 `KFC`，确认卡片列表刷新。
- 点击标签筛选，确认筛选条更新。
- 切换视图模式，确认瀑布流 class 更新。
- 打开卡片详情弹窗并关闭。
- 管理员新增一张临时卡片，搜索确认出现，然后自动移入回收站并彻底删除。

## 录制新用例

可以使用 Playwright 录制操作：

```cmd
cd /d F:\26AllDemo\prompt-app
npx playwright codegen http://127.0.0.1:3000/IndexView.html
```

录制生成的代码建议整理后再放入：

```cmd
2606Test\IndexViewTest\e2e\indexview.spec.js
```

录制代码通常需要整理选择器、等待条件和清理逻辑，不建议完全原样长期使用。
