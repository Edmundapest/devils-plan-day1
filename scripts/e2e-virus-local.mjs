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

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(900);

await page.locator('.invite-virus .invite-sub-actions .btn-line').click();
await page.waitForTimeout(300);
log('lobby title:', await page.locator('.setup-title').first().textContent());
await page.locator('#local-host-name').fill('Ana');
await page.locator('#local-host-name').blur();
await page.waitForTimeout(150);
const names = ['Ana', 'Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal'];
for (let i = 1; i < names.length; i++) {
  await page.locator('#add-seat-name').fill(names[i]);
  await page.getByRole('button', { name: 'Add seat' }).click();
}
log('seat count:', await page.locator('.seat-row').count(), 'hint:', await page.locator('.lobby-hint').textContent());
await overflowCheck('lobby');
await page.getByRole('button', { name: 'Deal the roles' }).click();
await page.waitForTimeout(300);

// Reveal loop
for (let i = 0; i < names.length; i++) {
  const hand = page.locator('.reveal-hand');
  const title = await page.locator('.reveal-hand .card-title-big').textContent();
  log('reveal step', i, title);
  await page.locator('.reveal-hand .btn-v').click();
  const gate = page.locator('.gate');
  await gate.waitFor();
  log('  gate:', (await page.locator('.gate-name').textContent()), '|', (await page.locator('.gate-text').textContent()).slice(0, 60));
  await page.locator('.gate .btn-brass').click();
  await page.locator('.rolecard .hold-btn').waitFor();
  if (i === 0) await overflowCheck('reveal-cover');
  // keyboard reveal
  await page.locator('.rolecard .hold-btn').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  const role = await page.locator('.rolecard .seat-role').textContent();
  const num = await page.locator('.rolecard .num-token b').textContent();
  log('  role:', role, 'number:', num);
  if (i === 0) await overflowCheck('reveal-role');
  await page.getByRole('button', { name: /I.m ready, hide my role/ }).click();
  await page.waitForTimeout(80);
}
await page.waitForTimeout(400);
log('round title:', await page.locator('.topbar-title').first().textContent());
log('strip:', (await page.locator('.vstrip').textContent()).replace(/\s+/g, ' ').slice(0, 120));
log('report:', (await page.locator('.report').textContent()).replace(/\s+/g, ' ').slice(0, 160));
await overflowCheck('round-public');

// Open Ana's seat
await page.getByRole('button', { name: /Open my seat/ }).click();
await page.locator('.sheet .target-row').first().click();
await page.locator('.gate .btn-brass').click();
await page.locator('.seatcard').waitFor();
await page.waitForTimeout(200);
log('seat role:', await page.locator('.seatcard .seat-role').textContent(), '| moves:', await page.locator('.seatcard .move-title').allTextContents());
await overflowCheck('seat');
// test infection button
const testBtn = page.getByRole('button', { name: 'Test now' });
if (await testBtn.count()) {
  await testBtn.first().click();
  await page.locator('.dialog').getByRole('button', { name: 'Test now' }).click();
  await page.waitForTimeout(250);
  log('test flag:', await page.locator('.test-flag').textContent().catch(() => 'none'), '| toast:', await page.locator('.toast').last().textContent().catch(() => 'none'));
}
// try first action if any
const choose = page.locator('.seatcard .move .btn-ink').first();
if (await choose.count()) {
  await choose.click();
  await page.locator('.sheet .target-row').first().click();
  await page.waitForTimeout(200);
  log('after choose, seat moves:', (await page.locator('.seatcard .moves').textContent()).replace(/\s+/g, ' ').slice(0, 200));
}
await overflowCheck('seat-after');
await page.getByRole('button', { name: /Done, hide and pass the phone/ }).click();
await page.waitForTimeout(200);

// host ends round
await page.getByRole('button', { name: 'End round now' }).click();
await page.locator('.dialog').getByRole('button', { name: 'End round' }).click();
await page.waitForTimeout(500);
log('after end: topbar', await page.locator('.topbar-title').first().textContent(), '| report:', (await page.locator('.report').textContent()).replace(/\s+/g, ' ').slice(0, 200));
await overflowCheck('round2');

// abort match to see verdict
await page.getByRole('button', { name: 'End the whole match' }).click();
await page.locator('.dialog').getByRole('button', { name: 'End match' }).click();
await page.waitForTimeout(400);
log('verdict:', (await page.locator('.verdict').textContent()).replace(/\s+/g, ' ').slice(0, 200));
log('pay rows:', await page.locator('.pay-row').count());
await overflowCheck('verdict');
log('errors:', errors.length, errors.slice(0, 5));
await browser.close();
