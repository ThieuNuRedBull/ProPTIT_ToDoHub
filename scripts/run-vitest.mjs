import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Chuẩn hóa ký tự ổ đĩa trên Windows (ví dụ d:\ -> D:\) để tránh lỗi Vite nạp trùng 2 bản sao vitest
const normalizedRoot = fs.realpathSync.native(process.cwd());
const vitestEntry = path.join(normalizedRoot, 'node_modules', 'vitest', 'vitest.mjs');
const args = process.argv.slice(2);

const result = spawnSync(process.execPath, [vitestEntry, ...args], {
  cwd: normalizedRoot,
  stdio: 'inherit',
  env: process.env,
});

process.exit(result.status ?? 1);
