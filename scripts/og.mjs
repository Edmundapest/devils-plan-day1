import { launch } from './pw.mjs';
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);
const tokens = Array.from({ length: 12 }, (_, i) => {
  const a = ((-90 + i * 30) * Math.PI) / 180;
  const x = 930 + 210 * Math.cos(a), y = 320 + 150 * Math.sin(a);
  const n = i + 1;
  const hot = i === 9, next = i === 8 || i === 10;
  return `${next ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="31" fill="none" stroke="#FF8A63" stroke-width="2.4" stroke-dasharray="5 5"/>` : ''}
  <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="24" fill="${hot ? '#EA5A36' : '#F3E7CE'}" stroke="${hot ? '#7A2410' : 'rgba(21,32,27,.45)'}" stroke-width="2"/>
  <text x="${x.toFixed(1)}" y="${(y + 8.5).toFixed(1)}" text-anchor="middle" font-family="Fraunces Variable, Georgia, serif" font-weight="750" font-size="25" fill="${hot ? '#1C0E07' : '#15201B'}">${n}</text>`;
}).join('');
const pts = [8, 9, 10].map((i) => { const a = ((-90 + i * 30) * Math.PI) / 180; return [930 + 210 * Math.cos(a), 320 + 150 * Math.sin(a)]; });
const thread = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} A 210 150 0 0 1 ${pts[1][0].toFixed(1)} ${pts[1][1].toFixed(1)} A 210 150 0 0 1 ${pts[2][0].toFixed(1)} ${pts[2][1].toFixed(1)}`;
await page.evaluate(({ tokens, thread }) => {
  document.body.innerHTML = `
  <div style="position:fixed;inset:0;width:1200px;height:630px;background:#0E2A23;background-image:radial-gradient(70% 90% at 82% 30%, rgba(255,236,190,.12), transparent 62%), repeating-linear-gradient(45deg, rgba(255,255,255,.02) 0 1px, transparent 1px 4px), repeating-linear-gradient(-45deg, rgba(0,0,0,.05) 0 1px, transparent 1px 4px);color:#F3E7CE;font-family:'Karla Variable',sans-serif;overflow:hidden;">
    <div style="position:absolute;left:70px;top:62px;display:flex;align-items:center;gap:18px;">
      <div style="width:64px;height:64px;border-radius:50%;background:#EA5A36;color:#1C0E07;display:grid;place-items:center;font-family:'Fraunces Variable',serif;font-weight:800;font-size:38px;border:3px solid rgba(0,0,0,.35);box-shadow:inset 0 0 0 3px rgba(243,231,206,.32);transform:rotate(-4deg)">1</div>
      <div style="line-height:1.12">
        <div style="font-family:'Fraunces Variable',serif;font-weight:700;font-size:34px;letter-spacing:-.01em">The Devil’s Plan</div>
        <div style="font-size:20px;font-weight:650;color:rgba(243,231,206,.68)">Every season &middot; the dealer’s table</div>
      </div>
    </div>
    <div style="position:absolute;left:70px;top:186px;width:640px;">
      <div style="font-family:'Fraunces Variable',serif;font-weight:700;font-variation-settings:'opsz' 144,'SOFT' 42,'WONK' 1;font-size:122px;line-height:.9;letter-spacing:-.025em">Every day.<br/>Every season.</div>
      <p style="margin:30px 0 0;font-size:27px;line-height:1.38;color:rgba(243,231,206,.84);max-width:600px;font-weight:500">Every day of every season of The Devil&#8217;s Plan on its own page. All 58 games playable right here: with friends online, or against the house.</p>
      <div style="display:flex;gap:12px;margin-top:30px;font-weight:800;font-size:20px;">
        <span style="border:2px solid rgba(243,231,206,.4);border-radius:999px;padding:10px 20px;">All 3 seasons</span>
        <span style="border:2px solid rgba(243,231,206,.4);border-radius:999px;padding:10px 20px;">58 games</span>
        <span style="border:2px solid #E2B04A;color:#E2B04A;border-radius:999px;padding:10px 20px;">All playable</span>
      </div>
    </div>
    <svg viewBox="0 0 1200 630" width="1200" height="630" style="position:absolute;inset:0">
      <ellipse cx="935" cy="332" rx="246" ry="190" fill="rgba(0,0,0,.34)"/>
      <ellipse cx="930" cy="320" rx="240" ry="182" fill="#164035" stroke="rgba(226,176,74,.62)" stroke-width="3.2"/>
      <ellipse cx="930" cy="320" rx="226" ry="168" fill="none" stroke="rgba(226,176,74,.2)" stroke-width="1.6"/>
      <path d="${thread}" fill="none" stroke="#FF7A52" stroke-width="5" stroke-linecap="round"/>
      ${tokens}
      <g transform="translate(930 320)">
        <rect x="-100" y="-70" width="46" height="46" rx="6" fill="#E2B04A" stroke="rgba(0,0,0,.32)" stroke-width="2"/>
        <rect x="-54" y="-70" width="46" height="46" rx="6" fill="#E2B04A" stroke="rgba(0,0,0,.32)" stroke-width="2"/>
        <rect x="-8" y="-70" width="46" height="46" rx="6" fill="#E2B04A" stroke="rgba(0,0,0,.32)" stroke-width="2"/>
        <rect x="-100" y="-24" width="46" height="46" rx="6" fill="#E2B04A" stroke="rgba(0,0,0,.32)" stroke-width="2"/>
        <rect x="-100" y="22" width="46" height="46" rx="6" fill="#EA5A36" stroke="rgba(0,0,0,.32)" stroke-width="2"/>
        <rect x="-54" y="22" width="46" height="46" rx="6" fill="#EA5A36" stroke="rgba(0,0,0,.32)" stroke-width="2"/>
        <rect x="-8" y="22" width="46" height="46" rx="6" fill="#EA5A36" stroke="rgba(0,0,0,.32)" stroke-width="2"/>
        <rect x="-54" y="-24" width="46" height="46" rx="6" fill="rgba(243,231,206,.07)" stroke="rgba(243,231,206,.5)" stroke-width="2.4" stroke-dasharray="7 6"/>
        <rect x="-8" y="-24" width="46" height="46" rx="6" fill="rgba(243,231,206,.07)" stroke="rgba(243,231,206,.5)" stroke-width="2.4" stroke-dasharray="7 6"/>
      </g>
    </svg>
    <div style="position:absolute;left:70px;bottom:48px;font-size:20px;font-weight:700;color:rgba(243,231,206,.6)">A fan-made table &middot; not affiliated with Netflix or TEO</div>
  </div>`;
}, { tokens, thread });
await page.waitForTimeout(250);
await page.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 88 });
await browser.close();
console.log('og written');
