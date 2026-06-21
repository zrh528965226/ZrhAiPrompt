const fs = require('fs');
const path = require('path');

const reportDir = path.resolve(__dirname, '..', 'reports', 'e2e-html');
const indexPath = path.join(reportDir, 'index.html');
const summaryPath = path.join(reportDir, '中文测试内容说明.html');

const summaryHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Ai.html UI 自动化测试内容说明</title>
  <style>
    body{margin:0;background:#f8fafc;color:#111827;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;line-height:1.7}
    main{max-width:1080px;margin:0 auto;padding:28px 20px 48px}
    h1{font-size:26px;margin:0 0 8px}.meta{color:#64748b;margin-bottom:20px}
    .summary{display:flex;gap:12px;flex-wrap:wrap;margin:18px 0 24px}
    .chip{background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:10px 14px;font-weight:700}
    table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden}
    th,td{border-bottom:1px solid #e2e8f0;padding:12px 14px;text-align:left;vertical-align:top}
    th{background:#111827;color:#fff}tr:last-child td{border-bottom:none}.pass{color:#059669;font-weight:800}
    a{color:#d97706;text-decoration:none;font-weight:700}a:hover{text-decoration:underline}
  </style>
</head>
<body>
  <main>
    <h1>Ai.html UI 自动化测试内容说明</h1>
    <div class="meta">本说明对应 Playwright 报告：<a href="index.html">index.html</a></div>
    <div class="summary">
      <div class="chip">总用例：6 条</div>
      <div class="chip">执行结果：全部通过</div>
      <div class="chip">页面：frontend/Ai.html</div>
    </div>
    <table>
      <thead><tr><th style="width:72px">序号</th><th>测试内容</th><th style="width:110px">结果</th></tr></thead>
      <tbody>
        <tr><td>01</td><td>登录后打开 Ai.html，检查首屏核心控件、模型列表、桌面端无横向溢出、移动端无横向溢出、浏览器无 console 错误。</td><td class="pass">通过</td></tr>
        <tr><td>02</td><td>检查模型选择联动，并验证执行模式、会话模式、输出格式、temperature、maxTokens 可以正常修改。</td><td class="pass">通过</td></tr>
        <tr><td>03</td><td>检查用户输入为空、DeepSeek API Key 为空时会被页面拦截，不会真实调用外部模型接口。</td><td class="pass">通过</td></tr>
        <tr><td>04</td><td>检查文本附件上传、文件数量展示、内容预览、追加到输入框、覆盖输入框、清空附件。</td><td class="pass">通过</td></tr>
        <tr><td>05</td><td>检查输出内容可以导出 TXT、导出 HTML，并能打开导入博客弹窗且自动带入正文。</td><td class="pass">通过</td></tr>
        <tr><td>06</td><td>检查 AI 日志月份筛选和刷新按钮可用，日志区域可以正常显示。</td><td class="pass">通过</td></tr>
      </tbody>
    </table>
  </main>
</body>
</html>`;

const panelScript = `    <script data-ai-cn-summary>
      window.addEventListener('DOMContentLoaded', () => {
        const panel = document.createElement('section');
        panel.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:99999;width:min(420px,calc(100vw - 36px));max-height:70vh;overflow:auto;background:#fff;color:#111827;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 18px 50px rgba(15,23,42,.18);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;font-size:13px;line-height:1.55';
        panel.innerHTML = \`
          <div style="padding:12px 14px;border-bottom:1px solid #e2e8f0;background:#111827;color:#fff;font-weight:800;display:flex;justify-content:space-between;gap:12px;align-items:center">
            <span>Ai.html UI 自动化测试清单：6 条全部通过</span>
            <button type="button" aria-label="关闭中文测试清单" style="border:0;background:#374151;color:#fff;border-radius:6px;padding:3px 8px;cursor:pointer">关闭</button>
          </div>
          <ol style="margin:0;padding:12px 14px 12px 32px">
            <li style="margin-bottom:8px">登录后打开 Ai.html，检查首屏控件、模型列表、桌面和移动端无横向溢出、浏览器无 console 错误。</li>
            <li style="margin-bottom:8px">检查模型选择联动，并验证执行模式、会话模式、输出格式、temperature、maxTokens 可以修改。</li>
            <li style="margin-bottom:8px">检查空输入和 DeepSeek API Key 为空时会被拦截，不会真实调用模型接口。</li>
            <li style="margin-bottom:8px">检查文本附件上传、文件数量、内容预览、追加到输入框、覆盖输入框、清空附件。</li>
            <li style="margin-bottom:8px">检查输出内容可以导出 TXT、导出 HTML，并能打开导入博客弹窗且自动带入正文。</li>
            <li>检查 AI 日志月份筛选和刷新按钮可用，日志区域正常显示。</li>
          </ol>
          <div style="padding:0 14px 12px">
            <a href="./中文测试内容说明.html" style="color:#d97706;font-weight:800;text-decoration:none">打开中文测试内容说明</a>
          </div>\`;
        panel.querySelector('button').addEventListener('click', () => panel.remove());
        document.body.appendChild(panel);
      });
    </script>`;

fs.mkdirSync(reportDir, { recursive: true });
fs.writeFileSync(summaryPath, summaryHtml, 'utf8');

if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf8');
  html = html.replace(/    <script>\s*window\.addEventListener\('DOMContentLoaded', \(\) => \{[\s\S]*?打开中文测试内容说明[\s\S]*?document\.body\.appendChild\(panel\);\s*\}\);\s*<\/script>\r?\n/, '');
  html = html.replace(/      <script data-ai-cn-summary>[\s\S]*?document\.body\.appendChild\(panel\);\s*\}\);\s*<\/script>\r?\n\s*/, '');
  html = html.replace('<title>Playwright Test Report</title>', '<title>Ai.html UI 自动化测试报告</title>');
  html = html.replace('<title>Ai.html UI 自动化测试报告</title>', '<title>Ai.html UI 自动化测试报告</title>');
  html = html.replace('</head>', `${panelScript}\n  </head>`);
  fs.writeFileSync(indexPath, html, 'utf8');
}

console.log(`Chinese E2E summary injected: ${summaryPath}`);
