const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const scanRoot = path.join(root, 'frontend');
const extensions = new Set(['.html', '.js', '.css']);
const suspiciousPatterns = [
  /\uFFFD/,
  /鍥|鏂|绠|瑙嗗|鐧|棣|鈻|馃|脳|閫|宸|淇|瀵|鎼|璧|搴|缁|姣|鐩|澶|鍏/,
  /â€|Ã|ï¿½/,
];

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, files);
    } else if (extensions.has(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }
  return files;
}

const findings = [];

for (const file of walk(scanRoot)) {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (suspiciousPatterns.some((pattern) => pattern.test(line))) {
      findings.push({
        file: path.relative(root, file),
        line: index + 1,
        text: line.trim().slice(0, 160),
      });
    }
  });
}

if (findings.length) {
  console.error('Found suspicious UI text encoding:');
  findings.slice(0, 80).forEach((item) => {
    console.error(`${item.file}:${item.line} ${item.text}`);
  });
  if (findings.length > 80) {
    console.error(`...and ${findings.length - 80} more`);
  }
  process.exit(1);
}

console.log('UTF-8 UI text check passed.');
