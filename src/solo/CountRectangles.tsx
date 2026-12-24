import { useEffect, useRef, useState } from 'react';
import { IntroCard, ResultCard, SoloFrame, fmtTotal, type SoloProps } from './kit';
import { useNow } from '../components/ui';
import { mulberry32, randomSeed } from '../lib/rng';
import { cn, fmtClock } from '../lib/util';

export interface Rect {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
}

export interface RectPuzzle {
  n: number;
  grid: number[];
  target: number;
  rects: Rect[];
}

export function rectSum(grid: number[], n: number, rect: Rect): number {
  let sum = 0;
  for (let r = rect.r0; r <= rect.r1; r++) {
    for (let c = rect.c0; c <= rect.c1; c++) sum += grid[r * n + c];
  }
  return sum;
}

export function rectsForTarget(grid: number[], n: number, target: number): Rect[] {
  const out: Rect[] = [];
  // prefix sums
  const ps = new Array<number>((n + 1) * (n + 1)).fill(0);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      ps[(r + 1) * (n + 1) + (c + 1)] =
        grid[r * n + c] + ps[r * (n + 1) + (c + 1)] + ps[(r + 1) * (n + 1) + c] - ps[r * (n + 1) + c];
    }
  }
  const sumOf = (r0: number, c0: number, r1: number, c1: number) =>
    ps[(r1 + 1) * (n + 1) + (c1 + 1)] - ps[r0 * (n + 1) + (c1 + 1)] - ps[(r1 + 1) * (n + 1) + c0] + ps[r0 * (n + 1) + c0];
  for (let r0 = 0; r0 < n; r0++) {
    for (let r1 = r0; r1 < n; r1++) {
      for (let c0 = 0; c0 < n; c0++) {
        for (let c1 = c0; c1 < n; c1++) {
          if (sumOf(r0, c0, r1, c1) === target) out.push({ r0, c0, r1, c1 });
        }
      }
    }
  }
  return out;
}

export function makeRectPuzzle(seed: number, n: number): RectPuzzle {
  const rnd = mulberry32(seed >>> 0 || 1);
  for (let attempt = 0; attempt < 120; attempt++) {
    const grid: number[] = Array.from({ length: n * n }, () => 1 + Math.floor(rnd() * 8));
    const counts = new Map<number, Rect[]>();
    for (let target = 8; target <= 34; target++) {
      const rects = rectsForTarget(grid, n, target);
      counts.set(target, rects);
    }
    const options = [...counts.entries()].filter(([, rs]) => rs.length >= 4 && rs.length <= 8);
    if (options.length) {
      const [target, rects] = options[Math.floor(rnd() * options.length)];
      return { n, grid, target, rects };
    }
  }
  // fallback grid for 4x4
  const grid = [2, 3, 1, 4, 1, 2, 3, 1, 3, 1, 2, 2, 4, 1, 1, 3].slice(0, n * n);
  const target = 10;
  return { n, grid, target, rects: rectsForTarget(grid, n, target) };
}

const ROUNDS: { n: number }[] = [{ n: 4 }, { n: 4 }, { n: 5 }, { n: 5 }];
const ROUND_MS = 90000;

function rectKey(r: Rect): string {
  return `${r.r0},${r.c0},${r.r1},${r.c1}`;
}

export function CountRectanglesGame({ meta, onBack, onRules }: SoloProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'roundEnd' | 'done'>('intro');
  const [round, setRound] = useState(0);
  const [puzzle, setPuzzle] = useState<RectPuzzle | null>(null);
  const [found, setFound] = useState<Rect[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [roundStart, setRoundStart] = useState(0);
  const [totals, setTotals] = useState({ found: 0, possible: 0, elapsed: 0 });
  const [summary, setSummary] = useState<{ found: number; possible: number; cleared: boolean } | null>(null);
  const seedRef = useRef(randomSeed());
  const now = useNow(200);
  const finishing = useRef(false);

  const nextSeed = () => {
    seedRef.current = (Math.imul(seedRef.current || 1, 1664525) + 1013904223) >>> 0;
    return seedRef.current;
  };

  const openRound = (idx: number) => {
    const p = makeRectPuzzle(nextSeed(), ROUNDS[idx].n);
    const t = Date.now();
    setPuzzle(p);
    setRound(idx);
    setFound([]);
    setSel(null);
    setFeedback(null);
    setRoundStart(t);
    setDeadline(t + ROUND_MS);
    setSummary(null);
    finishing.current = false;
    setStage('play');
  };

  const begin = () => {
    setTotals({ found: 0, possible: 0, elapsed: 0 });
    openRound(0);
  };

  const endRound = (cleared: boolean, foundCount: number, possible: number) => {
    if (finishing.current) return;
    finishing.current = true;
    setSummary({ found: foundCount, possible, cleared });
    setTotals((t) => ({
      found: t.found + foundCount,
      possible: t.possible + possible,
      elapsed: t.elapsed + Math.min(ROUND_MS, Date.now() - roundStart),
    }));
    setStage('roundEnd');
  };

  useEffect(() => {
    if (stage !== 'play' || !puzzle) return;
    if (now >= deadline) endRound(false, found.length, puzzle.rects.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, deadline, stage, puzzle]);

  const tap = (i: number) => {
    if (stage !== 'play' || !puzzle || now >= deadline) return;
    if (sel === null) {
      setSel(i);
      setFeedback(null);
      return;
    }
    if (sel === i) {
      setSel(null);
      return;
    }
    const n = puzzle.n;
    const r0 = Math.min(Math.floor(sel / n), Math.floor(i / n));
    const r1 = Math.max(Math.floor(sel / n), Math.floor(i / n));
    const c0 = Math.min(sel % n, i % n);
    const c1 = Math.max(sel % n, i % n);
    const rect: Rect = { r0, c0, r1, c1 };
    setSel(null);
    const sum = rectSum(puzzle.grid, n, rect);
    if (sum !== puzzle.target) {
      setFeedback({ ok: false, text: `That block adds up to ${sum}, not ${puzzle.target}.` });
      return;
    }
    const key = rectKey(rect);
    if (found.some((f) => rectKey(f) === key)) {
      setFeedback({ ok: false, text: 'You already found that rectangle.' });
      return;
    }
    const nf = [...found, rect];
    setFound(nf);
    if (nf.length === puzzle.rects.length) {
      setFeedback({ ok: true, text: 'That is all of them!' });
      window.setTimeout(() => endRound(true, nf.length, puzzle.rects.length), 550);
    } else {
      setFeedback({ ok: true, text: `Yes, ${puzzle.target}. Found ${nf.length} of ${puzzle.rects.length}.` });
    }
  };

  const nextRound = () => {
    if (round + 1 >= ROUNDS.length) {
      setStage('done');
      return;
    }
    openRound(round + 1);
  };

  if (stage === 'intro') {
    return (
      <SoloFrame title="Count the Rectangles" sub="Season 3 · Day 1 · Mini-game of Either Or" onBack={onBack} onRules={onRules}>
        <IntroCard stamp="Mini-game" tone="b" title="Count the Rectangles">
          <p className="setup-lede">{meta.brief}</p>
          <ol className="intro-steps">
            <li>A rectangle is any block of squares spanning consecutive rows and columns — one square counts too.</li>
            <li>Tap one corner square, then the opposite corner square, to claim a rectangle.</li>
            <li>If the numbers inside add up to the target, it locks in. Otherwise you’ll see its real total.</li>
            <li>Find every one before the 90-second clock runs out. Four grids, getting bigger.</li>
          </ol>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 14 }} onClick={begin}>
            Start grid 1
          </button>
        </IntroCard>
      </SoloFrame>
    );
  }

  if (stage === 'done') {
    return (
      <SoloFrame title="Count the Rectangles" sub="Season 3 · Day 1 · Mini-game of Either Or" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp="Four grids"
          tone="b"
          title={`${totals.found} of ${totals.possible} rectangles found.`}
          reason={`Across four grids, in ${fmtTotal(totals.elapsed)} on the clocks.`}
          stats={[
            { label: 'Rectangles found', value: `${totals.found} / ${totals.possible}` },
            { label: 'Time used', value: fmtTotal(totals.elapsed) },
          ]}
          actions={
            <>
              <button className="btn btn-ink" onClick={begin}>
                Four fresh grids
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

  if (stage === 'roundEnd' && summary && puzzle) {
    return (
      <SoloFrame title="Count the Rectangles" sub="Season 3 · Day 1 · Mini-game of Either Or" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp={summary.cleared ? 'Grid cleared' : 'Time'}
          tone={summary.cleared ? 'b' : 'v'}
          title={summary.cleared ? 'Every rectangle found.' : `${summary.found} of ${summary.possible} found.`}
          reason={
            summary.cleared
              ? `All ${summary.possible} blocks adding up to ${puzzle.target}.`
              : `The 90 seconds ran out. This grid held ${summary.possible} blocks that add up to ${puzzle.target}.`
          }
          actions={
            <button className="btn btn-ink btn-block" onClick={nextRound}>
              {round + 1 >= ROUNDS.length ? 'See the final tally' : `Next grid (${round + 2} of ${ROUNDS.length})`}
            </button>
          }
        >
          <div className="eq-sollist">
            {puzzle.rects.map((r) => (
              <span className="eq-sol" key={rectKey(r)}>
                Rows {r.r0 + 1}–{r.r1 + 1}, columns {r.c0 + 1}–{r.c1 + 1}
              </span>
            ))}
          </div>
        </ResultCard>
      </SoloFrame>
    );
  }

  if (!puzzle) return null;
  const n = puzzle.n;
  const remain = Math.max(0, deadline - now);
  const foundKeys = new Set(found.map(rectKey));

  return (
    <SoloFrame title="Count the Rectangles" sub="Season 3 · Day 1 · Mini-game of Either Or" onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">
            Grid {round + 1} of {ROUNDS.length} · {n}×{n}
          </span>
          <span className="solo-strip-sub">
            {found.length} of {puzzle.rects.length} found
          </span>
        </div>
        <span className={cn('solo-clock display num', remain <= 10000 && 'urgent')}>{fmtClock(remain)}</span>
      </div>

      <section className="paper cr-card">
        <div className="cr-target">
          <span>Every rectangle that adds up to</span>
          <b className="display num">{puzzle.target}</b>
        </div>
        <div className="cr-gridwrap">
          <div className="cr-grid" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
            {puzzle.grid.map((v, i) => (
              <button
                key={i}
                type="button"
                className={cn('cr-cell num', sel === i && 'sel')}
                onClick={() => tap(i)}
                aria-label={`Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}: ${v}${sel === i ? ', selected first corner' : ''}`}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="cr-marks" aria-hidden="true">
            {found.map((r) => (
              <span
                key={rectKey(r)}
                className="cr-mark"
                style={{
                  left: `${(r.c0 / n) * 100}%`,
                  top: `${(r.r0 / n) * 100}%`,
                  width: `${((r.c1 - r.c0 + 1) / n) * 100}%`,
                  height: `${((r.r1 - r.r0 + 1) / n) * 100}%`,
                }}
              />
            ))}
          </div>
        </div>
      </section>

      {feedback ? (
        <p className={cn('eq-feedback', feedback.ok ? 'ok' : 'bad')}>{feedback.text}</p>
      ) : (
        <p className="eq-feedback muted">
          {sel === null ? 'Tap a corner of a rectangle to start.' : 'Now tap the opposite corner.'}
        </p>
      )}

      <div className="btn-row" style={{ marginTop: 6 }}>
        <button className="btn btn-line-felt btn-sm" onClick={() => { setSel(null); setFeedback(null); }} disabled={sel === null}>
          Clear pick
        </button>
        <button className="btn btn-line-felt btn-sm" onClick={() => endRound(false, found.length, puzzle.rects.length)}>
          Give up on this grid
        </button>
      </div>
    </SoloFrame>
  );
}
