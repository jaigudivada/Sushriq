import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];

// 1. Validate JSON config files
const jsonFiles = ['package.json', 'tsconfig.json', 'vercel.json', 'config/grounding.json', 'config/price-targets.json'];
for (const rel of jsonFiles) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  try {
    const raw = fs.readFileSync(full, 'utf8');
    const clean = rel === 'tsconfig.json' ? raw.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '') : raw;
    JSON.parse(clean);
  } catch (err) {
    errors.push(`Invalid JSON in ${rel}: ${err.message}`);
  }
}

// 2. Scan source files for accidental secrets or logging of raw uploaded documents
function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = [
  ...walk(path.join(ROOT, 'src')),
  ...walk(path.join(ROOT, 'api')),
  ...walk(path.join(ROOT, 'server')),
  ...walk(path.join(ROOT, 'scripts')),
];

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const content = fs.readFileSync(file, 'utf8');
  if (/(?:tvly-[A-Za-z0-9_-]{12,}|gsk_[A-Za-z0-9]{12,})/.test(content)) {
    errors.push(`Potential secret token found in ${rel}`);
  }
  if (/console\.(?:log|info|warn|error)\([^)]*base64Data/.test(content)) {
    errors.push(`Privacy violation: logging base64Data in ${rel}`);
  }
}

if (errors.length > 0) {
  console.error('Lint check FAILED:');
  errors.forEach((e) => console.error('  -', e));
  process.exit(1);
}
console.log(`Lint check PASSED (${files.length} source files scanned, ${jsonFiles.length} configs verified).`);
