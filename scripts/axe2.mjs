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
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 3).map((n) => ({ html: n.html.slice(0, 150), msg: (n.any[0]?.message || n.all[0]?.message || '').slice(0, 150) })) }));
  });
  console.log('=====', label, 'violations:', res.length);
  for (const v of res) { console.log(' -', v.id, v.impact, 'x' + v.n); v.sample.forEach((s) => console.log('     ', s.html, '|', s.msg)); }
};
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
await page.locator('.invite-virus .invite-sub-actions .btn-line').click();
await page.waitForTimeout(250);
await run('virus local lobby');
await page.locator('#local-host-name').fill('Ana');
await page.locator('#local-host-name').blur();
for (const nm of ['Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal']) {
  await page.locator('#add-seat-name').fill(nm);
  await page.getByRole('button', { name: 'Add seat' }).click();
  await page.waitForTimeout(30);
}
await page.getByRole('button', { name: 'Deal the roles' }).click();
await page.waitForTimeout(250);
await run('reveal hand');
await page.locator('.reveal-hand .btn-v').click();
await page.locator('.gate .btn-brass').click();
await page.locator('.rolecard .hold-btn').waitFor();
await run('reveal cover');
await page.locator('.rolecard .hold-btn').focus();
await page.keyboard.press('Enter');
await page.waitForTimeout(150);
await run('reveal role');
for (let i = 0; i < 8; i++) {
  if (i > 0) {
    await page.locator('.reveal-hand .btn-v').click();
    await page.locator('.gate .btn-brass').click();
    await page.locator('.rolecard .hold-btn').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(60);
  }
  await page.getByRole('button', { name: /I.m ready, hide my role/ }).click();
  await page.waitForTimeout(60);
}
await page.waitForTimeout(400);
await run('virus round public');
await page.getByRole('button', { name: /Open my seat/ }).click();
await page.waitForTimeout(200);
await run('seat picker sheet');
await page.locator('.sheet .target-row').first().click();
await page.locator('.gate .btn-brass').click();
await page.locator('.seatcard').waitFor();
await page.waitForTimeout(150);
await run('seat card');
const choose = page.locator('.seatcard .move .btn-ink').first();
if (await choose.count()) {
  await choose.click();
  await page.waitForTimeout(200);
  await run('target picker sheet');
  await page.locator('.sheet .iconbtn').click();
}
await browser.close();
