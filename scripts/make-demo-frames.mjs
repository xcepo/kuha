// Renders the demo frame PNGs (transparent photo windows) with the preinstalled Chromium.
// Slot sizes mirror src/lib/kiosk/layouts.ts. Usage: node scripts/make-demo-frames.mjs
import { chromium } from 'playwright';

const strip = { w: 600, h: 1800, slots: [30, 410, 790, 1170].map((y) => [30, y, 540, 360]) };
const grid = { w: 1200, h: 1800, slots: [60, 790].flatMap((y) => [60, 615].map((x) => [x, y, 525, 700])) };
const single = { w: 1200, h: 1800, slots: [[60, 60, 1080, 1440]] };

const frames = [
  { file: 'sunset-strip', l: strip, bg: ['#ff7e5f', '#feb47b'], title: 'Kuha!', sub: 'Demo Studio', size: 72 },
  { file: 'barkada-grid', l: grid, bg: ['#43cea2', '#185a9d'], title: 'Barkada Goals', sub: 'Demo Studio', size: 96 },
  { file: 'polaroid', l: single, bg: ['#fdfbfb', '#ebedee'], title: 'Smile!', sub: 'Demo Studio', size: 110, dark: true },
];

const browser = await chromium.launch();
for (const f of frames) {
  const { w, h, slots } = f.l;
  const holes = slots.map(([x, y, sw, sh]) => `M${x} ${y}h${sw}v${sh}h${-sw}z`).join('');
  const footerY = Math.max(...slots.map(([, y, , sh]) => y + sh));
  const mid = footerY + (h - footerY) / 2;
  const ink = f.dark ? '#333' : '#fff';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${f.bg[0]}"/><stop offset="1" stop-color="${f.bg[1]}"/></linearGradient></defs>
    <path fill="url(#g)" fill-rule="evenodd" d="M0 0h${w}v${h}H0z${holes}"/>
    <text x="${w / 2}" y="${mid}" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${f.size}" fill="${ink}">${f.title}</text>
    <text x="${w / 2}" y="${mid + f.size * 0.75}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${f.size * 0.4}" fill="${ink}" opacity="0.8">${f.sub}</text>
  </svg>`;
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await page.screenshot({ path: `public/demo-frames/${f.file}.png`, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
  await page.close();
}
await browser.close();
console.log('demo frames written');
