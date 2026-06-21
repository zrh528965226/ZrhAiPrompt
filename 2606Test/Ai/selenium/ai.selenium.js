/*
 * Selenium 示例脚本。
 *
 * 运行前安装依赖：
 *   npm.cmd install --save-dev selenium-webdriver chromedriver
 *
 * 启动本地服务后运行：
 *   node 2606Test\Ai\selenium\ai.selenium.js
 */

const { Builder, By, until } = require('selenium-webdriver');
require('chromedriver');

const BASE_URL = process.env.AI_TEST_BASE_URL || 'http://127.0.0.1:3000';
const USERNAME = process.env.AI_TEST_ADMIN_USER || process.env.INDEX_TEST_ADMIN_USER || 'zrh';
const PASSWORD = process.env.AI_TEST_ADMIN_PASSWORD || process.env.INDEX_TEST_ADMIN_PASSWORD || 'zrh001';

async function main() {
  const driver = await new Builder().forBrowser('chrome').build();
  try {
    await driver.get(`${BASE_URL}/login.html`);
    await driver.findElement(By.id('loginUsername')).sendKeys(USERNAME);
    await driver.findElement(By.id('loginPassword')).sendKeys(PASSWORD);
    await driver.findElement(By.css('#loginForm button[type="submit"]')).click();
    await driver.wait(until.urlMatches(/(?:index|Ai)\.html/), 15000).catch(() => null);

    await driver.get(`${BASE_URL}/Ai.html`);
    await driver.wait(until.elementLocated(By.id('modelList')), 15000);
    await driver.wait(until.elementLocated(By.css('.model-check')), 15000);

    const checks = await driver.findElements(By.css('.model-check'));
    if (!checks.length) throw new Error('模型列表未渲染');

    await driver.findElement(By.id('userInput')).sendKeys('Selenium smoke input');
    await driver.findElement(By.id('deepseekKey')).clear();
    await driver.findElement(By.id('runBtn')).click();
    await driver.wait(async () => {
      const text = await driver.findElement(By.id('logBox')).getText();
      return /Key|未填|鏈/.test(text);
    }, 10000);

    await driver.executeScript("document.getElementById('outputBox').textContent='Selenium output';");
    await driver.findElement(By.id('importBlogBtn')).click();
    await driver.wait(until.elementLocated(By.css('#moImportBlog.open')), 10000);

    console.log('Selenium Ai.html smoke passed');
  } finally {
    await driver.quit();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
