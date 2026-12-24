import { launch, BASE, SHOTS } from './pw.mjs';
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text()); } });
const log = (...a) => console.log(...a);

const overflowCheck = async (label) => {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const bad = [];
    document.querySelectorAll('body *').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') return;
      if (b.right > vw + 1.5) bad.push(el.tagName + '.' + String(el.className).slice(0, 40) + ' r=' + Math.round(b.right));
    });
    return { sw: document.documentElement.scrollWidth, vw, bad: bad.slice(0, 6) };
  });
  if (r.sw > r.vw + 1 || r.bad.length) log('!! OVERFLOW', label, JSON.stringify(r));
};

const getState = () => page.evaluate(() => { const s = window.__dpState; if (!s) return null; const p = s.puzzles[s.puzzleIndex]; return { phase: s.phase, idx: s.puzzleIndex, round: s.round, solution: p ? p.solution : null, players: s.players.map((x) => ({ name: x.name, solved: x.solved })), results: s.results, now: Date.now(), puzzleEndsAt: s.puzzleEndsAt, turnEndsAt: s.turnEndsAt, activeSeat: s.activeSeat, mode: s.mode }; });
const waitPhase = async (pred, ms = 15000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await getState();
    if (s && pred(s)) return s;
    await page.waitForTimeout(100);
  }
  throw new Error('waitPhase timeout');
};
const solvePuzzle = async () => {
  const s0 = await getState();
  for (const sol of s0.solution) {
    const tray = page.locator(`.tray-piece[data-piece="${sol.piece}"]`);
    await tray.click();
    for (let tries = 0; tries < 14; tries++) {
      const o = Number(await tray.getAttribute('data-orient'));
      if (o === sol.orient) break;
      if (tries === 4) { await page.keyboard.press('f'); await page.waitForTimeout(50); continue; }
      await page.keyboard.press('r');
      await page.waitForTimeout(50);
    }
    const o = Number(await tray.getAttribute('data-orient'));
    if (o !== sol.orient) throw new Error(`orient mismatch got ${o} want ${sol.orient}`);
    await page.locator(`.pz-board [data-cell="${sol.anchor}"]`).click();
    await page.waitForTimeout(90);
  }
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(800);

await page.locator('.invite-puzzle .invite-sub-actions .btn-line').click();
await page.waitForTimeout(300);
log('lobby:', await page.locator('.setup-title, .lobby-head h2').first().textContent());
await page.locator('#local-host-name').fill('Ana');
await page.locator('#local-host-name').blur();
await page.getByRole('button', { name: /Quick match/ }).click();
await page.waitForTimeout(100);
await overflowCheck('puzzle lobby');
await page.getByRole('button', { name: /Start solo practice/ }).click();
await page.waitForTimeout(300);
log('phase after start:', (await getState()).phase);
const layout = await page.evaluate(() => {
  const g = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
  return { vh: window.innerHeight, head: g('.pz-head'), turn: g('.turnbar'), board: g('.pz-board'), controls: g('.pz-controls'), tray: g('.pz-tray'), overlay: g('.pz-overlay'), play: g('.pz-play'), docH: document.documentElement.scrollHeight };
});
log('layout (countdown):', JSON.stringify(layout));
await overflowCheck('countdown');

let s = await waitPhase((x) => x.phase === 'solving', 8000);
log('solving p1; activeSeat', s.activeSeat, 'mode', s.mode);
const layout2 = await page.evaluate(() => {
  const g = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
  return { vh: window.innerHeight, board: g('.pz-board'), controls: g('.pz-controls'), tray: g('.pz-tray'), docH: document.documentElement.scrollHeight };
});
log('layout (solving solo):', JSON.stringify(layout2));
const traySel = await page.locator('.tray-piece').count();
log('tray pieces', traySel, 'anchors', await page.locator('.anchor-ring').count());

for (let i = 0; i < 5; i++) {
  await solvePuzzle();
  s = await waitPhase((x) => x.phase === 'solved', 4000);
  log(`puzzle ${i + 1} solved; overlay:`, (await page.locator('.pz-overlay').textContent()).replace(/\s+/g, ' ').slice(0, 100));
  if (i < 4) {
    s = await waitPhase((x) => x.phase === 'countdown' && x.idx === i + 1, 8000);
    s = await waitPhase((x) => x.phase === 'solving' && x.idx === i + 1, 8000);
  }
}
s = await waitPhase((x) => x.phase === 'ended', 8000);
await page.waitForTimeout(400);
log('verdict:', (await page.locator('.verdict').textContent()).replace(/\s+/g, ' ').slice(0, 180));
log('bank:', (await page.locator('.bank-row').textContent()).replace(/\s+/g, ' '));
log('bars:', await page.locator('.bars .bar').count(), 'pay rows:', await page.locator('.pay-row').count());
log('me row:', (await page.locator('.pay-row.me').textContent()).replace(/\s+/g, ' '));
await overflowCheck('results');
log('errors:', errors.length, errors.slice(0, 4));
await browser.close();
