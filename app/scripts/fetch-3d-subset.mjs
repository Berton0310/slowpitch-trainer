import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(appRoot, '../..');
const libDir = process.env.TTF_LIB_DIR ?? path.join(repoRoot, '3d-lib');
const outDir = path.join(appRoot, 'public', '3d');
const sex = 'male';

function gitCheckout(paths) {
  const unique = [...new Set(paths)];
  if (!unique.length) return;
  const chunkSize = 40;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    execFileSync('git', ['-C', libDir, 'checkout', 'HEAD', '--', ...chunk], {
      stdio: 'inherit',
    });
  }
}

function readClipHeader(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.byteLength < 16 || buf.readUInt32BE(0) !== 0x54544631) {
    throw new Error(`Not a TTF1 clip: ${filePath}`);
  }
  const start = buf.readUInt32LE(4);
  const headerStr = buf.subarray(8, start).toString('utf8');
  return JSON.parse(headerStr);
}

function copyFile(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function main() {
  const exercises = JSON.parse(
    fs.readFileSync(path.join(appRoot, 'src', 'data', 'exercises.json'), 'utf8'),
  );
  const catalog = JSON.parse(
    fs.readFileSync(path.join(libDir, 'data', 'catalog.json'), 'utf8'),
  );
  const catalogById = new Map(catalog.map((c) => [c.id, c]));

  const slugs = [...new Set(exercises.map((e) => e.model3d))];
  console.log(`Found ${exercises.length} exercises, ${slugs.length} unique model3d slugs.`);

  // 1. Ensure clips & license files exist in 3d-lib
  const clipPaths = slugs.map((slug) => `data/clips/${slug}-${sex}.bin`);
  const licensePaths = ['LICENSE', 'PROVENANCE.md', 'data/equipment/gym3d-LICENSE.txt'];
  const skinPaths = [`data/skins/${sex}.jpg`];

  const missingClips = [...clipPaths, ...skinPaths, ...licensePaths].filter(
    (rel) => !fs.existsSync(path.join(libDir, rel)),
  );
  if (missingClips.length) {
    console.log(`Checking out ${missingClips.length} clip/skin/license files from 3d-lib...`);
    gitCheckout(missingClips);
  }

  // 2. Parse TTF1 headers to compute exact rig & equipment dependencies
  const rigs = new Set();
  const equipment = new Set();
  const manifest = {};

  for (const ex of exercises) {
    const slug = ex.model3d;
    const clipFile = path.join(libDir, `data/clips/${slug}-${sex}.bin`);
    const header = readClipHeader(clipFile);
    rigs.add(header.rig);
    const eqNames = [];
    if (header.prop) eqNames.push(header.prop);
    if (header.stationary) eqNames.push(header.stationary);
    for (const piece of header.pieces ?? []) eqNames.push(piece[0]);
    for (const r of header.rigid ?? []) eqNames.push(r);
    for (const name of eqNames) equipment.add(name);

    const cat = catalogById.get(slug);
    if (!cat) {
      throw new Error(`Slug "${slug}" (${ex.id}) not found in catalog.json`);
    }

    manifest[ex.id] = {
      id: ex.id,
      slug,
      rig: header.rig,
      fps: header.fps,
      hasGym3d: eqNames.some((n) => n.startsWith('gym-')),
      equipment: [...new Set(eqNames)],
      muscles: cat.muscles ?? [],
      mistakes: cat.mistakes ?? [],
      hasGuides: Object.keys(header.guides ?? {}),
    };
  }

  // 3. Checkout required rigs & equipment
  const sharedPaths = [];
  for (const r of rigs) {
    sharedPaths.push(`data/rigs/${r}.json`, `data/rigs/${r}.bin`);
  }
  for (const eq of equipment) {
    sharedPaths.push(`data/equipment/${eq}.json`, `data/equipment/${eq}.bin`);
  }
  const missingShared = sharedPaths.filter(
    (rel) => !fs.existsSync(path.join(libDir, rel)),
  );
  if (missingShared.length) {
    console.log(`Checking out ${missingShared.length} shared rig/equipment files...`);
    gitCheckout(missingShared);
  }

  // 4. Clean & copy subset into public/3d/
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  for (const rel of clipPaths) {
    copyFile(path.join(libDir, rel), path.join(outDir, rel.replace(/^data\//, '')));
  }
  for (const rel of skinPaths) {
    copyFile(path.join(libDir, rel), path.join(outDir, rel.replace(/^data\//, '')));
  }
  for (const rel of sharedPaths) {
    copyFile(path.join(libDir, rel), path.join(outDir, rel.replace(/^data\//, '')));
  }
  copyFile(path.join(libDir, 'LICENSE'), path.join(outDir, 'licenses', 'MIT-LICENSE.txt'));
  copyFile(path.join(libDir, 'PROVENANCE.md'), path.join(outDir, 'licenses', 'PROVENANCE.md'));
  copyFile(
    path.join(libDir, 'data/equipment/gym3d-LICENSE.txt'),
    path.join(outDir, 'licenses', 'gym3d-LICENSE.txt'),
  );

  // 5. Write whitelist manifest into src/data/model3d-manifest.json
  const manifestPath = path.join(appRoot, 'src', 'data', 'model3d-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  // 6. Measure total copied bytes
  function dirSize(dir) {
    let total = 0;
    let count = 0;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const sub = dirSize(full);
        total += sub.total;
        count += sub.count;
      } else {
        total += fs.statSync(full).size;
        count += 1;
      }
    }
    return { total, count };
  }

  const clipsSize = dirSize(path.join(outDir, 'clips'));
  const rigsSize = dirSize(path.join(outDir, 'rigs'));
  const eqSize = dirSize(path.join(outDir, 'equipment'));
  const skinsSize = dirSize(path.join(outDir, 'skins'));
  const totalSize = dirSize(outDir);

  console.log('\n=== 3D Subset Summary ===');
  console.log(`Clips:     ${clipsSize.count} files, ${(clipsSize.total / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Rigs:      ${rigsSize.count} files (${rigs.size} rigs), ${(rigsSize.total / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Equipment: ${eqSize.count} files (${equipment.size} items), ${(eqSize.total / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Skins:     ${skinsSize.count} files, ${(skinsSize.total / 1024 / 1024).toFixed(2)} MB`);
  console.log(`TOTAL:     ${totalSize.count} files, ${(totalSize.total / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Manifest:  ${manifestPath}`);
}

main();
