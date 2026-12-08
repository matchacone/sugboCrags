/**
 * Renders assets/icons/source/*.svg to the PNGs Expo and the Play Store need.
 * Run: npm run build:icons
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { deflateSync } from 'node:zlib';

import { Resvg } from '@resvg/resvg-js';

const ROOT = join(__dirname, '..');
const SOURCE = join(ROOT, 'assets/icons/source');
const INTER_BLACK = join(ROOT, 'node_modules/@expo-google-fonts/inter/900Black/Inter_900Black.ttf');
const CANVAS = '#0A0A0A';

type Job = {
  /** Source SVG in assets/icons/source, or null for a solid canvas fill. */
  svg: string | null;
  out: string;
  width: number;
  height?: number;
  /** Opaque jobs are flattened onto the canvas colour and written without an alpha channel. */
  opaque: boolean;
};

const jobs: Job[] = [
  { svg: 'icon.svg', out: 'assets/icons/icon.png', width: 1024, opaque: true },
  { svg: 'adaptive-foreground.svg', out: 'assets/icons/android-icon-foreground.png', width: 1024, opaque: false },
  { svg: null, out: 'assets/icons/android-icon-background.png', width: 1024, opaque: true },
  { svg: 'monochrome.svg', out: 'assets/icons/android-icon-monochrome.png', width: 1024, opaque: false },
  { svg: 'splash.svg', out: 'assets/icons/splash-icon.png', width: 1024, opaque: false },
  { svg: 'icon.svg', out: 'assets/icons/favicon.png', width: 48, opaque: true },
  { svg: 'icon.svg', out: 'assets/store/play-icon-512.png', width: 512, opaque: true },
  { svg: 'feature-graphic.svg', out: 'assets/store/feature-graphic.png', width: 1024, height: 500, opaque: true },
];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (const byte of data) c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const head = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, tail]);
}

/** Encodes RGBA pixels as a 24-bit RGB PNG (no alpha channel). */
function encodeRgbPng(rgba: Uint8Array, width: number, height: number): Buffer {
  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * 4;
      const dst = y * stride + 1 + x * 3;
      raw[dst] = rgba[src]!;
      raw[dst + 1] = rgba[src + 1]!;
      raw[dst + 2] = rgba[src + 2]!;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function render(job: Job): Buffer {
  const height = job.height ?? job.width;
  const svg =
    job.svg === null
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="${job.width}" height="${height}"><rect width="100%" height="100%" fill="${CANVAS}"/></svg>`
      : readFileSync(join(SOURCE, job.svg), 'utf8');
  const image = new Resvg(svg, {
    fitTo: { mode: 'width', value: job.width },
    background: job.opaque ? CANVAS : undefined,
    font: { fontFiles: [INTER_BLACK], loadSystemFonts: false, defaultFontFamily: 'Inter' },
  }).render();
  if (image.width !== job.width || image.height !== height) {
    throw new Error(`${job.out}: expected ${job.width}x${height}, got ${image.width}x${image.height}`);
  }
  return job.opaque ? encodeRgbPng(image.pixels, image.width, image.height) : image.asPng();
}

for (const job of jobs) {
  const target = join(ROOT, job.out);
  mkdirSync(dirname(target), { recursive: true });
  const png = render(job);
  writeFileSync(target, png);
  console.log(`${job.out}  ${job.width}x${job.height ?? job.width}  ${job.opaque ? 'RGB' : 'RGBA'}  ${(png.length / 1024).toFixed(1)} KB`);
}
