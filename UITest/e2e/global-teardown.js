'use strict';
const fs = require('fs');
const path = require('path');

module.exports = async () => {
  try { fs.unlinkSync(path.join(__dirname, '.auth.json')); } catch {}
  // webServer 由 Playwright 负责停止；临时数据库尽力删除（被占用时忽略）
  try { if (process.env.E2E_DB_PATH) fs.unlinkSync(process.env.E2E_DB_PATH); } catch {}
};
