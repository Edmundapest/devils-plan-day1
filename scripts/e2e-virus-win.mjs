import { launch, BASE } from './pw.mjs';
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text()); } });
const log = (...a) => console.log(...a);
const state = () => page.evaluate(() => { const s = window.__dpState; return { phase: s.phase, round: s.round, players: s.players.map((p) => ({ id: p.id, name: p.name, role: p.role, alive: p.alive, immune: p.immune, pending: p.pending, tests: p.tests, virusLeft: p.virusLeft })), infection: s.infection, ended: s.ended }; });

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(700);
await page.locator('.invite-virus .invite-sub-actions .btn-line').click();
await page.waitForTimeout(250);
await page.locator('#local-host-name').fill('Ana');
await page.locator('#local-host-name').blur();
const names = ['Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy'];
for (const nm of names) {
  await page.locator('#add-seat-name').fill(nm);
  await page.getByRole('button', { name: 'Add seat' }).click();
  await page.waitForTimeout(60);
}
await page.getByRole('button', { name: 'Deal the roles' }).click();
await page.waitForTimeout(250);
for (let i = 0; i < 9; i++) {
  await page.locator('.reveal-hand .btn-v').click();
  await page.locator('.gate .btn-brass').click();
  await page.locator('.rolecard .hold-btn').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  // test the hold-to-reveal on the first card separately? we use keyboard for speed here
  await page.getByRole('button', { name: /I.m ready, hide my role/ }).click();
  await page.waitForTimeout(60);
}
await page.waitForTimeout(400);
let s = await state();
log('round', s.round, 'roles:', s.players.map((p) => `${p.name}:${p.role}${p.immune ? '*' : ''}`).join(' '));
const inv = s.players.find((p) => p.role === 'investigator');
const terrorists = s.players.filter((p) => p.role === 'terrorist');
const researchers = s.players.filter((p) => p.role === 'researcher');
const citizens = s.players.filter((p) => p.role === 'citizen');
log('investigator', inv.name, '| terrorists', terrorists.map((t) => t.name).join(','), '| researchers', researchers.map((r) => r.name).join(','), '| citizens', citizens.map((c) => c.name + (c.immune ? '*' : '')).join(','));

const openSeat = async (name) => {
  await page.getByRole('button', { name: /Open my seat/ }).click();
  await page.locator('.sheet .target-row').filter({ hasText: name }).first().click();
  await page.locator('.gate .btn-brass').click();
  await page.locator('.seatcard').waitFor();
  await page.waitForTimeout(120);
};
const hideSeat = async () => {
  await page.getByRole('button', { name: /Done, hide and pass the phone/ }).click();
  await page.waitForTimeout(150);
};
const chooseMove = async (title, targetName) => {
  const row = page.locator('.seatcard .move').filter({ hasText: title }).first();
  await row.locator('.btn-ink').click();
  await page.locator('.sheet .target-row').filter({ hasText: targetName }).first().click();
  await page.waitForTimeout(150);
};
const endRound = async () => {
  await page.getByRole('button', { name: 'End round now' }).click();
  await page.locator('.dialog').getByRole('button', { name: 'End round' }).click();
  await page.waitForTimeout(450);
};

// ---- partner coordination check with the researchers in round 1
await openSeat(researchers[0].name);
log('R1 researcher', researchers[0].name, 'moves:', await page.locator('.seatcard .move-title').allTextContents());
await chooseMove('Run a trial', citizens[0].name);
log('  after pick:', (await page.locator('.seatcard .move.on').textContent()).replace(/\s+/g, ' ').slice(0, 90));
await hideSeat();
await openSeat(researchers[1].name);
log('R1 researcher', researchers[1].name, 'partner line:', (await page.locator('.partner-line').textContent()).replace(/\s+/g, ' '));
await chooseMove('Run a trial', citizens[0].name);
log('  researcher2 partner line:', (await page.locator('.partner-line').textContent()).replace(/\s+/g, ' '));
await hideSeat();

// ---- investigator shoots terrorist 1
await openSeat(inv.name);
log('R1 investigator moves:', await page.locator('.seatcard .move-title').allTextContents());
await chooseMove('Shoot', terrorists[0].name);
log('  chosen:', (await page.locator('.seatcard .move.on').textContent()).replace(/\s+/g, ' ').slice(0, 80));
// test infection with the investigator
await page.locator('.seatcard .move-test .btn').click();
await page.locator('.dialog').getByRole('button', { name: 'Test now' }).click();
await page.waitForTimeout(300);
log('  test flag:', (await page.locator('.test-flag').textContent().catch(() => 'NONE')), '| toast:', await page.locator('.toast').last().textContent().catch(() => 'none'));
await hideSeat();
await endRound();
s = await state();
log('after R1:', s.players.filter((p) => !p.alive).map((p) => `${p.name}(${p.role})`).join(','), '| report:', (await page.locator('.report').textContent()).replace(/\s+/g, ' ').slice(0, 140));
await page.getByRole('button', { name: /Earlier rounds/ }).click().catch(() => {});
log('  earlier:', (await page.locator('.report-old').textContent()).replace(/\s+/g, ' ').slice(0, 120));

// dead player not offered in seat picker
await page.getByRole('button', { name: /Open my seat/ }).click();
log('R2 seat options:', await page.locator('.sheet .target-row .target-name').allTextContents());
await page.keyboard.press('Escape');
await page.waitForTimeout(150);

// ---- R2 investigator shoots terrorist 2 -> citizens win
await openSeat(inv.name);
await chooseMove('Shoot', terrorists[1].name);
await hideSeat();
await endRound();
await page.waitForTimeout(500);
s = await state();
log('phase', s.phase, '| verdict:', (await page.locator('.verdict').textContent()).replace(/\s+/g, ' ').slice(0, 160));
log('pay rows:');
for (const t of await page.locator('.pay-row').allTextContents()) log('   ', t.replace(/\s+/g, ' ').slice(0, 110));
const layout = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }));
log('overflow check:', JSON.stringify(layout), '| errors:', errors.length, errors.slice(0, 3));
await browser.close();
