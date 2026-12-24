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
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 2).map((n) => ({ html: n.html.slice(0, 150), msg: (n.any[0]?.message || n.all[0]?.message || '').slice(0, 150) })) }));
  });
  console.log('=====', label, 'violations:', res.length);
  for (const v of res) { console.log(' -', v.id, v.impact, 'x' + v.n); v.sample.forEach((s) => console.log('     ', s.html, '|', s.msg)); }
};
const getState = () => page.evaluate(() => { const s = window.__dpState; const p = s.puzzles[s.puzzleIndex]; return { phase: s.phase, idx: s.puzzleIndex, solution: p ? p.solution : null }; });
const waitPhase = async (pred, ms = 12000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await getState(); if (s && pred(s)) return s; await page.waitForTimeout(100); } throw new Error('timeout'); };
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.locator('.invite-puzzle .invite-actions .btn-ink').click();
await page.waitForTimeout(250);
await page.locator('#player-name').fill('Ana');
await page.getByRole('button', { name: 'Play solo' }).click();
await page.waitForTimeout(300);
await run('puzzle menu');
await waitPhase((x) => x.phase === 'countdown', 5000);
await run('puzzle countdown');
await waitPhase((x) => x.phase === 'solving', 6000);
// select a tray piece
await page.locator('.tray-piece').first().click();
await page.waitForTimeout(150);
await run('puzzle solving + selected');
await page.screenshot({ path: 'shots/pz-selected.png' });
await page.keyboard.press('Escape');
await page.waitForTimeout(100);
// solve all 5
for (let i = 0; i < 10; i++) {
  const st = await getState();
  for (const sol of st.solution) {
    const tray = page.locator(`.tray-piece[data-piece="${sol.piece}"]`);
    if (!(await tray.getAttribute('class')).includes('sel')) await tray.click();
    for (let t = 0; t < 14; t++) { const o = Number(await tray.getAttribute('data-orient')); if (o === sol.orient) break; if (t === 4) { await page.keyboard.press('f'); await page.waitForTimeout(50); continue; } await page.keyboard.press('r'); await page.waitForTimeout(50); }
    await page.locator(`.pz-board [data-cell="${sol.anchor}"]`).click();
    await page.waitForTimeout(90);
  }
  console.log('puzzle', i, 'clicks done, state', JSON.stringify(await page.evaluate(() => ({ phase: window.__dpState.phase, idx: window.__dpState.puzzleIndex, placements: window.__dpState.placements }))).slice(0,200));
  const s2 = await waitPhase((x) => x.phase === 'solved', 6000);
  if (i === 0) await run('puzzle solved overlay');
  if (i < 9) { await waitPhase((x) => x.phase === 'countdown' && x.idx === i + 1, 9000); await waitPhase((x) => x.phase === 'solving' && x.idx === i + 1, 9000); }
}
await waitPhase((x) => x.phase === 'ended', 6000);
await page.waitForTimeout(300);
await run('puzzle results');
await browser.close();
