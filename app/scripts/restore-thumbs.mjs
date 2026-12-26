import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const jsonPath = path.join(scriptDir, 'thumbs-base64.json');
const outDir = path.resolve(scriptDir, '..', 'public', '3d-thumbs');

const raw = fs.readFileSync(jsonPath, 'utf8').trim();
if (!raw) {
  throw new Error(`thumbs-base64.json is empty: ${jsonPath}`);
}

const data = JSON.parse(raw);
if (!data || typeof data !== 'object' || Array.isArray(data)) {
  throw new Error('thumbs-base64.json must be a JSON object mapping filename to base64 string');
}

const entries = Object.entries(data);
if (entries.length === 0) {
  throw new Error('thumbs-base64.json contains 0 files');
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
