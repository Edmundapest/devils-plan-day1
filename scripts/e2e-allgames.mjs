import { launch, BASE } from './pw.mjs';
import fs from 'node:fs';

const cat = fs.readFileSync('src/catalog.ts', 'utf8');
const entries = [];
const re = /id: '([a-z0-9-]+)',\s*\n\s*season: (\d),\s*\n\s*day: (\d),/g;
let m;
while ((m = re.exec(cat))) entries.push({ id: m[1], season: Number(m[2]), day: Number(m[3]) });
console.log('catalog entries parsed:', entries.length);

const skip = new Set(['virus', 'puzzle', 'nine-mens', 'wall-go', 'wall-go-2', 'bagh-chal']);
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => {
  try {
    if (!localStorage.getItem('dpd1-name')) localStorage.setItem('dpd1-name', 'Ana');
  } catch {}
});
const page = await ctx.newPage();
let errors = [];
page.on('pageerror', (e) => {
  errors.push(e.message);
});
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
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
      if (b.right > vw + 1.5) bad.push(el.tagName + '.' + String(el.className).slice(0, 30));
    });
    return { sw: document.documentElement.scrollWidth, vw, bad: bad.slice(0, 3) };
  });
  if (r.sw > r.vw + 1 || r.bad.length) log('   !! OVERFLOW', label, JSON.stringify(r));
};

let bad = 0;
for (const en of entries) {
  if (skip.has(en.id)) continue;
  errors = [];
  const hash = `#/s${en.season}/day${en.day}/${en.id}`;
  await page.goto(BASE + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(260);
  const title = await page.locator('.topbar-title').first().textContent().catch(() => '???');
  // click the intro start button (last primary button inside the intro paper)
  const startBtn = page.locator('.paper .btn-ink.btn-lg, .paper .btn-v.btn-lg, .paper .paper .btn-lg').last();
  if (await startBtn.count()) {
    await startBtn.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(350);
  }
  // a few generic interactions: click up to 8 harmless enabled buttons inside papers
  for (let k = 0; k < 8; k++) {
    const clicked = await page.evaluate(() => {
      const skipText = /back|give up|reset|show a solution|new deal|clear|pass|skip|quit|end /i;
      const btns = [...document.querySelectorAll('.paper button:not([disabled]), .cta-dock button:not([disabled])')].filter((b) => {
        const t = (b.textContent || '').trim();
        return t && !skipText.test(t) && !b.classList.contains('btn-line-felt');
      });
      // prefer primary or option buttons
      const pick = btns.find((b) => /btn-v|btn-ink|m-pick|m-opt|ro-card|hl-card|eq-tile/.test(b.className)) || btns[0];
      if (!pick) return false;
      pick.click();
      return true;
    });
    if (!clicked) break;
    await page.waitForTimeout(160);
  }
  await page.waitForTimeout(120);
  await overflow(en.id);
  const status = errors.length ? 'ERRORS: ' + errors.slice(0, 2).join(' | ').slice(0, 220) : 'ok';
  if (errors.length) bad++;
  log(`${en.id.padEnd(24)} → ${title.padEnd(26)} ${status}`);
}
log('games with errors:', bad);
await browser.close();
