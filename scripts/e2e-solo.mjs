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
const overflow = async (label) => {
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
const go = async (hash) => {
  await page.goto(BASE + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(300);
};

// 1. Fragments
await go('#/s1/day2/fragments');
await page.getByRole('button', { name: 'Bring in the ward' }).click();
await page.waitForTimeout(250);
log('fragments: beds', await page.locator('.ward-bed').count(), '| notice:', (await page.locator('.ward-notice').textContent()).replace(/\s+/g, ' ').slice(0, 70));
await overflow('fragments ward');
await page.getByRole('button', { name: /Hide the ward/ }).click();
await page.waitForTimeout(250);
log('  q1:', (await page.locator('.fm-q').textContent()).slice(0, 60), '| options', await page.locator('.fm-option').count());
await overflow('fragments quiz');
await page.locator('.fm-option').first().click();
await page.waitForTimeout(500);
log('  after answer: q =', (await page.locator('.fm-q').textContent().catch(() => 'RESULTS')), '| verdict =', await page.locator('.verdict-title').textContent().catch(() => 'none'));

// 2. Word Tower
await go('#/s1/day3/word-tower');
await page.getByRole('button', { name: 'Deal the first theme' }).click();
await page.waitForTimeout(250);
const tiles0 = await page.locator('.wt-tile').count();
await page.locator('.wt-tile').first().click();
await page.waitForTimeout(120);
log('word-tower: cols', await page.locator('.wt-col').count(), '| tiles', tiles0, '->', await page.locator('.wt-tile').count(), '| letters in towers', await page.locator('.wt-letter').count());
await page.getByRole('button', { name: 'Check towers' }).click();
await page.waitForTimeout(150);
log('  check msg:', (await page.locator('.eq-feedback').textContent()).slice(0, 80));
await overflow('word tower');

// 3. Scale Game
await go('#/s1/day4/scale');
log('scale: pans', await page.locator('.sc-pan').count(), '| clue:', (await page.locator('.sc-clue .card-note').textContent()).replace(/\s+/g, ' ').slice(0, 70));
await page.locator('.sc-pan').first().click();
await page.waitForTimeout(200);
const plus = page.locator('.sc-sheet-row').first().locator('.sc-step').nth(1);
await plus.click();
await plus.click();
await page.getByRole('button', { name: 'Done with this pan' }).click();
await page.waitForTimeout(150);
log('  pending:', (await page.locator('.eq-feedback').textContent()).slice(0, 70));
await page.getByRole('button', { name: 'Weigh the scales' }).click();
await page.waitForTimeout(250);
log('  after weigh: strip =', (await page.locator('.solo-strip').textContent()).replace(/\s+/g, ' ').slice(0, 70), '| tilts:', await page.locator('.sc-tilt').allTextContents());
await overflow('scale');

// 4. Montage
await go('#/s1/day5/montage');
await page.getByRole('button', { name: 'Start the slideshow' }).click();
await page.waitForTimeout(300);
log('montage: face visible', await page.locator('.mg-stage svg').count());
await page.keyboard.press('Space');
await page.waitForTimeout(150);
log('  after space: pens on', await page.locator('.mg-pen.on').count(), '| feedback:', (await page.locator('.eq-feedback').textContent()).slice(0, 60));
await page.waitForTimeout(3200);
log('  next face:', (await page.locator('.solo-strip-label').textContent()).replace(/\s+/g, ' '));
await overflow('montage');

// 5. Blind Gomoku
await go('#/s1/day6/blind-gomoku');
await page.getByRole('button', { name: 'Take the first move' }).click();
await page.waitForTimeout(200);
log('blind-gomoku: cells', await page.locator('.bg-cell').count(), '| palette enabled before pick:', await page.locator('.bg-color').first().isEnabled());
await page.locator('.bg-cell').nth(90).click();
await page.locator('.bg-color').first().click();
await page.waitForTimeout(900);
log('  stones after one round:', await page.locator('.bg-stone').count(), '| last ringed:', await page.locator('.bg-cell.last').count(), '| label:', (await page.locator('.solo-strip-label').textContent()).replace(/\s+/g, ' '));
await overflow('blind gomoku');

// 6. Knight's Tour
await go('#/s2/day2/knights-tour');
await page.getByRole('button', { name: 'Start the clock' }).click();
await page.waitForTimeout(200);
const nextN = await page.locator('.kt-cell.next').count();
await page.locator('.kt-cell.next').first().click();
await page.waitForTimeout(250);
log('knights-tour: next moves', nextN, '| visited', await page.locator('.kt-cell.visited').count(), '| sub:', (await page.locator('.solo-strip-sub').textContent()).slice(0, 50));
await overflow('knights tour');

// 7. Equation Pyramid
await go('#/s2/day6/equation-pyramid');
await page.getByRole('button', { name: 'Start board 1' }).click();
await page.waitForTimeout(200);
log('equation: tiles', await page.locator('.eq-tile').count(), '| target', await page.locator('.eq-target-num').textContent());
await page.locator('.eq-tile').nth(0).click();
await page.locator('.eq-tile').nth(1).click();
await page.locator('.eq-tile').nth(2).click();
await page.waitForTimeout(200);
log('  feedback:', (await page.locator('.eq-feedback').textContent()).slice(0, 80));
await overflow('equation');

// 8. Count the Cubes
await go('#/s3/day1/count-cubes');
await page.getByRole('button', { name: 'Start counting' }).click();
await page.waitForTimeout(250);
await page.locator('.cc-input').fill('99');
await page.getByRole('button', { name: 'Lock in' }).click();
await page.waitForTimeout(200);
log('count-cubes: svg', await page.locator('.cc-svg').count(), '| feedback:', (await page.locator('.cc-ok, .cc-bad').textContent()).slice(0, 70));
await page.getByRole('button', { name: 'Next pile' }).click();
await page.waitForTimeout(150);
log('  now:', (await page.locator('.solo-strip-label').textContent()).replace(/\s+/g, ' '));
await overflow('count cubes');

// 9. Count the Rectangles
await go('#/s3/day1/count-rectangles');
await page.getByRole('button', { name: 'Start grid 1' }).click();
await page.waitForTimeout(200);
log('count-rect: cells', await page.locator('.cr-cell').count(), '| target', await page.locator('.cr-target b').textContent());
await page.locator('.cr-cell').nth(0).click();
await page.locator('.cr-cell').nth(1).click();
await page.waitForTimeout(200);
log('  feedback:', (await page.locator('.eq-feedback').textContent()).slice(0, 70));
await overflow('count rect');

// 10. Spot the Difference
await go('#/s3/day2/spot-difference');
await page.getByRole('button', { name: 'Show me the picture' }).click();
await page.waitForTimeout(200);
log('spot-diff: cells', await page.locator('.sd-cell').count(), '| glyphs', await page.locator('.sd-cell svg').count());
await page.getByRole('button', { name: /I.m ready/ }).click();
await page.waitForTimeout(200);
for (let i = 0; i < 5; i++) await page.locator('.sd-cell.tappable').nth(i).click();
await page.waitForTimeout(600);
log('  result:', (await page.locator('.paper').last().textContent()).replace(/\s+/g, ' ').slice(0, 80));
await overflow('spot difference');

// 11. Loop Fence Puzzle
await go('#/s3/day3/loop-fence');
await page.getByRole('button', { name: 'Start loop 1' }).click();
await page.waitForTimeout(200);
log('loop-fence: hit lines', await page.locator('.lf-hit').count(), '| clues', await page.locator('.lf-svg text').count());
await page.locator('.lf-hit').first().click();
await page.locator('.lf-hit').nth(1).click();
await page.getByRole('button', { name: 'Check fence' }).click();
await page.waitForTimeout(150);
log('  check msg:', (await page.locator('.eq-feedback').textContent()).slice(0, 80));
await overflow('loop fence');

log('errors:', errors.length, errors.slice(0, 6));
await browser.close();
