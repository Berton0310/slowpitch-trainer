import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('/tmp/pw-runner/node_modules/playwright-core');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');
const distDir = path.join(appRoot, 'dist');
const outDir = path.join(appRoot, 'public', '3d-thumbs');
const CHROME_PATH = '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.bin': 'application/octet-stream',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const safePath = reqPath === '/' ? '/index.html' : reqPath;
      const filePath = path.join(distDir, safePath);
      if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function main() {
  const exercises = JSON.parse(
    fs.readFileSync(path.join(appRoot, 'src', 'data', 'exercises.json'), 'utf8'),
  );
  fs.mkdirSync(outDir, { recursive: true });

  const { server, port } = await startServer();
  const baseUrl = `http://127.0.0.1:${port}/`;
  console.log(`Static server listening at ${baseUrl}`);

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });

  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1 });
  const page = await context.newPage();

  // Hide UI overlays inside stage while capturing thumbnails
  await page.addInitScript(() => {
    const style = document.createElement('style');
    style.textContent = `
      .ex3d-mode-pill, .ex3d-legend, .ex3d-grip { display: none !important; }
      .ex3d-stage { border: 0 !important; border-radius: 0 !important; }
    `;
    document.addEventListener('DOMContentLoaded', () => document.head.appendChild(style));
  });
  await page.route('**/3d-thumbs/*.webp', (route) => route.abort());

  let ok = 0;
  let failed = 0;
  const failures = [];

  for (let i = 0; i < exercises.length; i++) {
    const ex = exercises[i];
    const url = `${baseUrl}#/exercise/${ex.id}`;
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.ex3d-stage.is-ready .ex3d-canvas', { timeout: 25000 });
      // Ensure overlays are hidden even on hash navigation
      await page.evaluate(() => {
        if (!document.getElementById('thumb-hide-style')) {
          const s = document.createElement('style');
          s.id = 'thumb-hide-style';
          s.textContent = `
            .ex3d-mode-pill, .ex3d-legend, .ex3d-grip { display: none !important; }
            .ex3d-stage { border: 0 !important; border-radius: 0 !important; }
          `;
          document.head.appendChild(s);
        }
      });
      await page.waitForTimeout(220);

      // Capture real composited pixels of the stage via Playwright screenshot (bypasses preserveDrawingBuffer=false)
      const pngBuf = await page.locator('.ex3d-stage').screenshot({ type: 'png' });

      // Downscale & center-crop to crisp 160x160 WebP using an offscreen 2D canvas
      const pngB64 = pngBuf.toString('base64');
      const webpDataUrl = await page.evaluate(async (b64) => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + b64;
        await img.decode();
        const size = 160;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0e1015';
        ctx.fillRect(0, 0, size, size);
        // Crop central square region where the figure sits
        const srcSide = Math.min(img.width, img.height);
        const sx = (img.width - srcSide) / 2;
        const sy = (img.height - srcSide) / 2;
        ctx.drawImage(img, sx, sy, srcSide, srcSide, 0, 0, size, size);
        return c.toDataURL('image/webp', 0.88);
      }, pngB64);

      if (!webpDataUrl || !webpDataUrl.startsWith('data:image/webp;base64,')) {
        throw new Error('Failed to encode WebP thumbnail');
      }
      const outB64 = webpDataUrl.slice('data:image/webp;base64,'.length);
      fs.writeFileSync(path.join(outDir, `${ex.id}.webp`), Buffer.from(outB64, 'base64'));
      ok += 1;
      process.stdout.write(`[${i + 1}/${exercises.length}] OK ${ex.id}\n`);
    } catch (err) {
      failed += 1;
      failures.push({ id: ex.id, error: String(err) });
      process.stdout.write(`[${i + 1}/${exercises.length}] FAIL ${ex.id}: ${err.message}\n`);
    }
  }

  await browser.close();
  server.close();

  console.log(`\nDone rendering thumbnails: ${ok} OK, ${failed} FAIL`);
  if (failures.length) {
    console.log(failures);
    process.exitCode = 1;
  }
}

main();
