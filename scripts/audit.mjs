import { launch, BASE, SHOTS } from './pw.mjs';
const browser = await launch();
const sizes = [{ w: 390, h: 844, name: 'mobile' }, { w: 360, h: 640, name: 'small' }, { w: 1280, h: 800, name: 'desktop' }];
for (const s of sizes) {
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 2, isMobile: s.w < 500, hasTouch: s.w < 500 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text()); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const res = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const overflow = [];
    document.querySelectorAll('body *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') return;
      if (r.right > vw + 1.5 || r.left < -1.5) {
        overflow.push({ tag: el.tagName, cls: (el.getAttribute('class') || '').slice(0, 50), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) });
      }
    });
    const pick = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), fs: cs.fontSize, ff: cs.fontFamily.split(',')[0], lh: cs.lineHeight, color: cs.color, bg: cs.backgroundColor };
    };
    return {
      sw: document.documentElement.scrollWidth, vw, sh: document.documentElement.scrollHeight,
      overflow: overflow.slice(0, 12),
      h1: pick('.hero-copy h1'), lede: pick('.hero-copy p'), scene: pick('.table-scene'), invite: pick('.invite'), inviteTitle: pick('.invite-title'), inviteBlurb: pick('.invite-blurb'),
      cta: pick('.invite-actions .btn'), head: pick('.home-top'),
    };
  });
  console.log('=====', s.name, JSON.stringify({ sw: res.sw, vw: res.vw, sh: res.sh }));
  console.log('overflow', JSON.stringify(res.overflow));
  for (const k of ['h1', 'lede', 'scene', 'invite', 'inviteTitle', 'inviteBlurb', 'cta', 'head']) console.log(k, JSON.stringify(res[k]));
  await ctx.close();
}
await browser.close();
