import { launch, BASE } from './pw.mjs';
const browser = await launch();
const errors = [];
const mk = async (name, savedName) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript((nm) => {
    try {
      if (nm && !localStorage.getItem('dpd1-name')) localStorage.setItem('dpd1-name', nm);
    } catch {}
  }, savedName || '');
  const page = await ctx.newPage();
  page.on('pageerror', (e) => {
    errors.push(name + ': ' + e.message);
    console.log(`[${name} pageerror]`, e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(name + ': ' + m.text());
      console.log(`[${name} console.error]`, m.text());
    }
  });
  return { ctx, page };
};
const log = (...a) => console.log(...a);
const overflow = async (page, label) => {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const bad = [];
    document.querySelectorAll('body *').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') return;
      if (b.right > vw + 1.5) bad.push(el.tagName + '.' + String(el.className).slice(0, 30) + ' r=' + Math.round(b.right));
    });
    return { sw: document.documentElement.scrollWidth, vw, bad: bad.slice(0, 4) };
  });
  if (r.sw > r.vw + 1 || r.bad.length) log('!! OVERFLOW', label, JSON.stringify(r));
};
const startLocal = async (page, hash, p1, p2) => {
  await page.goto(BASE + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  await page.getByRole('button', { name: 'Two players, one device' }).click();
  await page.waitForTimeout(150);
  await page.locator('#p1-name').fill(p1);
  await page.locator('#p2-name').fill(p2);
  await page.getByRole('button', { name: 'Start the duel' }).click();
  await page.waitForTimeout(300);
};
const head = async (page) => (await page.locator('.duel-headline').textContent()).replace(/\s+/g, ' ');

const a = await mk('A', 'Ana');

// ---------- Nine Men's Morris (local)
await startLocal(a.page, '#/s1/day7/nine-mens', 'Ana', 'Bo');
log('NMM start:', await head(a.page));
await overflow(a.page, 'nmm');
const pts = a.page.locator('.nmm-pt');
await pts.nth(0).click();
await a.page.waitForTimeout(120);
log('  after A0:', await head(a.page));
await pts.nth(8).click();
await a.page.waitForTimeout(120);
await pts.nth(1).click();
await a.page.waitForTimeout(120);
await pts.nth(9).click();
await a.page.waitForTimeout(120);
await pts.nth(2).click();
await a.page.waitForTimeout(150);
log('  after mill:', await head(a.page), '| legend:', (await a.page.locator('.duel-legend').textContent()).replace(/\s+/g, ' '));
await pts.nth(8).click();
await a.page.waitForTimeout(150);
log('  after remove:', await head(a.page), '| legend:', (await a.page.locator('.duel-legend').textContent()).replace(/\s+/g, ' '));

// ---------- Wall Go (local)
await startLocal(a.page, '#/s2/day5/wall-go', 'Ana', 'Bo');
log('WallGo start:', await head(a.page));
await overflow(a.page, 'wallgo');
const cells = a.page.locator('.wg-cell');
await cells.nth(24).click();
await a.page.waitForTimeout(120);
log('  placed 1:', await head(a.page));
await cells.nth(26).click();
await a.page.waitForTimeout(120);
await cells.nth(28).click();
await a.page.waitForTimeout(120);
await cells.nth(30).click();
await a.page.waitForTimeout(150);
log('  moving stage:', await head(a.page));
// the first placer moves first: move one of their fixed pieces (p0 at 8/40, p1 at 12/36)
const turnIsBo = (await head(a.page)).startsWith('Bo');
await cells.nth(turnIsBo ? 12 : 8).click();
await a.page.waitForTimeout(120);
log('  dests highlighted:', await a.page.locator('.wg-cell.dest').count());
await a.page.locator('.wg-cell.dest').first().click();
await a.page.waitForTimeout(150);
log('  after move:', await head(a.page), '| wallbar buttons:', await a.page.locator('.wg-wallsides .btn').count(), '| enabled:', await a.page.locator('.wg-wallsides .btn:not([disabled])').count());
await a.page.locator('.wg-wallsides .btn:not([disabled])').first().click();
await a.page.waitForTimeout(150);
log('  after wall:', await head(a.page), '| walls drawn:', await a.page.locator('.wg-walls line').count());
await overflow(a.page, 'wallgo moving');

// ---------- Bagh Chal (local)
await startLocal(a.page, '#/s2/day7/bagh-chal', 'Ana', 'Bo');
log('BaghChal start:', await head(a.page), '| boards:', await a.page.locator('.bc-card').count(), '| active:', await a.page.locator('.bc-card.active').count());
await overflow(a.page, 'baghchal');
const activeBoard = () => a.page.locator('.bc-card.active');
await activeBoard().locator('.bc-pt').nth(12).click();
await a.page.waitForTimeout(150);
log('  after opening goat:', await head(a.page), '| stats:', (await a.page.locator('.bc-card.active .bc-stats').textContent()).replace(/\s+/g, ' '));
// move a tiger: click a corner tiger then a ringed destination
await activeBoard().locator('.bc-pt').nth(0).click();
await a.page.waitForTimeout(120);
log('  tiger dests:', await activeBoard().locator('.bc-pt.dest').count());
await activeBoard().locator('.bc-pt.dest').first().click();
await a.page.waitForTimeout(150);
log('  after tiger move:', await head(a.page));
await activeBoard().locator('.bc-pt.dest').first().click();
await a.page.waitForTimeout(150);
log('  after goat step:', await head(a.page));
await overflow(a.page, 'baghchal play');

// ---------- Online Nine Men's Morris: host + guest
const host = await mk('host', 'HostA');
await host.page.goto(BASE + '#/s1/day7/nine-mens', { waitUntil: 'domcontentloaded' });
await host.page.waitForTimeout(350);
await host.page.getByRole('button', { name: 'Open a room' }).click();
await host.page.locator('.roomcode-letters').waitFor({ timeout: 20000 });
const code = (await host.page.locator('.roomcode-letters').textContent()).replace(/\s+/g, '');
log('NMM online room:', code, '| lobby headline?', await host.page.locator('.lobby-head h2').textContent());
const guest = await mk('guest', 'GuestB');
await guest.page.goto(`${BASE}?room=${code}&game=nine-mens#/s1/day7/nine-mens`, { waitUntil: 'domcontentloaded' });
await guest.page.waitForTimeout(600);
await guest.page.locator('.nmm-pt').first().waitFor({ timeout: 20000 });
log('  guest sees board; headline:', await head(guest.page));
log('  host headline:', await head(host.page));
const hostIsFirst = (await head(host.page)).includes('HostA');
const [first, second] = hostIsFirst ? [host.page, guest.page] : [guest.page, host.page];
await first.locator('.nmm-pt').nth(5).click();
await host.page.waitForTimeout(500);
log('  after first online move → host headline:', await head(host.page), '| guest headline:', await head(guest.page), '| second player can act:', (await head(second)).includes(hostIsFirst ? 'GuestB' : 'HostA'));
await second.locator('.nmm-pt').nth(10).click();
await host.page.waitForTimeout(500);
log('  after reply: host legend:', (await host.page.locator('.duel-legend').textContent()).replace(/\s+/g, ' '));
await overflow(host.page, 'nmm online');

log('errors:', errors.length, errors.slice(0, 5));
await browser.close();
