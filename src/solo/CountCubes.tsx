import { useEffect, useRef, useState } from 'react';
import { IntroCard, ResultCard, SoloFrame, fmtTotal, useBest, type SoloProps } from './kit';
import { useNow } from '../components/ui';
import { mulberry32, randomSeed } from '../lib/rng';

export interface CubePile {
  heights: number[]; // 4 x 4
  total: number;
  cubes: { r: number; c: number; z: number }[];
}

export function makePile(seed: number): CubePile {
  const rnd = mulberry32(seed >>> 0 || 1);
  for (let attempt = 0; attempt < 200; attempt++) {
    const heights = new Array<number>(16).fill(0);
    const start = 5 + Math.floor(rnd() * 2) + (Math.floor(rnd() * 2) * 4); // 5,6,9,10
    heights[start] = 1 + Math.floor(rnd() * 3);
    const targetCells = 6 + Math.floor(rnd() * 3); // 6..8 footprint cells
    let occupied = 1;
    let guard = 0;
    while (occupied < targetCells && guard++ < 80) {
      const occupiedIdx = heights.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0);
      const from = occupiedIdx[Math.floor(rnd() * occupiedIdx.length)];
      const r = Math.floor(from / 4);
      const c = from % 4;
      const nbrs: number[] = [];
      if (r > 0 && !heights[from - 4]) nbrs.push(from - 4);
      if (r < 3 && !heights[from + 4]) nbrs.push(from + 4);
      if (c > 0 && !heights[from - 1]) nbrs.push(from - 1);
      if (c < 3 && !heights[from + 1]) nbrs.push(from + 1);
      if (!nbrs.length) continue;
      const pick = nbrs[Math.floor(rnd() * nbrs.length)];
      heights[pick] = 1 + Math.floor(rnd() * 4);
      occupied += 1;
    }
    const total = heights.reduce((a, b) => a + b, 0);
    const maxH = Math.max(...heights);
    if (occupied >= 6 && total >= 13 && total <= 34 && maxH >= 2 && maxH <= 4) {
      const cubes: { r: number; c: number; z: number }[] = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const h = heights[r * 4 + c];
          for (let z = 0; z < h; z++) cubes.push({ r, c, z });
        }
      }
      cubes.sort((a, b) => a.r + a.c - (b.r + b.c) || a.z - b.z);
      return { heights, total, cubes };
    }
  }
  // deterministic fallback
  const heights = [0, 2, 1, 0, 1, 3, 2, 1, 0, 2, 4, 1, 0, 1, 2, 0];
  const cubes: { r: number; c: number; z: number }[] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let z = 0; z < heights[r * 4 + c]; z++) cubes.push({ r, c, z });
  cubes.sort((a, b) => a.r + a.c - (b.r + b.c) || a.z - b.z);
  return { heights, total: heights.reduce((a, b) => a + b, 0), cubes };
}

const W = 27;
const H = 13.5;
const V = 27;
const CX = 140;
const CY = 104;

function pts(list: [number, number][]): string {
  return list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

export function CubePileSvg({ pile }: { pile: CubePile }) {
  return (
    <svg
      className="cc-svg"
      viewBox="0 0 280 250"
      role="img"
      aria-label="An isometric pile of cubes. Count every cube, including the hidden ones."
    >
      {pile.cubes.map((cb, i) => {
        const tx = CX + (cb.c - cb.r) * W;
        const ty = CY + (cb.r + cb.c) * H - cb.z * V;
        const top: [number, number][] = [
          [tx, ty],
          [tx + W, ty + H],
          [tx, ty + 2 * H],
          [tx - W, ty + H],
        ];
        const left: [number, number][] = [
          [tx - W, ty + H],
          [tx, ty + 2 * H],
          [tx, ty + 2 * H + V],
          [tx - W, ty + H + V],
        ];
        const right: [number, number][] = [
          [tx + W, ty + H],
          [tx, ty + 2 * H],
          [tx, ty + 2 * H + V],
          [tx + W, ty + H + V],
        ];
        return (
          <g key={i} stroke="rgba(21,32,27,.55)" strokeWidth="1.2" strokeLinejoin="round">
            <polygon points={pts(left)} fill="#D6C5A2" />
            <polygon points={pts(right)} fill="#B29F79" />
            <polygon points={pts(top)} fill="#F3E7CE" />
          </g>
        );
      })}
    </svg>
  );
}

const ROUNDS = 6;

export function CountCubesGame({ meta, onBack, onRules }: SoloProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [round, setRound] = useState(0);
  const [piles, setPiles] = useState<CubePile[]>([]);
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [correct, setCorrect] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [endedAt, setEndedAt] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const seedRef = useRef(randomSeed());
  const now = useNow(500);
  const [best, submitBest] = useBest('count-cubes', false);

  const nextPiles = () => {
    const out: CubePile[] = [];
    for (let i = 0; i < ROUNDS; i++) {
      seedRef.current = (Math.imul(seedRef.current || 1, 1664525) + 1013904223) >>> 0;
      out.push(makePile(seedRef.current));
    }
    return out;
  };

  const begin = () => {
    setPiles(nextPiles());
    setRound(0);
    setInput('');
    setFeedback(null);
    setCorrect(0);
    setStartedAt(Date.now());
    setEndedAt(0);
    setNewBest(false);
    setStage('play');
  };

  const pile = piles[round];
  const submit = () => {
    if (stage !== 'play' || !pile || feedback) return;
    const val = Number(input);
    if (!input.trim() || !Number.isFinite(val) || val <= 0) return;
    const ok = val === pile.total;
    if (ok) setCorrect((c) => c + 1);
    setFeedback({
      ok,
      text: ok ? `Yes — ${pile.total} cubes, hidden ones included.` : `Not quite. There are ${pile.total} cubes in the pile.`,
    });
  };

  const next = () => {
    if (round + 1 >= ROUNDS) {
      const t = Date.now();
      setEndedAt(t);
      setNewBest(submitBest(correct));
      setStage('done');
      return;
    }
    setRound(round + 1);
    setInput('');
    setFeedback(null);
  };

  useEffect(() => {
    if (stage !== 'play') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        if (feedback) next();
        else submit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (stage === 'intro') {
    return (
      <SoloFrame title="Count the Cubes" sub="Season 3 · Day 1 · Mini-game of Either Or" onBack={onBack} onRules={onRules}>
        <IntroCard stamp="Mini-game" tone="b" title="Count the Cubes">
          <p className="setup-lede">{meta.brief}</p>
          <ol className="intro-steps">
            <li>Count every cube in the pile — including the cubes you cannot see.</li>
            <li>Every cube is supported: a cube is never floating in the air.</li>
            <li>Six piles. Type the total and lock it in; speed is your tie-breaker.</li>
          </ol>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 14 }} onClick={begin}>
            Start counting
          </button>
          {best !== null && <p className="best-line">Best on this device: {best} of {ROUNDS}</p>}
        </IntroCard>
      </SoloFrame>
    );
  }

  if (stage === 'done') {
    return (
      <SoloFrame title="Count the Cubes" sub="Season 3 · Day 1 · Mini-game of Either Or" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp="Six piles"
          tone={correct === ROUNDS ? 'cure' : 'b'}
          title={correct === ROUNDS ? 'Every cube counted.' : `${correct} of ${ROUNDS} piles counted.`}
          reason={`${correct} right out of ${ROUNDS}, in ${fmtTotal(endedAt - startedAt)}.${newBest ? ' A new best on this device.' : ''}`}
          stats={[
            { label: 'Piles right', value: `${correct} / ${ROUNDS}` },
            { label: 'Time taken', value: fmtTotal(endedAt - startedAt) },
          ]}
          actions={
            <>
              <button className="btn btn-ink" onClick={begin}>
                Six fresh piles
              </button>
              <button className="btn btn-line" onClick={onBack}>
                Back to Day 1
              </button>
            </>
          }
        />
      </SoloFrame>
    );
  }

  if (!pile) return null;

  return (
    <SoloFrame title="Count the Cubes" sub="Season 3 · Day 1 · Mini-game of Either Or" onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">
            Pile {round + 1} of {ROUNDS}
          </span>
          <span className="solo-strip-sub">
            {correct} right so far · hidden cubes count
          </span>
        </div>
        <span className="solo-clock display num">{fmtTotal(now - startedAt)}</span>
      </div>

      <section className="paper count-card">
        <CubePileSvg pile={pile} />
      </section>

      {feedback ? (
        <section className="paper">
          <p className={cnFeedback(feedback.ok)}>{feedback.text}</p>
          <button className="btn btn-ink btn-block" style={{ marginTop: 12 }} onClick={next}>
            {round + 1 >= ROUNDS ? 'See the tally' : 'Next pile'}
          </button>
        </section>
      ) : (
        <form
          className="cc-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            className="input cc-input"
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
            placeholder="Total"
            inputMode="numeric"
            pattern="[0-9]*"
            aria-label="Total number of cubes"
            enterKeyHint="done"
            autoFocus
          />
          <button className="btn btn-ink btn-lg" type="submit" disabled={!input.trim()}>
            Lock in
          </button>
        </form>
      )}
    </SoloFrame>
  );
}

function cnFeedback(ok: boolean): string {
  return ok ? 'verdict-reason cc-ok' : 'verdict-reason cc-bad';
}
