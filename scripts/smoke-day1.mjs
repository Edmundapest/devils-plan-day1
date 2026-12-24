import { launch, BASE } from './pw.mjs';
const browser = await launch();
const errors = [];
const mk = async (nm) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript((n) => { try { if (n) localStorage.setItem('dpd1-name', n); } catch {} }, nm);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
  return page;
};
const h = await mk('HostD1');
await h.goto(BASE + '#/s1/day1', { waitUntil: 'domcontentloaded' });
await h.waitForTimeout(500);
console.log('day1 chapters:', await h.locator('.chapter').count(), '| titles:', (await h.locator('.chapter-title').allTextContents()).join(' / '));
// first chapter (Virus Game) primary button => Open a room (name already saved, so it hosts directly)
await h.locator('.chapter').first().locator('.btn-v').click();
await h.locator('.roomcode-letters').waitFor({ timeout: 20000 });
const code = (await h.locator('.roomcode-letters').textContent()).replace(/\s+/g, '');
console.log('virus room:', code);
const g = await mk('GuestD1');
await g.goto(`${BASE}?room=${code}&game=virus#/s1/day1/virus`, { waitUntil: 'domcontentloaded' });
await g.locator('.lobby-seats').waitFor({ timeout: 25000 });
await h.waitForTimeout(600);
console.log('guest joined; host seats:', await h.locator('.seat-list .seat-row').count(), '| guest hint:', (await g.locator('.lobby-hint').textContent()).slice(0, 50));
// puzzle local from the day page
const p = await mk('');
await p.goto(BASE + '#/s1/day1', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(400);
await p.locator('.chapter').nth(1).getByRole('button', { name: 'On one phone' }).click();
await p.waitForTimeout(400);
console.log('puzzle one-phone:', (await p.locator('.topbar-title').first().textContent()), '| start button:', await p.getByRole('button', { name: /Start/ }).first().textContent().catch(() => 'none'));
console.log('errors:', errors.length);
await browser.close();
