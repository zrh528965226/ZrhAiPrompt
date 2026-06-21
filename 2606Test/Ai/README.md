# Ai.html 测试交付物

本目录用于测试 `frontend/Ai.html`。

## 目录内容

- `功能模块拆解.md`：页面功能模块说明。
- `测试点矩阵.md`：测试点与接口/UI 自动化适用性。
- `Ai.html测试用例.xlsx`：Excel 测试用例表。
- `测试报告模板.md`：测试报告模板。
- `e2e/`：Playwright UI 自动化。
- `selenium/`：Selenium UI 自动化示例脚本。
- `api/`：接口自动化脚本。

## 运行 Playwright UI 自动化

先确认服务可访问：

```cmd
http://127.0.0.1:3000/Ai.html
```

运行：

```cmd
cd /d F:\26AllDemo\prompt-app\2606Test\Ai
run-ai-e2e.cmd
```

报告：

```cmd
F:\26AllDemo\prompt-app\2606Test\Ai\reports\e2e-html\index.html
F:\26AllDemo\prompt-app\2606Test\Ai\reports\e2e-evidence
F:\26AllDemo\prompt-app\2606Test\Ai\reports\e2e-artifacts
```

## 运行接口自动化

```cmd
cd /d F:\26AllDemo\prompt-app\2606Test\Ai
run-ai-api-tests.cmd
```

报告：

```cmd
F:\26AllDemo\prompt-app\2606Test\Ai\reports\api-result-latest.html
F:\26AllDemo\prompt-app\2606Test\Ai\reports\api-result-latest.json
```

## 录制新 UI 用例

```cmd
cd /d F:\26AllDemo\prompt-app
npx playwright codegen http://127.0.0.1:3000/Ai.html
```

录制后建议整理选择器和等待条件，再放入：

```cmd
2606Test\Ai\e2e\ai.spec.js
```
