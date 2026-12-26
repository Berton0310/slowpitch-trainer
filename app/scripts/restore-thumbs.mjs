import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const jsonFiles = [
  'thumbs-base64-1.json',
  'thumbs-base64-2.json',
  'thumbs-base64-3.json',
  'thumbs-base64-4.json',
  'thumbs-base64-5.json',
  'thumbs-base64-6.json',
  'thumbs-base64-7.json',
];
const outDir = path.resolve(scriptDir, '..', 'public', '3d-thumbs');

const data = {};
for (const file of jsonFiles) {
  const jsonPath = path.join(scriptDir, file);
  const raw = fs.readFileSync(jsonPath, 'utf8').trim();
  if (!raw) {
    throw new Error(`${file} is empty: ${jsonPath}`);
  }

  const chunk = JSON.parse(raw);
  if (!chunk || typeof chunk !== 'object' || Array.isArray(chunk)) {
    throw new Error(`${file} must be a JSON object mapping filename to base64 string`);
  }

  Object.assign(data, chunk);
}

const entries = Object.entries(data);
if (entries.length === 0) {
  throw new Error('thumbs-base64 files contain 0 files');
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

let totalBytes = 0;
for (const [name, b64] of entries) {
  const buf = Buffer.from(b64, 'base64');
  fs.writeFileSync(path.join(outDir, name), buf);
  totalBytes += buf.length;
}

console.log(`Restored ${entries.length} thumbnails (${totalBytes} bytes) to ${outDir}`);
