import { launch, BASE } from './pw.mjs';
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
const audit = async (label) => {
  const r = await page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight;
    const out = [];
    const els = [...document.querySelectorAll('button, a, input')].filter((el) => {
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && b.bottom > 0 && b.top < vh;
    });
    let small = 0;
    for (const el of els) {
      const b = el.getBoundingClientRect();
      if (b.bottom > vh || b.top < 0) {
        // sticky dock buttons may be partly in view; flag only if center is in view
      }
      const cx = Math.min(vw - 2, Math.max(2, b.left + b.width / 2));
      const cy = Math.min(vh - 2, Math.max(2, b.top + b.height / 2));
      if (cy < 2 || cy > vh - 2) continue;
      const top = document.elementFromPoint(cx, cy);
      const ok = top && (top === el || el.contains(top) || top.contains(el));
      if (!ok) out.push(`BLOCKED ${el.tagName}.${String(el.className).slice(0, 28)} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 22)}" by ${top ? top.tagName + '.' + String(top.className).slice(0, 30) : 'null'}`);
      if (b.height < 30 || b.width < 30) small++;
    }
    return { count: els.length, blocked: out.slice(0, 6), small };
  });
  if (r.blocked.length) console.log('---', label, `(${r.count} controls, ${r.small} small)`), r.blocked.forEach((x) => console.log('   ', x));
  else console.log('---', label, `OK (${r.count} controls, ${r.small} small)`);
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await audit('home top');
await page.evaluate(() => window.scrollTo(0, 400));
await page.waitForTimeout(200);
await audit('home scrolled');
await page.evaluate(() => window.scrollTo(0, 0));
await page.locator('.invite-virus .invite-actions .btn-v').click();
await page.waitForTimeout(250);
await audit('virus menu');
await page.locator('.topbar .iconbtn').first().click();
await page.waitForTimeout(200);
await page.locator('.invite-puzzle .invite-actions .btn-ink').click();
await page.waitForTimeout(250);
await audit('puzzle menu');
await page.locator('.topbar .iconbtn').first().click();
await page.waitForTimeout(200);
await page.locator('.invite-virus .invite-sub-actions .btn-line').click();
await page.waitForTimeout(300);
await audit('virus local lobby');
await page.locator('#local-host-name').fill('Ana');
await page.locator('#local-host-name').blur();
for (const nm of ['Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal']) {
  await page.locator('#add-seat-name').fill(nm);
  await page.getByRole('button', { name: 'Add seat' }).click();
  await page.waitForTimeout(40);
}
await page.getByRole('button', { name: 'Deal the roles' }).click();
await page.waitForTimeout(250);
await audit('reveal hand');
await page.locator('.reveal-hand .btn-v').click();
await page.waitForTimeout(150);
await audit('gate');
await page.locator('.gate .btn-brass').click();
await page.locator('.rolecard .hold-btn').waitFor();
await audit('role cover');
await page.locator('.rolecard .hold-btn').focus();
await page.keyboard.press('Enter');
await page.waitForTimeout(150);
await audit('role open');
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
await audit('virus round public');
await page.getByRole('button', { name: /Open my seat/ }).click();
await page.waitForTimeout(200);
await audit('seat picker sheet');
await page.locator('.sheet .target-row').first().click();
await page.locator('.gate .btn-brass').click();
await page.locator('.seatcard').waitFor();
await page.waitForTimeout(150);
await page.evaluate(() => { const el = document.querySelector('.moves'); el?.scrollIntoView({ block: 'center' }); });
await page.waitForTimeout(150);
await audit('seat card scrolled');
const choose = page.locator('.seatcard .move .btn-ink').first();
if (await choose.count()) {
  await choose.click();
  await page.waitForTimeout(250);
  await audit('target sheet');
  await page.locator('.sheet .iconbtn').click();
}
await browser.close();
