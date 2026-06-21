'use strict';
// 启动一个隔离的测试服务器实例：
//  - 随机端口（PORT），避免与真实服务/其它测试文件冲突
//  - 临时 sqlite 数据库（DB_PATH 指向系统临时目录），绝不污染项目的 database.sqlite
//  - 等待服务器初始化完成（监听到 stdout 的就绪标记）后才返回
// 依赖：仅用 Node 内置 child_process / fs / os / path。

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..'); // .../prompt-app
const READY_MARKER = '数据初始化与迁移检查完成'; // server.js 初始化完成时打印
const START_TIMEOUT_MS = 25000;

async function startTestServer() {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const dbPath = path.join(os.tmpdir(), `zrh_uitest_${process.pid}_${Date.now()}_${Math.floor(Math.random() * 1e6)}.sqlite`);
  try { fs.unlinkSync(dbPath); } catch {}

  const env = Object.assign({}, process.env, {
    PORT: String(port),
    DB_PATH: dbPath,
    NODE_ENV: 'test',
  });

  const child = spawn(process.execPath, ['server.js'], {
    cwd: PROJECT_ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let output = '';
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('测试服务器启动超时\n--- 输出 ---\n' + output)), START_TIMEOUT_MS);
    const onData = (d) => {
      output += d.toString();
      if (output.includes(READY_MARKER)) { cleanup(); resolve(); }
    };
    const onExit = (code) => { cleanup(); reject(new Error('测试服务器提前退出 code=' + code + '\n--- 输出 ---\n' + output)); };
    function cleanup() {
      clearTimeout(timer);
      child.stdout.off('data', onData);
      child.stderr.off('data', onData);
      child.off('exit', onExit);
    }
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('exit', onExit);
  });

  const baseUrl = `http://127.0.0.1:${port}`;

  async function stop() {
    await new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      child.on('exit', finish);
      try { child.kill('SIGTERM'); } catch {}
      setTimeout(() => { try { child.kill('SIGKILL'); } catch {} finish(); }, 2500);
    });
    try { fs.unlinkSync(dbPath); } catch {}
  }

  return { baseUrl, port, dbPath, stop };
}

module.exports = { startTestServer };
