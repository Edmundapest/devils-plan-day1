import { launch, BASE } from './pw.mjs';
import fs from 'node:fs';
const axeSource = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const browser = await launch();
const errors = [];
const open = async (vp, hash) => {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1, isMobile: vp.w < 500, hasTouch: vp.w < 500 });
  await ctx.addInitScript(() => {
    try {
      if (!localStorage.getItem('dpd1-name')) localStorage.setItem('dpd1-name', 'Ana');
    } catch {}
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => {
    errors.push(hash + ': ' + e.message);
    console.log('[pageerror]', hash, e.message);
  });
  await page.goto(BASE + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  return { ctx, page };
};
const overflow = async (page) => {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const bad = [];
    document.querySelectorAll('body *').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') return;
      if (b.right > vw + 1.5) bad.push(el.tagName + '.' + String(el.className).slice(0, 28));
    });
    return { sw: document.documentElement.scrollWidth, vw, bad: bad.slice(0, 4) };
  });
};
const axe = async (page) => {
  await page.evaluate(axeSource);
  return page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } });
    return r.violations.map((v) => `${v.id}(${v.impact}) x${v.nodes.length}: ${v.nodes[0].html.slice(0, 100)}`);
  });
};

// overflow across three widths
const hashes = ['#/', '#/s1', '#/s1/day2', '#/s2/day7', '#/s3/day1', '#/about', '#/s1/day7/nine-mens', '#/s2/day5/wall-go', '#/s2/day7/bagh-chal'];
for (const vp of [{ w: 360, h: 640 }, { w: 1280, h: 800 }]) {
  for (const h of hashes) {
    const { ctx, page } = await open(vp, h);
    const r = await overflow(page);
    if (r.sw > r.vw + 1 || r.bad.length) console.log('!! OVERFLOW', vp.w, h, JSON.stringify(r));
    await ctx.close();
  }
}
console.log('overflow sweep done');

// axe on key pages (mobile)
const axePages = ['#/', '#/s1', '#/s1/day1', '#/s1/day2', '#/s1/day7', '#/about', '#/s1/day7/nine-mens'];
for (const h of axePages) {
  const { ctx, page } = await open({ w: 390, h: 844 }, h);
  const v = await axe(page);
  console.log('axe', h, v.length ? v : 'clean');
  await ctx.close();
}

// axe inside a few games
{
  const { ctx, page } = await open({ w: 390, h: 844 }, '#/s1/day2/fragments');
  await page.getByRole('button', { name: 'Bring in the ward' }).click();
  await page.waitForTimeout(250);
  console.log('axe fragments-ward', (await axe(page)).length ? await axe(page) : 'clean');
  await page.getByRole('button', { name: /Hide the ward/ }).click();
  await page.waitForTimeout(250);
  console.log('axe fragments-quiz', (await axe(page)).length ? await axe(page) : 'clean');
  await ctx.close();
}
{
  const { ctx, page } = await open({ w: 390, h: 844 }, '#/s1/day4/scale');
  console.log('axe scale', (await axe(page)).length ? await axe(page) : 'clean');
  await ctx.close();
}
{
  const { ctx, page } = await open({ w: 390, h: 844 }, '#/s2/day5/wall-go');
  await page.getByRole('button', { name: 'Two players, one device' }).click();
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Start the duel' }).click();
  await page.waitForTimeout(300);
  console.log('axe wallgo', (await axe(page)).length ? await axe(page) : 'clean');
  await ctx.close();
}
{
  const { ctx, page } = await open({ w: 390, h: 844 }, '#/s2/day7/bagh-chal');
  await page.getByRole('button', { name: 'Two players, one device' }).click();
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Start the duel' }).click();
  await page.waitForTimeout(300);
  console.log('axe baghchal', (await axe(page)).length ? await axe(page) : 'clean');
  await ctx.close();
}
{
  const { ctx, page } = await open({ w: 390, h: 844 }, '#/s1/day7/nine-mens');
  await page.getByRole('button', { name: 'Two players, one device' }).click();
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Start the duel' }).click();
  await page.waitForTimeout(300);
  console.log('axe nmm', (await axe(page)).length ? await axe(page) : 'clean');
  await ctx.close();
}
console.log('errors:', errors.length, errors.slice(0, 5));
await browser.close();
