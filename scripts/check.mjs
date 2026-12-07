// SPDX-License-Identifier: GPL-3.0-only
// Syntax-checks the app and every tool module before a build.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = ['app/core.js', ...fs.readdirSync(path.join(root, 'app/tools')).filter((f) => f.endsWith('.js')).map((f) => 'app/tools/' + f)];
const INVISIBLE = new RegExp('[\\u2028\\u2029\\u200B-\\u200D\\uFEFF]');
let bad = 0;
for (const f of files) {
  const code = fs.readFileSync(path.join(root, f), 'utf8');
  if (INVISIBLE.test(code)) { console.error(`${f}: contains invisible Unicode characters; run python3 scripts/escape-invisible.py ${f}`); bad++; }
  try { new vm.Script(code, { filename: f }); } catch (e) { console.error(`${f}: ${e.message}`); bad++; }
}
if (bad) process.exit(1);
console.log(`OK: ${files.length} files`);
