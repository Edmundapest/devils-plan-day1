import { launch, BASE } from './pw.mjs';
const browser = await launch();
const check = async (page, label) => {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const bad = [];
    const clipped = [];
    document.querySelectorAll('body *').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') return;
      if (b.right > vw + 1.5 || b.left < -1.5) bad.push(el.tagName + '.' + String(el.className).slice(0, 36) + ' l=' + Math.round(b.left) + ' r=' + Math.round(b.right));
      if ((cs.whiteSpace === 'nowrap' || cs.overflow === 'hidden') && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && !/topbar|code-input|chat|sheet|rulebook|ellipsis/i.test(el.className + ' ' + cs.textOverflow)) {
        clipped.push(el.tagName + '.' + String(el.className).slice(0, 30) + ' ' + el.scrollWidth + '>' + el.clientWidth + ' «' + (el.textContent || '').trim().slice(0, 24) + '»');
      }
    });
    return { sw: document.documentElement.scrollWidth, vw, sh: document.documentElement.scrollHeight, vh: window.innerHeight, bad: bad.slice(0, 6), clipped: clipped.slice(0, 8) };
  });
  console.log('---', label, `sw=${r.sw}/${r.vw} sh=${r.sh}/${r.vh}`);
  if (r.bad.length) console.log('   OVERFLOW', r.bad);
  if (r.clipped.length) console.log('   CLIPPED', r.clipped);
};

for (const vp of [{ w: 390, h: 844 }, { w: 360, h: 640 }]) {
  console.log('==========', vp.w + 'x' + vp.h);
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await check(page, 'home');

  // rulebook tabs
  await page.locator('.home-top .btn').click();
  await page.waitForTimeout(200);
  for (const tab of ['Virus Game', 'Cooperative Puzzle', 'Day One & sources']) {
    await page.getByRole('tab', { name: tab }).click();
    await page.waitForTimeout(120);
    await check(page, 'rulebook: ' + tab);
  }
  await page.locator('.rb-bar .iconbtn').click();

  // virus menu
  await page.locator('.invite-virus .invite-actions .btn-v').click();
  await page.waitForTimeout(250);
  await check(page, 'virus menu');
  await page.locator('.topbar .iconbtn').first().click();
  await page.waitForTimeout(150);

  // puzzle menu
  await page.locator('.invite-puzzle .invite-actions .btn-ink').click();
  await page.waitForTimeout(250);
  await check(page, 'puzzle menu');
  // puzzle local lobby 10 players
  await page.getByRole('button', { name: /Pass one phone around/ }).click();
  await page.waitForTimeout(200);
  await page.locator('#local-host-name').fill('Ana');
  await page.locator('#local-host-name').blur();
  for (const nm of ['Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo']) {
    await page.locator('#add-seat-name').fill(nm);
    await page.getByRole('button', { name: 'Add seat' }).click();
    await page.waitForTimeout(40);
  }
  await check(page, 'puzzle lobby 10');
  await page.getByRole('button', { name: 'Start the match' }).click();
  await page.waitForTimeout(400);
  await check(page, 'puzzle countdown 10 seats');
  const tb = await page.evaluate(() => { const el = document.querySelector('.turnbar'); const r = el.getBoundingClientRect(); const p = document.querySelectorAll('.seat-pip'); return { h: Math.round(r.height), pips: p.length, rows: new Set([...p].map(x => Math.round(x.getBoundingClientRect().top))).size }; });
  console.log('   turnbar (10 seats):', JSON.stringify(tb));
  await page.waitForTimeout(3300);
  await check(page, 'puzzle solving 10 seats');
  const lay = await page.evaluate(() => { const g = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }; return { vh: innerHeight, board: g('.pz-board'), controls: g('.pz-controls'), tray: g('.pz-tray'), docH: document.documentElement.scrollHeight }; });
  console.log('   layout 10 seats:', JSON.stringify(lay));
  await ctx.close();
}

// virus 12 seats lobby + round at 360
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.locator('.invite-virus .invite-sub-actions .btn-line').click();
  await page.waitForTimeout(250);
  await page.locator('#local-host-name').fill('Ana');
  await page.locator('#local-host-name').blur();
  for (const nm of ['Bo', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kai', 'Lou']) {
    await page.locator('#add-seat-name').fill(nm);
    await page.getByRole('button', { name: 'Add seat' }).click();
    await page.waitForTimeout(35);
  }
  await check(page, 'virus lobby 12');
  await page.getByRole('button', { name: 'Deal the roles' }).click();
  await page.waitForTimeout(250);
  await page.locator('.reveal-hand .btn-v').click();
  await page.locator('.gate .btn-brass').click();
  await page.locator('.rolecard .hold-btn').click();
  await page.waitForTimeout(120);
  await check(page, 'virus reveal role card');
  await ctx.close();
}
await browser.close();
