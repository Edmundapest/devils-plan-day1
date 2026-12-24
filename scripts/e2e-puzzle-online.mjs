import { launch, BASE } from './pw.mjs';
const browser = await launch();
const errors = [];
const mk = async (name) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(name + ': ' + e.message); console.log(`[${name} pageerror]`, e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(name + ': ' + m.text()); console.log(`[${name} console.error]`, m.text()); } });
  return { ctx, page, name };
};
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const hostState = () => host.page.evaluate(() => { const s = window.__dpHostState; const p = s.puzzles[s.puzzleIndex]; return { phase: s.phase, idx: s.puzzleIndex, activeSeat: s.activeSeat, solution: p ? p.solution : null, players: s.players.map((x) => ({ name: x.name, solved: x.solved, connected: x.connected })), turnEndsAt: s.turnEndsAt, puzzleEndsAt: s.puzzleEndsAt }; });
const waitHost = async (pred, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await hostState(); if (pred(s)) return s; await host.page.waitForTimeout(80); } throw new Error('waitHost timeout ' + JSON.stringify(await hostState())); };
const placePiece = async (page, piece, orient, anchor) => {
  const tray = page.locator(`.tray-piece[data-piece="${piece}"]`);
  await tray.click();
  for (let tries = 0; tries < 14; tries++) {
    const o = Number(await tray.getAttribute('data-orient'));
    if (o === orient) break;
    if (tries === 4) { await page.keyboard.press('f'); await page.waitForTimeout(60); continue; }
    await page.keyboard.press('r');
    await page.waitForTimeout(60);
  }
  const o = Number(await tray.getAttribute('data-orient'));
  if (o !== orient) throw new Error(`orient mismatch got ${o} want ${orient}`);
  await page.locator(`.pz-board [data-cell="${anchor}"]`).click();
  await page.waitForTimeout(150);
};

const host = await mk('host');
await host.page.goto(BASE, { waitUntil: 'networkidle' });
await host.page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} });
await host.page.reload({ waitUntil: 'networkidle' });
await host.page.waitForTimeout(700);
await host.page.locator('.invite-puzzle .invite-actions .btn-ink').click();
await host.page.waitForTimeout(200);
await host.page.locator('#player-name').fill('HostP');
await host.page.getByRole('button', { name: 'Open a room' }).click();
await host.page.locator('.roomcode-letters').waitFor({ timeout: 15000 });
const code = (await host.page.locator('.roomcode-letters').textContent()).replace(/\s+/g, '');
log('room code', code);

const guest = await mk('guest');
await guest.page.goto(`${BASE}?room=${code}&game=puzzle`, { waitUntil: 'networkidle' });
await guest.page.waitForTimeout(400);
await guest.page.locator('#player-name').fill('GuestP');
await guest.page.locator('.join-row .btn').click();
await guest.page.locator('.lobby-seats').waitFor({ timeout: 20000 });
await host.page.waitForTimeout(800);
log('host seats:', (await host.page.locator('.seat-list .seat-row').count()), '| start enabled:', await host.page.getByRole('button', { name: 'Start the match' }).isEnabled());

await host.page.getByRole('button', { name: '9 seconds' }).click();
await host.page.getByRole('button', { name: 'Start the match' }).click();
await guest.page.locator('.pz-board').waitFor({ timeout: 10000 });
let s = await waitHost((x) => x.phase === 'solving', 8000);
log('solving: active', s.players[s.activeSeat].name);
log('host turnbar:', (await host.page.locator('.turnbar').textContent()).replace(/\s+/g, ' ').slice(0, 90));
log('guest turnbar:', (await guest.page.locator('.turnbar').textContent()).replace(/\s+/g, ' ').slice(0, 90), '| guest tray disabled:', await guest.page.locator('.tray-piece').first().isDisabled());

// host places the first solution piece
const sol = s.solution;
const first = sol[0];
await placePiece(host.page, first.piece, first.orient, first.anchor);
let st;
{ const t0 = Date.now(); while (Date.now() - t0 < 4000) { st = await hostState(); if (st && st.phase !== 'solving') break; const placed = await host.page.evaluate(() => window.__dpHostState.placements.filter(Boolean).length); if (placed >= 1) break; await host.page.waitForTimeout(100); } }
log('after host places piece: placed in host state =', await host.page.evaluate(() => window.__dpHostState.placements.filter(Boolean).length), '| guest filled cells =', await guest.page.locator('.pz-cell.filled').count());
await host.page.screenshot({ path: 'shots/pz-online-host.png' });

// wait for guest's turn
s = await waitHost((x) => x.activeSeat === 1, 12000);
log('turn passed to guest at', await host.page.locator('.turnbar .turn-status').textContent());
await guest.page.waitForTimeout(250);
log('guest turnbar now:', (await guest.page.locator('.turnbar').textContent()).replace(/\s+/g, ' ').slice(0, 90), '| guest tray disabled:', await guest.page.locator('.tray-piece').first().isDisabled());
// guest places the remaining pieces
for (const step of sol.slice(1)) {
  // wait until not locked (turn just started, 9s window with 1.5s lock)
  await placePiece(guest.page, step.piece, step.orient, step.anchor);
}
await host.page.waitForTimeout(700);
s = await hostState();
log('after guest solves: host phase', s.phase, 'players', JSON.stringify(s.players));
log('host overlay:', (await host.page.locator('.pz-overlay').textContent()).replace(/\s+/g, ' ').slice(0, 100));
log('guest overlay:', (await guest.page.locator('.pz-overlay').textContent()).replace(/\s+/g, ' ').slice(0, 100));
await guest.page.screenshot({ path: 'shots/pz-online-guest-solved.png' });

// next puzzle countdown -> solving, active resets to seat 0
s = await waitHost((x) => x.phase === 'solving' && x.idx === 1, 12000);
log('puzzle 2 started; active', s.players[s.activeSeat].name, '| guest title:', await guest.page.locator('.topbar-title').first().textContent());
log('errors:', errors.length); errors.slice(0, 6).forEach((e) => console.log('  ', e.slice(0, 200)));
await browser.close();
