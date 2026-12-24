import { launch } from './pw.mjs';
import fs from 'node:fs';
const browser = await launch();
const svgFor = (maskable) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%">
  <rect width="64" height="64" ${maskable ? '' : 'rx="14"'} fill="#0E2A23"/>
  <g ${maskable ? 'transform="translate(32 32) scale(0.78) translate(-32 -32)"' : ''}>
    <circle cx="32" cy="33" r="21" fill="#EA5A36" stroke="#7A2410" stroke-width="2.5"/>
    <circle cx="32" cy="33" r="16.5" fill="none" stroke="#F3E7CE" stroke-opacity=".5" stroke-width="1.5"/>
    <path d="M26 23.5h7.5V44h-5.5V28.5H26z" fill="#1C0E07"/>
    <rect x="30" y="20" width="10" height="4" rx="1.5" fill="#1C0E07"/>
  </g>
  ${maskable ? '' : '<rect x="1" y="1" width="62" height="62" rx="13.5" fill="none" stroke="rgba(243,231,206,.14)" stroke-width="1.5"/>'}
</svg>`;
const page = await browser.newPage();
for (const [name, size, maskable] of [['icon-192.png', 192, false], ['icon-512.png', 512, true], ['icon-180.png', 180, false], ['icon-512-any.png', 512, false]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;width:${size}px;height:${size}px;overflow:hidden">${svgFor(maskable)}</body></html>`);
  await page.waitForTimeout(60);
  await page.screenshot({ path: `public/${name}`, omitBackground: true });
  console.log('wrote', name, size);
}
// fix manifest to use the any-purpose icon for "any"
const mf = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8'));
mf.icons = [
  { src: './icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: './icon-512-any.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: './icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];
fs.writeFileSync('public/manifest.webmanifest', JSON.stringify(mf, null, 2));
await browser.close();
