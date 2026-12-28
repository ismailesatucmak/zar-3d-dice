// Renders assets/icon.svg into every icon size the app needs.
//   node scripts/make-icons.mjs                → public/icons/* and public/favicon.svg
//   node scripts/make-icons.mjs --android <res> → Android launcher mipmaps into <res>
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const SOURCE = 'assets/icon.svg';
const BACKGROUND = '#14100d';
const svg = readFileSync(SOURCE);

const render = (size) => sharp(svg, { density: Math.ceil((72 * size) / 512) * 2 }).resize(size, size);

/** Full-bleed background with the artwork scaled to `safe` (0–1) of the width, for masked icons. */
function padded(size, safe) {
  const text = svg.toString('utf8');
  const bgEnd = text.indexOf('/>', text.indexOf('<rect')) + 2;
  const scaled =
    text.slice(0, bgEnd) +
    `<g transform="translate(256 256) scale(${safe}) translate(-256 -256)">` +
    text.slice(bgEnd).replace('</svg>', '</g></svg>');
  return sharp(Buffer.from(scaled), { density: Math.ceil((72 * size) / 512) * 2 }).resize(size, size).png();
}

async function web() {
  mkdirSync('public/icons', { recursive: true });
  await render(192).png().toFile('public/icons/icon-192.png');
  await render(512).png().toFile('public/icons/icon-512.png');
  await padded(512, 0.8).toFile('public/icons/maskable-512.png');
  await render(180).png().toFile('public/icons/apple-touch-180.png');
  copyFileSync(SOURCE, 'public/favicon.svg');
  return ['icon-192', 'icon-512', 'maskable-512', 'apple-touch-180'].map((n) => `public/icons/${n}.png`);
}

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

async function android(res) {
  const written = [];
  for (const [name, scale] of Object.entries(DENSITIES)) {
    const dir = join(res, `mipmap-${name}`);
    mkdirSync(dir, { recursive: true });
    const legacy = Math.round(48 * scale);
    for (const file of ['ic_launcher.png', 'ic_launcher_round.png']) {
      await render(legacy).png().toFile(join(dir, file));
      written.push(join(dir, file));
    }
    // Adaptive icon foreground: 108dp canvas, artwork inside the 66dp safe zone.
    const fg = Math.round(108 * scale);
    await padded(fg, 66 / 108).toFile(join(dir, 'ic_launcher_foreground.png'));
    written.push(join(dir, 'ic_launcher_foreground.png'));
  }
  // Launch screens: replace Capacitor's default splash art, keeping each file's size.
  for (const dir of readdirSync(res).filter((d) => d.startsWith('drawable'))) {
    const file = join(res, dir, 'splash.png');
    if (!existsSync(file)) continue;
    const { width, height } = await sharp(file).metadata();
    const size = Math.round(Math.min(width, height) * 0.35);
    const art = await render(size).png().toBuffer();
    const out = await sharp({ create: { width, height, channels: 4, background: BACKGROUND } })
      .composite([{ input: art, gravity: 'center' }])
      .png()
      .toBuffer();
    writeFileSync(file, out);
    written.push(file);
  }
  return written;
}

const args = process.argv.slice(2);
const files = args[0] === '--android' ? await android(args[1]) : await web();
for (const f of files) {
  const { width, height } = await sharp(f).metadata();
  process.stdout.write(`${f} ${width}x${height}\n`);
}
