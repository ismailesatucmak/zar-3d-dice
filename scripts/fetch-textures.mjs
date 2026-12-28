// Downloads CC0 surface textures from ambientCG, shrinks them for mobile and writes them to public/textures.
// Run once with `npm run textures`; the results are committed, so the app never fetches anything at runtime.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

/** surface id → ambientCG asset id. `colorMap: false` keeps only the normal map (tinted surfaces). */
const ASSETS = [
  { id: 'kece', asset: 'Fabric034', colorMap: false },
  { id: 'ahsap', asset: 'Wood051', colorMap: true },
  { id: 'tas', asset: 'Rock030', colorMap: true },
  { id: 'deri', asset: 'Leather030', colorMap: true },
  { id: 'parsomen', asset: 'Paper003', colorMap: true },
];
const SIZE = 512;
const OUT = 'public/textures';

async function download(asset, dir) {
  const res = await fetch(`https://ambientcg.com/get?file=${asset}_1K-JPG.zip`, {
    headers: { 'User-Agent': 'texture-fetch-script' },
  });
  if (!res.ok) throw new Error(`${asset}: HTTP ${res.status}`);
  const zip = join(dir, `${asset}.zip`);
  writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
  const extractTo = join(dir, asset);
  mkdirSync(extractTo);
  // bsdtar reads zip files; on Windows use the system copy, not Git Bash's GNU tar.
  const tar = process.platform === 'win32' ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'bsdtar';
  execFileSync(tar, ['-xf', zip, '-C', extractTo]);
  return extractTo;
}

function pick(dir, suffix) {
  const file = readdirSync(dir).find((f) => f.endsWith(suffix));
  if (!file) throw new Error(`${dir}: no *${suffix}`);
  return join(dir, file);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), 'zar-textures-'));
  try {
    for (const { id, asset, colorMap } of ASSETS) {
      const dir = await download(asset, work);
      const maps = [['normal', '_NormalGL.jpg']];
      if (colorMap) maps.unshift(['color', '_Color.jpg']);
      for (const [kind, suffix] of maps) {
        await sharp(pick(dir, suffix)).resize(SIZE, SIZE).jpeg({ quality: 80, mozjpeg: true }).toFile(join(OUT, `${id}-${kind}.jpg`));
      }
      process.stdout.write(`${id} ← ${asset}\n`);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

main().catch((e) => {
  process.stderr.write(`${e.stack ?? e}\n`);
  process.exit(1);
});
