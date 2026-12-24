import { useEffect, useRef, useState } from 'react';
import { IntroCard, ResultCard, SoloFrame, fmtTotal, useBest, type SoloProps } from './kit';
import { useNow } from '../components/ui';
import { mulberry32, randomSeed } from '../lib/rng';
import { cn } from '../lib/util';

export interface LoopPuzzle {
  n: number;
  inside: boolean[];
  solH: boolean[]; // (n+1) * n
  solV: boolean[]; // n * (n+1)
  clues: (number | null)[]; // n * n
}

function boundaryEdges(inside: boolean[], n: number): { H: boolean[]; V: boolean[]; loopOk: boolean } {
  const H = new Array<boolean>((n + 1) * n).fill(false);
  const V = new Array<boolean>(n * (n + 1)).fill(false);
  const cell = (r: number, c: number) => (r >= 0 && r < n && c >= 0 && c < n ? inside[r * n + c] : false);
  for (let r = 0; r <= n; r++) {
    for (let c = 0; c < n; c++) H[r * n + c] = cell(r - 1, c) !== cell(r, c);
  }
  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n; c++) V[r * (n + 1) + c] = cell(r, c - 1) !== cell(r, c);
  }
  // vertex degrees 0 or 2
  let edges = 0;
  let bad = false;
  for (let r = 0; r <= n; r++) {
    for (let c = 0; c <= n; c++) {
      let deg = 0;
      if (c > 0 && H[r * n + (c - 1)]) deg++;
      if (c < n && H[r * n + c]) deg++;
      if (r > 0 && V[(r - 1) * (n + 1) + c]) deg++;
      if (r < n && V[r * (n + 1) + c]) deg++;
      if (deg !== 0 && deg !== 2) bad = true;
    }
  }
  for (const e of H) if (e) edges++;
  for (const e of V) if (e) edges++;
  return { H, V, loopOk: !bad && edges > 0 };
}

/** Validates a drawn fence against clues. */
export function fenceStatus(p: LoopPuzzle, H: boolean[], V: boolean[]): { solved: boolean; msg: string } {
  const n = p.n;
  let edges = 0;
  for (const e of H) if (e) edges++;
  for (const e of V) if (e) edges++;
  if (edges === 0) return { solved: false, msg: 'Tap between two dots to draw a line. Tap a line again to erase it.' };

  // clues
  let wrongClues = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const clue = p.clues[r * n + c];
      if (clue === null) continue;
      let cnt = 0;
      if (H[r * n + c]) cnt++;
      if (H[(r + 1) * n + c]) cnt++;
      if (V[r * (n + 1) + c]) cnt++;
      if (V[r * (n + 1) + c + 1]) cnt++;
      if (cnt !== clue) wrongClues++;
    }
  }
  if (wrongClues > 0) {
    return { solved: false, msg: `${wrongClues} numbered square${wrongClues === 1 ? ' doesn’t' : 's don’t'} match the fence yet.` };
  }

  // vertex degrees
  let badVertex = false;
  for (let r = 0; r <= n && !badVertex; r++) {
    for (let c = 0; c <= n; c++) {
      let deg = 0;
      if (c > 0 && H[r * n + (c - 1)]) deg++;
      if (c < n && H[r * n + c]) deg++;
      if (r > 0 && V[(r - 1) * (n + 1) + c]) deg++;
      if (r < n && V[r * (n + 1) + c]) deg++;
      if (deg !== 0 && deg !== 2) {
        badVertex = true;
        break;
      }
    }
  }
  if (badVertex) return { solved: false, msg: 'Every dot on the fence needs exactly two lines meeting it.' };

  // single loop: BFS over used vertices via edges
  const adj = new Map<number, number[]>();
  const addAdj = (a: number, b: number) => {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push(b);
    adj.get(b)!.push(a);
  };
  for (let r = 0; r <= n; r++) {
    for (let c = 0; c < n; c++) {
      if (H[r * n + c]) addAdj(r * (n + 1) + c, r * (n + 1) + c + 1);
    }
  }
  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n; c++) {
      if (V[r * (n + 1) + c]) addAdj(r * (n + 1) + c, (r + 1) * (n + 1) + c);
    }
  }
  const start = adj.keys().next().value as number | undefined;
  if (start === undefined) return { solved: false, msg: 'Keep going.' };
  const seen = new Set<number>([start]);
  const stack = [start];
  let visitedEdges = 0;
  while (stack.length) {
    const cur = stack.pop()!;
    for (const nb of adj.get(cur) || []) {
      visitedEdges++;
      if (!seen.has(nb)) {
        seen.add(nb);
        stack.push(nb);
      }
    }
  }
  if (visitedEdges / 2 !== edges || seen.size !== adj.size) {
    return { solved: false, msg: 'The numbers are happy, but that is more than one loop. One closed fence only.' };
  }
  return { solved: true, msg: 'One closed loop, every number satisfied.' };
}

function validRegion(inside: boolean[], n: number): boolean {
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const a = inside[r * n + c];
      const b = inside[r * n + c + 1];
      const d = inside[(r + 1) * n + c];
      const e = inside[(r + 1) * n + c + 1];
      if ((a && e && !b && !d) || (b && d && !a && !e)) return false;
    }
  }
  return true;
}

export function makeLoopPuzzle(seed: number, n: number): LoopPuzzle {
  const rnd = mulberry32(seed >>> 0 || 1);
  for (let attempt = 0; attempt < 400; attempt++) {
    const inside = new Array<boolean>(n * n).fill(false);
    const target = Math.round(n * n * (0.3 + rnd() * 0.14));
    let r = Math.floor(rnd() * n);
    let c = Math.floor(rnd() * n);
    inside[r * n + c] = true;
    let size = 1;
    let guard = 0;
    while (size < target && guard++ < 300) {
      const borders: number[] = [];
      for (let i = 0; i < n * n; i++) {
        if (!inside[i]) continue;
        const rr = Math.floor(i / n);
        const cc = i % n;
        const nbrs = [
          rr > 0 ? i - n : -1,
          rr < n - 1 ? i + n : -1,
          cc > 0 ? i - 1 : -1,
          cc < n - 1 ? i + 1 : -1,
        ];
        for (const nb of nbrs) if (nb >= 0 && !inside[nb]) borders.push(nb);
      }
      if (!borders.length) break;
      const pick = borders[Math.floor(rnd() * borders.length)];
      const trial = inside.slice();
      trial[pick] = true;
      if (!validRegion(trial, n)) continue;
      inside[pick] = true;
      size++;
    }
    if (size < target - 2) continue;
    if (!validRegion(inside, n)) continue;
    const { H, V, loopOk } = boundaryEdges(inside, n);
    if (!loopOk) continue;
    // clues
    const clues: (number | null)[] = new Array(n * n).fill(null);
    const counts = new Array<number>(n * n).fill(0);
    for (let rr = 0; rr < n; rr++) {
      for (let cc = 0; cc < n; cc++) {
        let cnt = 0;
        if (H[rr * n + cc]) cnt++;
        if (H[(rr + 1) * n + cc]) cnt++;
        if (V[rr * (n + 1) + cc]) cnt++;
        if (V[rr * (n + 1) + cc + 1]) cnt++;
        counts[rr * n + cc] = cnt;
      }
    }
    let revealed = 0;
    for (let i = 0; i < n * n; i++) {
      const cnt = counts[i];
      const roll = rnd();
      if (cnt >= 1 && cnt <= 3 && roll < 0.86) {
        clues[i] = cnt;
        revealed++;
      } else if (cnt === 0 && roll < 0.24) {
        clues[i] = 0;
        revealed++;
      } else if (cnt === 4 && roll < 0.3) {
        clues[i] = 4;
        revealed++;
      }
    }
    if (revealed < 8) {
      for (let i = 0; i < n * n && revealed < 9; i++) {
        if (clues[i] === null && counts[i] >= 1 && counts[i] <= 3) {
          clues[i] = counts[i];
          revealed++;
        }
      }
    }
    if (revealed >= 8) return { n, inside, solH: H, solV: V, clues };
  }
  // Fallback: a 2x2 block in the corner (always valid)
  const inside = new Array<boolean>(n * n).fill(false);
  for (let rr = 1; rr <= 2; rr++) for (let cc = 1; cc <= 2; cc++) inside[rr * n + cc] = true;
  const { H, V } = boundaryEdges(inside, n);
  const clues: (number | null)[] = new Array(n * n).fill(null);
  for (let i = 0; i < n * n; i++) clues[i] = 0;
  for (let rr = 0; rr < n; rr++) {
    for (let cc = 0; cc < n; cc++) {
      let cnt = 0;
      if (H[rr * n + cc]) cnt++;
      if (H[(rr + 1) * n + cc]) cnt++;
      if (V[rr * (n + 1) + cc]) cnt++;
      if (V[rr * (n + 1) + cc + 1]) cnt++;
      clues[rr * n + cc] = cnt >= 1 && cnt <= 3 ? cnt : rr === 1 && cc === 1 ? 4 : null;
    }
  }
  return { n, inside, solH: H, solV: V, clues };
}

const SIZES = [5, 6, 6];
const ROUNDS = SIZES.length;

type Stage = 'intro' | 'play' | 'solved' | 'done';

export function LoopFenceGame({ meta, onBack, onRules }: SoloProps) {
  const [stage, setStage] = useState<Stage>('intro');
  const [round, setRound] = useState(0);
  const [puzzle, setPuzzle] = useState<LoopPuzzle | null>(null);
  const [H, setH] = useState<boolean[]>([]);
  const [V, setV] = useState<boolean[]>([]);
  const [msg, setMsg] = useState<string>('Tap between two dots to draw a line. Tap a line again to erase it.');
  const [startedAt, setStartedAt] = useState(0);
  const [roundStart, setRoundStart] = useState(0);
  const [endedAt, setEndedAt] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const seedRef = useRef(randomSeed());
  const now = useNow(500);
  const [best, submitBest] = useBest('loop-fence');

  const nextSeed = () => {
    seedRef.current = (Math.imul(seedRef.current || 1, 1664525) + 1013904223) >>> 0;
    return seedRef.current;
  };

  const openRound = (idx: number, t0?: number) => {
    const n = SIZES[idx];
    const p = makeLoopPuzzle(nextSeed(), n);
    setPuzzle(p);
    setRound(idx);
    setH(new Array((n + 1) * n).fill(false));
    setV(new Array(n * (n + 1)).fill(false));
    setMsg('Tap between two dots to draw a line. Tap a line again to erase it.');
    setRoundStart(Date.now());
    if (t0 !== undefined) setStartedAt(t0);
    setStage('play');
  };

  const begin = () => {
    const t = Date.now();
    setEndedAt(0);
    setNewBest(false);
    openRound(0, t);
  };

  const tapH = (i: number) => {
    if (stage !== 'play') return;
    setH((prev) => prev.map((v, k) => (k === i ? !v : v)));
    setMsg('Tap between two dots to draw a line. Tap a line again to erase it.');
  };
  const tapV = (i: number) => {
    if (stage !== 'play') return;
    setV((prev) => prev.map((v, k) => (k === i ? !v : v)));
    setMsg('Tap between two dots to draw a line. Tap a line again to erase it.');
  };

  const check = () => {
    if (stage !== 'play' || !puzzle) return;
    const st = fenceStatus(puzzle, H, V);
    setMsg(st.msg);
    if (st.solved) {
      if (round + 1 >= ROUNDS) {
        const t = Date.now();
        setEndedAt(t);
        setNewBest(submitBest(t - startedAt));
        setStage('done');
      } else {
        setStage('solved');
      }
    }
  };

  const clear = () => {
    if (!puzzle) return;
    setH(new Array((puzzle.n + 1) * puzzle.n).fill(false));
    setV(new Array(puzzle.n * (puzzle.n + 1)).fill(false));
    setMsg('Cleared. Tap between two dots to draw a line.');
  };

  useEffect(() => {
    if (stage !== 'play') return;
    // no auto-solve; nothing to poll
  }, [stage, now]);

  if (stage === 'intro') {
    return (
      <SoloFrame title="Loop Fence Puzzle" sub="Season 3 · Day 3 · Exile match" onBack={onBack} onRules={onRules}>
        <IntroCard stamp="Exile match" tone="ink" title="Loop Fence Puzzle">
          <p className="setup-lede">{meta.brief}</p>
          <ol className="intro-steps">
            <li>Tap between two dots to draw a line. Tap a line again to erase it.</li>
            <li>Every numbered square must end up with exactly that many of its four sides drawn.</li>
            <li>All the lines must join into one single closed loop — no branches, no second loop.</li>
            <li>Three loops: 5×5, then two 6×6. Checks are free; your score is the total time.</li>
          </ol>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 14 }} onClick={begin}>
            Start loop 1
          </button>
          {best !== null && <p className="best-line">Best on this device: {fmtTotal(best)}</p>}
        </IntroCard>
      </SoloFrame>
    );
  }

  if (stage === 'done') {
    const used = endedAt - startedAt;
    return (
      <SoloFrame title="Loop Fence Puzzle" sub="Season 3 · Day 3 · Exile match" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp="Three loops closed"
          tone="cure"
          title="Every fence came out whole."
          reason={`Three single loops, every number satisfied, in ${fmtTotal(used)}.${newBest ? ' A new best on this device.' : ''}`}
          stats={[
            { label: 'Loops closed', value: '3 / 3' },
            { label: 'Total time', value: fmtTotal(used) },
          ]}
          actions={
            <>
              <button className="btn btn-ink" onClick={begin}>
                Three new loops
              </button>
              <button className="btn btn-line" onClick={onBack}>
                Back to Day 3
              </button>
            </>
          }
        />
      </SoloFrame>
    );
  }

  if (!puzzle) return null;
  const n = puzzle.n;
  const SIZE = 340;
  const PAD = 24;
  const STEP = (SIZE - 2 * PAD) / n;
  const vx = (c: number) => PAD + c * STEP;
  const vy = (r: number) => PAD + r * STEP;
  const hKey = (r: number, c: number) => r * n + c;
  const vKey = (r: number, c: number) => r * (n + 1) + c;

  const lines: React.ReactNode[] = [];
  // drawn lines first
  for (let r = 0; r <= n; r++) {
    for (let c = 0; c < n; c++) {
      if (H[hKey(r, c)]) {
        lines.push(<line key={`hd${r}-${c}`} x1={vx(c)} y1={vy(r)} x2={vx(c + 1)} y2={vy(r)} stroke="#15201B" strokeWidth="4.6" strokeLinecap="round" />);
      }
    }
  }
  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n; c++) {
      if (V[vKey(r, c)]) {
        lines.push(<line key={`vd${r}-${c}`} x1={vx(c)} y1={vy(r)} x2={vx(c)} y2={vy(r + 1)} stroke="#15201B" strokeWidth="4.6" strokeLinecap="round" />);
      }
    }
  }
  // hit areas last so they sit above drawn lines (rects keep the touch target solid)
  const hits: React.ReactNode[] = [];
  if (stage === 'play') {
    for (let r = 0; r <= n; r++) {
      for (let c = 0; c < n; c++) {
        hits.push(
          <rect
            key={`hh${r}-${c}`}
            x={vx(c) - 7}
            y={vy(r) - 10}
            width={STEP + 14}
            height={20}
            rx={6}
            className="lf-hit"
            onClick={() => tapH(hKey(r, c))}
          >
            <title>{`Line row ${r + 1}, column ${c + 1}`}</title>
          </rect>,
        );
      }
    }
    for (let r = 0; r < n; r++) {
      for (let c = 0; c <= n; c++) {
        hits.push(
          <rect
            key={`vh${r}-${c}`}
            x={vx(c) - 10}
            y={vy(r) - 7}
            width={20}
            height={STEP + 14}
            rx={6}
            className="lf-hit"
            onClick={() => tapV(vKey(r, c))}
          >
            <title>{`Line column ${c + 1}, row ${r + 1}`}</title>
          </rect>,
        );
      }
    }
  }

  return (
    <SoloFrame title="Loop Fence Puzzle" sub="Season 3 · Day 3 · Exile match" onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">
            Loop {round + 1} of {ROUNDS} · {n}×{n}
          </span>
          <span className="solo-strip-sub">One closed fence, every number matched</span>
        </div>
        <span className="solo-clock display num">{fmtTotal(now - startedAt)}</span>
      </div>

      <section className="paper lf-card">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="lf-svg" role="group" aria-label={`Loop fence grid, ${n} by ${n}`}>
          <rect x={PAD} y={PAD} width={n * STEP} height={n * STEP} fill="rgba(21,32,27,.045)" rx="4" />
          {Array.from({ length: n * n }, (_, i) => {
            const clue = puzzle.clues[i];
            if (clue === null) return null;
            const r = Math.floor(i / n);
            const c = i % n;
            return (
              <text
                key={i}
                x={vx(c) + STEP / 2}
                y={vy(r) + STEP / 2 + STEP * 0.13}
                textAnchor="middle"
                fontFamily="Fraunces Variable, Georgia, serif"
                fontWeight="750"
                fontSize={Math.min(24, STEP * 0.44)}
                fill="#15201B"
              >
                {clue}
              </text>
            );
          })}
          {lines}
          {hits}
          {Array.from({ length: (n + 1) * (n + 1) }, (_, i) => {
            const r = Math.floor(i / (n + 1));
            const c = i % (n + 1);
            return <circle key={i} cx={vx(c)} cy={vy(r)} r="3.4" fill="#15201B" pointerEvents="none" />;
          })}
        </svg>
      </section>

      <p className={cn('eq-feedback', msg.includes('One closed loop') ? 'ok' : 'muted')} aria-live="polite">
        {msg}
      </p>

      {stage === 'play' && (
        <div className="btn-row">
          <button className="btn btn-ink btn-sm" onClick={check}>
            Check fence
          </button>
          <button className="btn btn-line-felt btn-sm" onClick={clear}>
            Clear
          </button>
        </div>
      )}

      {stage === 'solved' && (
        <section className="paper">
          <div className="row-between">
            <h3 className="card-title">Loop closed.</h3>
            <span className="muted num">{fmtTotal(Date.now() - roundStart)} on this one</span>
          </div>
          <button className="btn btn-ink btn-block" style={{ marginTop: 12 }} onClick={() => openRound(round + 1)}>
            Next loop ({round + 2} of {ROUNDS})
          </button>
        </section>
      )}
    </SoloFrame>
  );
}
