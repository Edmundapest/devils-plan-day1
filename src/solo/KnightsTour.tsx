import { useEffect, useMemo, useRef, useState } from 'react';
import { IntroCard, ResultCard, SoloFrame, fmtTotal, useBest, type SoloProps } from './kit';
import { useNow } from '../components/ui';
import { mulberry32, randomSeed, type Rnd } from '../lib/rng';
import { cn, fmtClock } from '../lib/util';

const SIZES = [6, 7, 8];
const LIMIT_MS = 10 * 60 * 1000;
const DELTAS: [number, number][] = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2], [2, -1], [2, 1], [1, -2], [1, 2],
];

export function knightNeighbors(n: number, idx: number): number[] {
  const r = Math.floor(idx / n);
  const c = idx % n;
  const out: number[] = [];
  for (const [dr, dc] of DELTAS) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
  }
  return out;
}

/** Warnsdorff walk with jittered tie-breaks: enough to certify that a start square has a tour. */
export function hasTourFrom(n: number, start: number, seed: number): boolean {
  const rnd = mulberry32(seed);
  const visited = new Uint8Array(n * n);
  let cur = start;
  visited[cur] = 1;
  let count = 1;
  while (count < n * n) {
    const cands = knightNeighbors(n, cur).filter((x) => !visited[x]);
    if (cands.length === 0) return false;
    let best = -1;
    let bestScore = Infinity;
    for (const x of cands) {
      const d = knightNeighbors(n, x).filter((y) => !visited[y]).length;
      const score = d + rnd() * 0.9;
      if (score < bestScore) {
        bestScore = score;
        best = x;
      }
    }
    cur = best;
    visited[cur] = 1;
    count += 1;
  }
  return true;
}

export function pickStart(n: number, rnd: Rnd): number {
  for (let i = 0; i < 120; i++) {
    const s = Math.floor(rnd() * n * n);
    if (hasTourFrom(n, s, Math.floor(rnd() * 1e9))) return s;
  }
  return 0;
}

type Stage = 'intro' | 'play' | 'won' | 'lost';

export function KnightsTourGame({ meta, onBack, onRules }: SoloProps) {
  const [stage, setStage] = useState<Stage>('intro');
  const [boardIdx, setBoardIdx] = useState(0);
  const [starts, setStarts] = useState<number[]>([0, 0, 0]);
  const [visited, setVisited] = useState<number[]>([]);
  const [wipes, setWipes] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [endedAt, setEndedAt] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const seedRef = useRef(randomSeed());
  const now = useNow(200);
  const [best, submitBest] = useBest('knights-tour');

  const n = SIZES[boardIdx];
  const current = visited.length ? visited[visited.length - 1] : -1;
  const valid = useMemo(() => {
    if (!visited.length) return [] as number[];
    const seen = new Set(visited);
    return knightNeighbors(n, current).filter((x) => !seen.has(x));
  }, [n, current, visited]);

  const begin = () => {
    const rnd = mulberry32(seedRef.current);
    seedRef.current = (seedRef.current * 1664525 + 1013904223) >>> 0;
    const st = SIZES.map((sz) => pickStart(sz, rnd));
    setStarts(st);
    setVisited([st[0]]);
    setBoardIdx(0);
    setWipes(0);
    setStartedAt(Date.now());
    setEndedAt(0);
    setNewBest(false);
    setStage('play');
  };

  useEffect(() => {
    if (stage !== 'play') return;
    if (now - startedAt >= LIMIT_MS) {
      setEndedAt(startedAt + LIMIT_MS);
      setStage('lost');
    }
  }, [now, stage, startedAt]);

  const wipe = () => {
    setVisited([starts[boardIdx]]);
    setWipes((w) => w + 1);
  };

  const tap = (i: number) => {
    if (stage !== 'play' || !valid.includes(i)) return;
    const next = [...visited, i];
    if (next.length === n * n) {
      if (boardIdx === SIZES.length - 1) {
        const used = Date.now() - startedAt;
        setEndedAt(Date.now());
        setNewBest(submitBest(used));
        setStage('won');
      } else {
        setBoardIdx(boardIdx + 1);
        setVisited([starts[boardIdx + 1]]);
      }
      return;
    }
    setVisited(next);
    const onward = knightNeighbors(n, i).some((x) => !next.includes(x));
    if (!onward) {
      const bidx = boardIdx;
      window.setTimeout(() => {
        setVisited((prev) => (prev.length === next.length && prev[prev.length - 1] === i ? [starts[bidx]] : prev));
        setWipes((w) => w + 1);
      }, 520);
    }
  };

  const remain = stage === 'play' ? Math.max(0, LIMIT_MS - (now - startedAt)) : LIMIT_MS;

  if (stage === 'intro') {
    return (
      <SoloFrame title="Knight’s Tour" sub="Season 2 · Day 2 · Hidden stage" onBack={onBack} onRules={onRules}>
        <IntroCard stamp="Hidden stage" tone="cure" title="Knight’s Tour">
          <p className="setup-lede">{meta.brief}</p>
          <ol className="intro-steps">
            <li>Land the knight on every square of the 6×6, 7×7 and 8×8 boards, in that order.</li>
            <li>Tap a glowing square to jump there. No square twice, no taking a jump back.</li>
            <li>Get stuck and that board wipes itself; cleared boards stay cleared.</li>
            <li>One 10-minute clock covers all three boards. Fastest time wins the best score.</li>
          </ol>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 14 }} onClick={begin}>
            Start the clock
          </button>
          {best !== null && <p className="best-line">Best on this device: {fmtTotal(best)}</p>}
        </IntroCard>
      </SoloFrame>
    );
  }

  if (stage === 'won' || stage === 'lost') {
    const used = endedAt - startedAt;
    return (
      <SoloFrame title="Knight’s Tour" sub="Season 2 · Day 2 · Hidden stage" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp={stage === 'won' ? 'All three boards' : 'Out of time'}
          tone={stage === 'won' ? 'b' : 'v'}
          title={stage === 'won' ? 'A tour, three times over.' : 'The clock beat the knight.'}
          reason={
            stage === 'won'
              ? `72 squares, then 49, then 64 — in ${fmtTotal(used)}.${newBest ? ' A new best on this device.' : ''}`
              : `You cleared ${boardIdx} of 3 boards. Every board is still there to try again.`
          }
          stats={[
            { label: 'Boards cleared', value: `${boardIdx + (stage === 'won' ? 1 : 0)} / 3` },
            { label: 'Board wipes', value: String(wipes) },
            { label: 'Time', value: fmtTotal(used) },
          ]}
          actions={
            <>
              <button className="btn btn-ink" onClick={begin}>
                Ride again
              </button>
              <button className="btn btn-line" onClick={onBack}>
                Back to Day 2
              </button>
            </>
          }
        />
      </SoloFrame>
    );
  }

  // play
  const grid: React.ReactNode[] = [];
  const order = new Map<number, number>();
  visited.forEach((cell, i) => order.set(cell, i + 1));
  const validSet = new Set(valid);
  for (let i = 0; i < n * n; i++) {
    const step = order.get(i);
    const isCur = i === current;
    const isNext = validSet.has(i);
    grid.push(
      <button
        key={i}
        type="button"
        className={cn('kt-cell', step !== undefined && 'visited', isCur && 'current', isNext && 'next')}
        onClick={() => tap(i)}
        aria-label={isCur ? 'Knight' : isNext ? `Jump to square ${i + 1}` : step ? `Visited, move ${step}` : 'Empty square'}
        style={{ width: `calc(100% / ${n})`, aspectRatio: '1 / 1' }}
      >
        {isCur ? (
          <span className="kt-knight" aria-hidden="true">
            ♞
          </span>
        ) : step !== undefined ? (
          <span className="kt-step num">{step}</span>
        ) : isNext ? (
          <span className="kt-dot" aria-hidden="true" />
        ) : null}
      </button>,
    );
  }

  return (
    <SoloFrame title="Knight’s Tour" sub="Season 2 · Day 2 · Hidden stage" onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">
            Board {boardIdx + 1} of 3 · {n}×{n}
          </span>
          <span className="solo-strip-sub">
            {visited.length} of {n * n} squares · {wipes} wipe{wipes === 1 ? '' : 's'}
          </span>
        </div>
        <span className={cn('solo-clock display num', remain <= 60000 && 'urgent')}>{fmtClock(remain, false)}</span>
      </div>
      <div className="kt-board" style={{ maxWidth: n === 8 ? 340 : 316 }}>
        {grid}
      </div>
      <div className="btn-row" style={{ marginTop: 12 }}>
        <button className="btn btn-line-felt btn-sm" onClick={wipe}>
          Wipe this board
        </button>
        <button className="btn btn-line-felt btn-sm" onClick={onRules}>
          Rules
        </button>
      </div>
    </SoloFrame>
  );
}
