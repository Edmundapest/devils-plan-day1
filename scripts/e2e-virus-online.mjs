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

// ---- host
const host = await mk('host');
await host.page.goto(BASE, { waitUntil: 'networkidle' });
await host.page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} });
await host.page.reload({ waitUntil: 'networkidle' });
await host.page.waitForTimeout(700);
await host.page.locator('.invite-virus .invite-actions .btn-v').click();
await host.page.waitForTimeout(200);
await host.page.locator('#player-name').fill('HostA');
await host.page.getByRole('button', { name: 'Open a room' }).click();
await host.page.locator('.roomcode-letters').waitFor({ timeout: 15000 });
const code = (await host.page.locator('.roomcode-letters').textContent()).replace(/\s+/g, '');
log('room code', code);
log('host lobby hint:', await host.page.locator('.lobby-hint').textContent());

// ---- guests
const guests = [];
for (let i = 1; i <= 7; i++) {
  const g = await mk('g' + i);
  await g.page.goto(`${BASE}?room=${code}&game=virus`, { waitUntil: 'networkidle' });
  await g.page.waitForTimeout(400);
  // fresh context: the menu is shown with the code prefilled
  const onMenu = await g.page.locator('#player-name').count();
  if (onMenu) {
    await g.page.locator('#player-name').fill('Guest' + i);
    // code should be prefilled
    const codeVal = await g.page.locator('.code-input').inputValue();
    if (codeVal !== code) await g.page.locator('.code-input').fill(code);
    await g.page.locator('.join-row .btn').click();
  }
  await g.page.locator('.roomcode-letters').waitFor({ timeout: 20000 });
  await g.page.waitForTimeout(150);
  guests.push(g);
  const count = await host.page.locator('.seat-list .seat-row').count();
  log(`guest ${i} joined; host sees ${count} seats`);
}
log('host hint now:', await host.page.locator('.lobby-hint').textContent());

// ---- deal
await host.page.getByRole('button', { name: 'Deal the roles' }).click();
const all = [host, ...guests];
for (const p of all) {
  await p.page.locator('.rolecard .hold-btn').waitFor({ timeout: 15000 });
}
// reveal & ready
for (const p of all) {
  await p.page.locator('.rolecard .hold-btn').focus();
  await p.page.keyboard.press('Enter');
  await p.page.waitForTimeout(120);
  const role = await p.page.locator('.rolecard .seat-role').textContent();
  const num = await p.page.locator('.rolecard .num-token b').textContent();
  log(p.name, 'role', role, 'num', num);
  await p.page.getByRole('button', { name: /I.m ready/ }).click();
  await p.page.waitForTimeout(150);
}
// last guest to press ready triggers the round; host might still be in reveal if allReady check needed -> press begin if still there
await host.page.waitForTimeout(1200);
const hostTitle = await host.page.locator('.topbar-title').first().textContent();
log('host topbar after ready:', hostTitle);
for (const p of all) {
  await p.page.locator('.vstrip').waitFor({ timeout: 12000 }).catch(() => {});
}
log('guest1 strip:', (await guests[0].page.locator('.vstrip').textContent().catch(() => 'NO STRIP')).replace(/\s+/g, ' ').slice(0, 120));

// ---- chat
await guests[0].page.getByRole('button', { name: 'Table talk' }).click();
await guests[0].page.locator('.chat-form .input').fill('hello table, who is infected?');
await guests[0].page.getByRole('button', { name: 'Send' }).click();
await guests[0].page.locator('.sheet .iconbtn').click();
await host.page.waitForTimeout(600);
await host.page.getByRole('button', { name: 'Table talk' }).click();
log('host chat:', (await host.page.locator('.chat-list').textContent()).slice(0, 120));
await host.page.locator('.sheet .iconbtn').click();

// ---- guest action: test infection via seat card
const testBtn = guests[1].page.getByRole('button', { name: 'Test now' });
if (await testBtn.count()) {
  await testBtn.first().click();
  await guests[1].page.locator('.dialog').getByRole('button', { name: 'Test now' }).click();
  await guests[1].page.waitForTimeout(700);
  log('guest2 after test: flag=', await guests[1].page.locator('.test-flag').textContent().catch(() => 'none'), 'toast=', await guests[1].page.locator('.toast').last().textContent().catch(() => 'none'));
}

// ---- host ends round 1
await host.page.getByRole('button', { name: 'End round now' }).click();
await host.page.locator('.dialog').getByRole('button', { name: 'End round' }).click();
await guests[2].page.waitForTimeout(1200);
log('host after end:', await host.page.locator('.topbar-title').first().textContent(), '| g3:', await guests[2].page.locator('.topbar-title').first().textContent(), '| g6:', await guests[5].page.locator('.topbar-title').first().textContent());
log('g3 report:', (await guests[2].page.locator('.report').textContent()).replace(/\s+/g, ' ').slice(0, 150));

// ---- guest reload / reconnect
await guests[3].page.reload({ waitUntil: 'domcontentloaded' });
await guests[3].page.locator('.vstrip').waitFor({ timeout: 20000 });
log('g4 after reload:', await guests[3].page.locator('.topbar-title').first().textContent(), '| seat name still there:', (await guests[3].page.locator('.seatcard .seat-role').textContent().catch(() => 'n/a')));
await host.page.waitForTimeout(800);
log('host seats after g4 reload:', await host.page.locator('.seat-list .seat-row').count());

// ---- abort to verdict
await host.page.getByRole('button', { name: 'End the whole match' }).click();
await host.page.locator('.dialog').getByRole('button', { name: 'End match' }).click();
await guests[0].page.waitForTimeout(1200);
log('verdict host:', (await host.page.locator('.verdict').textContent()).replace(/\s+/g, ' ').slice(0, 120));
log('verdict g1:', (await guests[0].page.locator('.verdict').textContent()).replace(/\s+/g, ' ').slice(0, 120), '| rows', await guests[0].page.locator('.pay-row').count());
log('errors:', errors.length); errors.slice(0, 8).forEach((e) => console.log('  ', e.slice(0, 200)));
await browser.close();
