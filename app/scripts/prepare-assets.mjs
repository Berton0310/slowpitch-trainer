import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');
const clipsDir = path.join(appRoot, 'public', '3d', 'clips');
const thumbsDir = path.join(appRoot, 'public', '3d-thumbs');
const REPO_URL = 'https://github.com/cihataykas/talktofit-3d-exercises';
const EXPECTED_THUMBS = 46;

function hasClips() {
  if (!fs.existsSync(clipsDir)) return false;
  return fs.readdirSync(clipsDir).length > 0;
}

function countThumbWebps() {
  if (!fs.existsSync(thumbsDir)) return 0;
  return fs.readdirSync(thumbsDir).filter((name) => name.endsWith('.webp')).length;
}

function run(cmd, args, options = {}) {
  execFileSync(cmd, args, {
    cwd: appRoot,
    stdio: 'inherit',
    ...options,
  });
}

function main() {
  const clipsReady = hasClips();
  const thumbCount = countThumbWebps();

  if (clipsReady && thumbCount === EXPECTED_THUMBS) {
    console.log(
      `[prepare-assets] Assets already present (clips non-empty, ${thumbCount} webp thumbs); skipping.`,
    );
    return;
  }

  console.log(
    `[prepare-assets] Missing assets (clipsReady=${clipsReady}, webpThumbs=${thumbCount}/${EXPECTED_THUMBS}). Fetching...`,
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ttf-lib-'));
  try {
    run('git', ['clone', '--filter=blob:none', '--no-checkout', REPO_URL, tmpDir]);
    run('git', ['-C', tmpDir, 'checkout', 'HEAD', '--', 'data/catalog.json']);
    run(process.execPath, [path.join(__dirname, 'fetch-3d-subset.mjs')], {
      env: { ...process.env, TTF_LIB_DIR: tmpDir },
    });
    run(process.execPath, [path.join(__dirname, 'restore-thumbs.mjs')]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
