import { launch, BASE } from './pw.mjs';
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => {
  try {
    if (!localStorage.getItem('dpd1-name')) localStorage.setItem('dpd1-name', 'Ana');
  } catch {}
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => {
  errors.push(e.message);
  console.log('[pageerror]', e.message);
});
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text());
    console.log('[console.error]', m.text());
  }
});
const log = (...a) => console.log(...a);
const go = async (id, season, day, startRe) => {
  await page.goto(`${BASE}#/s${season}/day${day}/${id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(300);
  if (startRe) {
    await page.locator('.paper .btn-lg').last().click();
    await page.waitForTimeout(250);
  }
};
const txt = async (sel) => (await page.locator(sel).first().textContent().catch(() => '')).replace(/\s+/g, ' ').trim();

// Remove One: full round
await go('remove-one', 2, 1, true);
await page.locator('.ro-card').nth(0).click();
await page.locator('.ro-card').nth(1).click();
await page.getByRole('button', { name: /Lay cards/ }).click();
await page.waitForTimeout(200);
await page.locator('.ro-card.keep').first().click();
await page.waitForTimeout(250);
log('remove-one round1:', (await page.locator('.eq-feedback').last().textContent()).slice(0, 90));
await page.getByRole('button', { name: /Next round/ }).click();

// Piggy Bank: add & pass, judge, claim if reached
await go('piggy-bank', 3, 3, true);
await page.getByRole('button', { name: /pass$/ }).click();
await page.waitForTimeout(200);
log('piggy after pass:', (await page.locator('h3.card-title').first().textContent()).slice(0, 80));
if (await page.getByRole('button', { name: 'Accept it' }).count()) {
  await page.getByRole('button', { name: 'Accept it' }).click();
  await page.waitForTimeout(250);
  log('piggy after accept:', (await page.locator('.solo-strip-label').textContent()).replace(/\s+/g, ' ').slice(0, 80));
}

// Big Small: full round as duelist then as bettor
await go('big-small', 2, 7, true);
await page.locator('.paper .ro-card').first().click();
await page.waitForTimeout(200);
log('big-small house bet:', (await page.locator('h3.card-title').first().textContent()).slice(0, 70));
await page.getByRole('button', { name: /Reveal and settle/ }).click();
await page.waitForTimeout(200);
log('big-small settle:', (await page.locator('.eq-feedback').first().textContent()).slice(0, 90));
await page.getByRole('button', { name: /Next round/ }).click();
await page.waitForTimeout(200);
await page.getByRole('button', { name: /Let the house answer/ }).click();
await page.getByRole('button', { name: /^Bet \d+ on/ }).click();
await page.waitForTimeout(200);
log('big-small round2:', (await page.locator('.eq-feedback').first().textContent()).slice(0, 90));

// Gradation: fill cups and start the duel
await go('gradation', 3, 6, true);
const nums = [1, 2, 3, 6, 5, 4, 2];
for (let i = 0; i < 7; i++) {
  await page.locator('.gr-cup').nth(i).click();
  await page.waitForTimeout(60);
  await page.locator('.gr-cube').nth(nums[i]).click();
  await page.waitForTimeout(60);
}
const lockBtn = page.getByRole('button', { name: /Lock in the row|Fill all seven/ });
log('gradation lock enabled:', await lockBtn.isEnabled(), '| label:', await lockBtn.textContent());
await lockBtn.click();
await page.waitForTimeout(300);
log('gradation battle:', (await page.locator('.solo-strip-sub').textContent()).slice(0, 70));
const faceDown = page.locator('.gr-cup:not(.static):not(:disabled)').first();
if (await faceDown.count()) {
  await faceDown.click();
  await page.waitForTimeout(250);
  log('gradation after reveal:', (await page.locator('.solo-strip-label').textContent()).slice(0, 60));
}

// Sniper Hold'em: check, showdown, snipe, result
await go('sniper-holdem', 2, 3, true);
await page.getByRole('button', { name: 'Check' }).click();
await page.getByRole('button', { name: /Go to the showdown/ }).click();
await page.locator('.m-pick').nth(3).click();
await page.getByRole('button', { name: /Lock the snipe/ }).click();
await page.waitForTimeout(200);
log('sniper result lines:', await page.locator('.sh-lines li').count(), '| feedback:', (await page.locator('.sh-table .eq-feedback').last().textContent()).slice(0, 60));
await page.getByRole('button', { name: /Next hand|See the final/ }).click();

// Point Gomoku: seal bids, reveal, next round
await go('point-gomoku', 3, 6, true);
await page.getByRole('button', { name: /Seal the three bids/ }).click();
await page.waitForTimeout(200);
log('point-gomoku reveal:', (await page.locator('.sh-lines li').count()), 'spots |', (await page.locator('.sh-lines li').first().textContent()).slice(0, 50));
await page.getByRole('button', { name: 'Next round' }).click();
await page.waitForTimeout(150);
log('point-gomoku next:', (await page.locator('.solo-strip-label').textContent()).slice(0, 50));

// Tower of Equations: swap two slots
await go('tower-of-equations', 3, 5, true);
await page.locator('.te-slot').nth(0).click();
await page.locator('.te-slot').nth(5).click();
await page.waitForTimeout(150);
log('tower after swap:', (await page.locator('.solo-strip-label').textContent()).slice(0, 60));

// Secret Code: pick 4 and submit
await go('secret-code', 3, 2, true);
for (let i = 0; i < 4; i++) await page.locator('.sc-cardx').nth(i * 5).click();
await page.getByRole('button', { name: 'Submit this set' }).click();
await page.waitForTimeout(200);
log('secret-code submit:', (await page.locator('.eq-feedback').last().textContent()).slice(0, 80), '| fail list:', await page.locator('.sc-fails li').count());

// Laying Grass: place first piece as human (bots auto-respond)
await go('laying-grass', 1, 5, true);
await page.locator('.lg-cell.anchor').first().click();
await page.waitForTimeout(250);
log('laying-grass after your move:', (await page.locator('.solo-strip-label').textContent()).slice(0, 50), '| log:', (await page.locator('.rr-log p').first().textContent()).slice(0, 70));

// Triple Dice: prediction + 3 sets
await go('triple-dice', 2, 4, true);
await page.locator('.paper .m-pick').nth(2).click();
for (let k = 0; k < 3; k++) {
  for (let i = 0; i < 3; i++) {
    const die = page.locator('.td-dice .ro-card:not(.gone):not(.on)').first();
    await die.click();
    await page.waitForTimeout(40);
  }
  await page.getByRole('button', { name: /Play this set/ }).click();
  await page.waitForTimeout(200);
}
log('triple dice round end:', (await page.locator('.verdict-title').textContent().catch(() => 'NO OVERLAY')).slice(0, 60));

// Halloween Monster: weapon then target
await go('halloween-monster', 2, 3, true);
await page.locator('.paper .m-pick').first().click();
await page.locator('.hm-mon.target').first().click();
await page.waitForTimeout(200);
log('halloween round2:', (await page.locator('.solo-strip-label').textContent()).slice(0, 40), '| monster hp:', (await page.locator('.hm-num').first().textContent()).slice(0, 30));

// Crooked Cops & Treasure Island: one step
await go('crooked-cops', 2, 1, true);
await page.locator('.cc-cell.reach').first().click();
await page.getByRole('button', { name: /Probe for a trace/ }).click();
await page.waitForTimeout(150);
log('crooked cops probe:', (await page.locator('.eq-feedback').first().textContent()).slice(0, 70));
await go('treasure-island', 2, 4, true);
await page.locator('.ti-cell.reach').first().click();
await page.waitForTimeout(150);
log('treasure island after step:', (await page.locator('.solo-strip-label').textContent()).slice(0, 40));

// Questions and Truth: bid and act
await go('questions-truth', 2, 7, true);
await page.locator('.m-pick').nth(1).click();
await page.getByRole('button', { name: /^Bid \d/ }).click();
await page.waitForTimeout(250);
log('questions-truth after bid:', (await page.locator('h3.card-title').first().textContent()).slice(0, 60), '| log:', (await page.locator('.rr-log p').first().textContent()).slice(0, 70));

// Doubt and Bet: opening bid
await go('doubt-and-bet', 2, 6, true);
await page.getByRole('button', { name: /^Bid \d/ }).click();
await page.waitForTimeout(300);
log('doubt-bet after bid:', (await page.locator('h3.card-title').first().textContent()).slice(0, 70));

// Russian Roulette: one action
await go('russian-roulette', 3, 2, true);
await page.locator('.m-opt').nth(2).click();
await page.waitForTimeout(250);
log('roulette after peek:', (await page.locator('.solo-strip-label').textContent()).slice(0, 50), '| log:', (await page.locator('.rr-log p').first().textContent()).slice(0, 70));

// Auction Bingo: bid
await go('auction-bingo', 3, 4, true);
await page.locator('.m-picks').nth(1).locator('.m-pick').first().click();
await page.getByRole('button', { name: /^Bid \d+ on/ }).click();
await page.waitForTimeout(250);
log('auction bingo:', (await page.locator('.solo-strip-label').textContent()).slice(0, 40), '| log:', (await page.locator('.rr-log p').first().textContent()).slice(0, 70));

// Gem Black Market: swap with a player then reveal
await go('gem-black-market', 3, 3, true);
await page.locator('.gb-cardx').first().click();
await page.waitForTimeout(300);
log('gem reveal:', (await page.locator('.verdict-title').textContent()).slice(0, 50));

// Flags: skip to grid, mark 5
await go('flags', 3, 5, true);
await page.getByRole('button', { name: /Skip to the grid/ }).click();
await page.waitForTimeout(200);
for (let i = 0; i < 5; i++) await page.locator('.fl-cell').nth(i).click();
await page.waitForTimeout(400);
log('flags result:', (await page.locator('.verdict-title').textContent()).slice(0, 50));

// Hit Stay: reveal card, stay
await go('hit-stay', 3, 6, true);
await page.locator('.ro-hand .ro-card').first().click();
await page.waitForTimeout(200);
await page.getByRole('button', { name: /^Stay/ }).click();
await page.waitForTimeout(200);
log('hit-stay result:', (await page.locator('.m-scores').textContent()).replace(/\s+/g, ' ').slice(0, 80));

// Traffic Light: fill a guess and lock
await go('equation-traffic-light', 3, 7, true);
for (let i = 0; i < 9; i++) await page.locator('.tl-key').nth(i % 10).click();
await page.getByRole('button', { name: /Lock this guess/ }).click();
await page.waitForTimeout(200);
log('traffic:', (await page.locator('.tl-row').first().textContent()).slice(0, 20), '| rows:', await page.locator('.tl-row').count());

// Color Link: select a start dot and draw two cells
await go('color-link', 3, 7, true);
await page.locator('.cl-cell.end').first().click();
await page.waitForTimeout(100);
log('color-link selected:', (await page.locator('.solo-strip-sub').textContent()).slice(0, 50));

log('errors:', errors.length, errors.slice(0, 6));
await browser.close();
