const CX = 180;
const CY = 150;
const RX = 146;
const RY = 104;

function tokenPos(i: number): [number, number] {
  const a = ((-90 + i * 30) * Math.PI) / 180;
  return [CX + RX * Math.cos(a), CY + RY * Math.sin(a)];
}

/** The hero illustration: the show's table seen from above. 12 numbered tokens in a ring, a virus thread, and a puzzle in progress. */
export function TableScene() {
  const infected = 9; // token number 10
  const cw = (infected + 1) % 12; // 11
  const ccw = (infected + 11) % 12; // 9
  const [ix, iy] = tokenPos(infected);
  const [cx1, cy1] = tokenPos(cw);
  const [cx2, cy2] = tokenPos(ccw);

  const tokens = Array.from({ length: 12 }, (_, i) => {
    const [x, y] = tokenPos(i);
    const n = i + 1;
    const isInf = i === infected;
    const isNext = i === cw || i === ccw;
    return (
      <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
        {isNext && (
          <circle r="21.5" fill="none" stroke="#FF8A63" strokeWidth="1.8" strokeDasharray="4 4" opacity="0.95" />
        )}
        <g className={isInf ? 'hero-token hero-token-hot' : 'hero-token'}>
          <circle r="16.5" fill={isInf ? '#EA5A36' : '#F3E7CE'} stroke={isInf ? '#7A2410' : 'rgba(21,32,27,.4)'} strokeWidth="1.4" />
          <text
            y="6.2"
            textAnchor="middle"
            fontFamily="Fraunces Variable, Georgia, serif"
            fontStyle="normal"
            fontWeight="750"
            fontSize="17.5"
            fill={isInf ? '#1C0E07' : '#15201B'}
          >
            {n}
          </text>
        </g>
      </g>
    );
  });

  // puzzle in progress, 5 x 4 cells of 23px, centred on the table
  const cell = 23;
  const x0 = CX - 2.5 * cell;
  const y0 = CY - 2 * cell;
  const sil = new Set([
    '0,1', '0,2', '0,3',
    '1,0', '1,1', '1,2', '1,3',
    '2,1', '2,2', '2,3', '2,4',
    '3,2', '3,3',
  ]);
  const mustard = new Set(['0,1', '0,2', '0,3', '1,1']);
  const coral = new Set(['2,1', '2,2', '2,3']);
  const puzzleCells: { key: string; r: number; c: number }[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      const key = `${r},${c}`;
      if (sil.has(key)) puzzleCells.push({ key, r, c });
    }
  }

  const threadD = `M ${cx2.toFixed(1)} ${cy2.toFixed(1)} A ${RX} ${RY} 0 0 1 ${ix.toFixed(1)} ${iy.toFixed(1)} A ${RX} ${RY} 0 0 1 ${cx1.toFixed(1)} ${cy1.toFixed(1)}`;

  return (
    <svg
      className="table-scene"
      viewBox="0 0 360 300"
      role="img"
      aria-label="An oval green card table seen from above. Twelve numbered tokens sit around its rim; number ten is marked in vermilion and a red thread runs from it to its two neighbours. In the middle, a puzzle shape is half filled with mustard and coral pieces."
    >
      <ellipse cx="180" cy="160" rx="174" ry="130" fill="rgba(0,0,0,.34)" />
      <ellipse cx="180" cy="150" rx="170" ry="126" fill="#164035" stroke="rgba(226,176,74,.6)" strokeWidth="2.4" />
      <ellipse cx="180" cy="150" rx="160" ry="116" fill="none" stroke="rgba(226,176,74,.2)" strokeWidth="1.2" />
      <ellipse cx="160" cy="112" rx="118" ry="62" fill="rgba(255,255,255,.028)" />

      {/* the virus thread */}
      <path className="hero-thread" d={threadD} fill="none" stroke="#FF7A52" strokeWidth="3.4" strokeLinecap="round" />

      {tokens}

      {/* puzzle in progress */}
      <g>
        {puzzleCells.map(({ key, r, c }) => {
          const x = x0 + c * cell + 1.4;
          const y = y0 + r * cell + 1.4;
          const isMustard = mustard.has(key);
          const isCoral = coral.has(key);
          if (isMustard || isCoral) {
            return (
              <rect
                key={key}
                x={x}
                y={y}
                width={cell - 2.8}
                height={cell - 2.8}
                rx="3"
                fill={isMustard ? '#E2B04A' : '#EA5A36'}
                stroke="rgba(0,0,0,.3)"
                strokeWidth="1.2"
              />
            );
          }
          return (
            <rect
              key={key}
              x={x}
              y={y}
              width={cell - 2.8}
              height={cell - 2.8}
              rx="3"
              fill="rgba(243,231,206,.07)"
              stroke="rgba(243,231,206,.46)"
              strokeWidth="1.3"
              strokeDasharray="3.2 3.2"
            />
          );
        })}
        {/* a tiny anchor mark on the first placed piece */}
        <circle cx={x0 + 1 * cell + 1.4 + 5} cy={y0 + 0 * cell + 1.4 + 5} r="1.9" fill="#15201B" opacity=".8" />
        <circle cx={x0 + 1 * cell + 5} cy={y0 + 2 * cell + 5} r="1.9" fill="#15201B" opacity=".8" />
      </g>

      {/* loose tiles waiting on the felt */}
      <g transform="translate(62 214) rotate(-16)" opacity="0.96">
        <rect x="0" y="0" width="19" height="19" rx="2.6" fill="#8BAA4A" stroke="rgba(0,0,0,.3)" strokeWidth="1.1" />
        <rect x="19" y="0" width="19" height="19" rx="2.6" fill="#8BAA4A" stroke="rgba(0,0,0,.3)" strokeWidth="1.1" />
      </g>
      <g transform="translate(268 186) rotate(13)" opacity="0.96">
        <rect x="0" y="0" width="18" height="18" rx="2.6" fill="#B58BC9" stroke="rgba(0,0,0,.3)" strokeWidth="1.1" />
        <rect x="0" y="18" width="18" height="18" rx="2.6" fill="#B58BC9" stroke="rgba(0,0,0,.3)" strokeWidth="1.1" />
        <rect x="18" y="18" width="18" height="18" rx="2.6" fill="#B58BC9" stroke="rgba(0,0,0,.3)" strokeWidth="1.1" />
      </g>

      {/* a docket on the felt */}
      <g transform="translate(203 226) rotate(3.5)">
        <rect x="0" y="1.5" width="112" height="34" rx="3" fill="rgba(0,0,0,.3)" />
        <rect x="0" y="0" width="112" height="34" rx="3" fill="#F3E7CE" />
        <circle cx="11" cy="11" r="2.6" fill="#C6411D" />
        <text x="19" y="15" fontFamily="Karla Variable, sans-serif" fontWeight="800" fontSize="11.5" fill="#15201B">
          Round 2
        </text>
        <text x="19" y="28" fontFamily="Karla Variable, sans-serif" fontWeight="600" fontSize="11" fill="#42544B">
          2 infected
        </text>
      </g>
    </svg>
  );
}
