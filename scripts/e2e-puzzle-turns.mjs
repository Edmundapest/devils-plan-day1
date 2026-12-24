import { launch, BASE } from './pw.mjs';
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text()); } });
const log = (...a) => console.log(...a);
const getState = () => page.evaluate(() => { const s = window.__dpState; return { phase: s.phase, idx: s.puzzleIndex, activeSeat: s.activeSeat, mode: s.mode, paused: s.pausedRemainingMs, puzzleEndsAt: s.puzzleEndsAt, turnEndsAt: s.turnEndsAt, now: Date.now(), players: s.players.map((p) => ({ name: p.name, connected: p.connected, solved: p.solved })) }; });
const waitPhase = async (pred, ms = 15000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const s = await getState(); if (pred(s)) return s; await page.waitForTimeout(80); }
  throw new Error('waitPhase timeout: ' + JSON.stringify(await getState()));
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(700);
await page.locator('.invite-puzzle .invite-sub-actions .btn-line').click();
await page.waitForTimeout(250);
await page.locator('#local-host-name').fill('Ana');
await page.locator('#local-host-name').blur();
for (const nm of ['Bo', 'Cy']) {
  await page.locator('#add-seat-name').fill(nm);
  await page.getByRole('button', { name: 'Add seat' }).click();
  await page.waitForTimeout(80);
}
await page.getByRole('button', { name: '6 seconds' }).click();
await page.getByRole('button', { name: 'Start the match' }).click();
let s = await waitPhase((x) => x.phase === 'solving', 8000);
log('solving: active', s.players[s.activeSeat].name, 'turnMs left', s.turnEndsAt - s.now, 'mode', s.mode);
log('turnbar:', (await page.locator('.turnbar').textContent()).replace(/\s+/g, ' ').slice(0, 120));
// lock window near the end of the turn
await page.waitForTimeout(Math.max(0, (s.turnEndsAt - 1000) - Date.now()));
const turnTxt = (await page.locator('.turnbar').textContent()).replace(/\s+/g, ' ');
log('last 1s of turn:', turnTxt.slice(0, 100), '| tray disabled:', await page.locator('.tray-piece').first().isDisabled());
s = await waitPhase((x) => x.phase === 'handoff', 5000);
log('handoff: active', s.players[s.activeSeat].name, 'pausedMs', Math.round(s.paused), 'puzzleEndsAt', s.puzzleEndsAt, 'overlay:', (await page.locator('.pz-overlay').textContent()).replace(/\s+/g, ' ').slice(0, 130));
const stPaused = await getState();
await page.waitForTimeout(1200);
const stPaused2 = await getState();
log('still paused after 1.2s:', stPaused2.phase, stPaused2.paused === stPaused.paused, 'clock label', await page.locator('.pz-clock-label').textContent(), 'clock', await page.locator('.pz-clock').textContent());
await page.getByRole('button', { name: /I.m Bo, start my turn/ }).click();
await page.waitForTimeout(150);
s = await getState();
log('resumed: phase', s.phase, 'active', s.players[s.activeSeat].name, 'turnLeft', s.turnEndsAt - Date.now(), 'puzzleLeft', Math.round((s.puzzleEndsAt - Date.now()) / 1000));
log('turnbar:', (await page.locator('.turnbar').textContent()).replace(/\s+/g, ' ').slice(0, 120));
// let Bo's turn expire -> Cy
s = await waitPhase((x) => x.phase === 'handoff' && x.players[x.activeSeat].name === 'Cy', 9000);
log('second handoff to', s.players[s.activeSeat].name, '| overlay:', (await page.locator('.pz-overlay h3').textContent()));
log('errors:', errors.length, errors.slice(0, 3));
await browser.close();
