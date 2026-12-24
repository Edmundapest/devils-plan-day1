import { launch } from './pw.mjs';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
const browser = await launch();
const errors = [];
const mk = async (name) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(name + ': ' + e.message); console.log(`[${name} pageerror]`, e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(name + ': ' + m.text()); console.log(`[${name} console.error]`, m.text()); } });
  page.on('requestfailed', (r) => console.log(`[${name} requestfailed]`, r.url().slice(0, 100), r.failure()?.errorText));
  return { ctx, page, name };
};
const log = (...a) => console.log(...a);

const a = await mk('A');
await a.page.goto(BASE, { waitUntil: 'networkidle' });
await a.page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} });
await a.page.reload({ waitUntil: 'networkidle' });
await a.page.waitForTimeout(900);
log('h1:', await a.page.locator('h1').textContent());
log('fonts:', await a.page.evaluate(() => ({ fraunces: document.fonts.check('700 40px "Fraunces Variable"'), karla: document.fonts.check('500 16px "Karla Variable"'), devHook: typeof window.__dpState })));
log('manifest link:', await a.page.locator('link[rel="manifest"]').getAttribute('href'));
const mf = await a.page.evaluate(async () => { const r = await fetch('./manifest.webmanifest'); const j = await r.json(); return { ok: r.ok, icons: j.icons.length }; });
log('manifest fetch:', JSON.stringify(mf));
log('icons ok:', await a.page.evaluate(async () => { const res = []; for (const u of ['./favicon.svg', './icon-192.png', './icon-180.png']) { const r = await fetch(u); res.push(u + ':' + r.status); } return res.join(' '); }));

// rulebook
await a.page.locator('.home-top .btn').click();
await a.page.waitForTimeout(250);
log('rulebook title:', await a.page.locator('.rb-title').textContent(), '| tabs:', await a.page.locator('.rb-tab').count());
await a.page.locator('.rb-bar .iconbtn').click();

// virus online host + guest
await a.page.locator('.invite-virus .invite-actions .btn-v').click();
await a.page.waitForTimeout(200);
await a.page.locator('#player-name').fill('HostProd');
await a.page.getByRole('button', { name: 'Open a room' }).click();
await a.page.locator('.roomcode-letters').waitFor({ timeout: 20000 });
const code = (await a.page.locator('.roomcode-letters').textContent()).replace(/\s+/g, '');
log('host room', code, '| qr loaded:', await a.page.evaluate(() => { const img = document.querySelector('.roomcode-qr img'); return img ? { w: img.naturalWidth, complete: img.complete } : null; }));
const b = await mk('B');
await b.page.goto(`${BASE}?room=${code}&game=virus`, { waitUntil: 'networkidle' });
await b.page.waitForTimeout(500);
log('guest sees menu prefilled code:', await b.page.locator('.code-input').inputValue().catch(() => 'NO MENU'));
await b.page.locator('#player-name').fill('GuestProd');
await b.page.locator('.join-row .btn').click();
await b.page.locator('.roomcode-letters').waitFor({ timeout: 25000 });
await a.page.waitForTimeout(700);
log('seats on host:', await a.page.locator('.seat-list .seat-row').count(), '| guest hint:', await a.page.locator('.lobby-hint').textContent());

// puzzle local on a fresh context
const c = await mk('C');
await c.page.goto(BASE, { waitUntil: 'networkidle' });
await c.page.waitForTimeout(600);
await c.page.locator('.invite-puzzle .invite-sub-actions .btn-line').click();
await c.page.waitForTimeout(250);
await c.page.locator('#local-host-name').fill('Ana');
await c.page.locator('#local-host-name').blur();
await c.page.getByRole('button', { name: /Start solo practice/ }).click();
await c.page.waitForTimeout(4200);
log('puzzle countdown gone:', (await c.page.locator('.pz-overlay').count()) === 0, '| cells:', await c.page.locator('.pz-board .pz-cell').count(), '| tray:', await c.page.locator('.tray-piece').count(), '| clock:', await c.page.locator('.pz-clock').textContent());
await c.page.locator('.tray-piece').first().click();
await c.page.waitForTimeout(150);
const anchors = await c.page.locator('.anchor-ring').count();
log('anchors after selecting first piece:', anchors, '| rotate enabled:', await c.page.getByRole('button', { name: /Rotate/ }).isEnabled());
if (anchors > 0) {
  await c.page.locator('.pz-cell.anchor').first().click();
  await c.page.waitForTimeout(250);
  log('filled cells after placement:', await c.page.locator('.pz-cell.filled').count(), '| selected tray:', await c.page.locator('.tray-piece.sel').count());
}
log('errors:', errors.length); errors.slice(0, 6).forEach((e) => console.log('  ', e.slice(0, 200)));
await browser.close();
