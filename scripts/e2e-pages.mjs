import { launch, BASE } from './pw.mjs';
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text()); } });
const log = (...a) => console.log(...a);
const overflow = async (label) => {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const bad = [];
    document.querySelectorAll('body *').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') return;
      if (b.right > vw + 1.5) bad.push(el.tagName + '.' + String(el.className).slice(0, 34) + ' r=' + Math.round(b.right));
    });
    return { sw: document.documentElement.scrollWidth, vw, bad: bad.slice(0, 4) };
  });
  if (r.sw > r.vw + 1 || r.bad.length) log('!! OVERFLOW', label, JSON.stringify(r));
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(800);
log('home: season cards', await page.locator('.season-card').count(), '| day rows', await page.locator('.day-row').count(), '| h1', await page.locator('h1').textContent());
await overflow('home');

const routes = [];
for (let s = 1; s <= 3; s++) {
  routes.push([`#/s${s}`, `.day-ticket`]);
  for (let d = 1; d <= 7; d++) routes.push([`#/s${s}/day${d}`, `.chapter`]);
}
let totalChapters = 0;
for (const [hash, sel] of routes) {
  await page.goto(BASE + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(180);
  const n = await page.locator(sel).count();
  totalChapters += hash.includes('/day') ? n : 0;
  if (hash.includes('/day')) await overflow(hash);
  if (hash.endsWith('/s1')) log('season 1 page: tickets', n, '| title', await page.locator('.season-head-text h1, .topbar-title').first().textContent());
  if (n === 0) log('!! EMPTY', hash);
}
log('all day pages rendered; total game chapters:', totalChapters);
await page.goto(BASE + '#/about', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(200);
log('about: playable rows', await page.locator('.about-game').count(), '| rules-only chips', await page.locator('.about-chip').count());
await overflow('about');
log('errors:', errors.length, errors.slice(0, 4));
await browser.close();
