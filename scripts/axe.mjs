import { launch, BASE } from './pw.mjs';
import fs from 'node:fs';
const axeSource = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const run = async (label) => {
  await page.evaluate(axeSource);
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 3).map((n) => ({ html: n.html.slice(0, 140), msg: (n.any[0]?.message || n.all[0]?.message || '').slice(0, 140) })) }));
  });
  console.log('=====', label, 'violations:', res.length);
  for (const v of res) { console.log(' -', v.id, v.impact, 'x' + v.n); v.sample.forEach((s) => console.log('     ', s.html, '|', s.msg)); }
};
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await run('home');
await page.locator('.home-top .btn').click();
await page.waitForTimeout(300);
await run('rulebook');
await page.locator('.rb-bar .iconbtn').click();
await page.locator('.invite-virus .invite-actions .btn-v').click();
await page.waitForTimeout(300);
await run('virus menu');
await page.locator('#player-name').fill('Ana');
await page.getByRole('button', { name: 'Open a room' }).click();
await page.locator('.roomcode-letters').waitFor({ timeout: 15000 });
await page.waitForTimeout(600);
await run('virus lobby');
await browser.close();
