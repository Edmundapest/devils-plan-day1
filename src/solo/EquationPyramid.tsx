import { useEffect, useRef, useState } from 'react';
import { IntroCard, ResultCard, SoloFrame, fmtTotal, type SoloProps } from './kit';
import { useNow } from '../components/ui';
import { mulberry32, randomSeed, shuffle, type Rnd } from '../lib/rng';
import { cn, fmtClock } from '../lib/util';

export type EqOp = '+' | '−' | '×' | '÷';
export interface EqTile {
  num: number;
  op: EqOp;
}
export type Frac = { n: number; d: number };

const OPS: EqOp[] = ['+', '−', '×', '÷'];

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a || 1;
}

export function frac(n: number, d = 1): Frac | null {
  if (d === 0) return null;
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}

function apply(op: EqOp, a: Frac, b: Frac): Frac | null {
  switch (op) {
    case '+':
      return frac(a.n * b.d + b.n * a.d, a.d * b.d);
    case '−':
      return frac(a.n * b.d - b.n * a.d, a.d * b.d);
    case '×':
      return frac(a.n * b.n, a.d * b.d);
    case '÷':
      return b.n === 0 ? null : frac(a.n * b.d, a.d * b.n);
  }
}

const prec = (op: EqOp) => (op === '×' || op === '÷' ? 2 : 1);

/** Value of tile a, then b's op and number, then c's op and number. × ÷ before + −, left to right otherwise. */
export function evalTriple(a: EqTile, b: EqTile, c: EqTile): Frac | null {
  const A = frac(a.num);
  const B = frac(b.num);
  const C = frac(c.num);
  if (!A || !B || !C) return null;
  if (prec(b.op) < prec(c.op)) {
    const r = apply(c.op, B, C);
    return r ? apply(b.op, A, r) : null;
  }
  const r = apply(b.op, A, B);
  return r ? apply(c.op, r, C) : null;
}

export function equalsTarget(v: Frac | null, target: number): boolean {
  return !!v && v.d !== 0 && v.n === target * v.d;
}

export function allSolutions(tiles: EqTile[], target: number): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < tiles.length; i++) {
    for (let j = 0; j < tiles.length; j++) {
      if (j === i) continue;
      for (let k = 0; k < tiles.length; k++) {
        if (k === i || k === j) continue;
        if (equalsTarget(evalTriple(tiles[i], tiles[j], tiles[k]), target)) out.push([i, j, k]);
      }
    }
  }
  return out;
}

export interface EqPuzzle {
  tiles: EqTile[];
  target: number;
  solutions: number[][];
}

export function makeEqPuzzle(seed: number): EqPuzzle {
  const rnd: Rnd = mulberry32(seed >>> 0 || 1);
  for (let attempt = 0; attempt < 60; attempt++) {
    const tiles: EqTile[] = Array.from({ length: 10 }, () => ({
      num: 1 + Math.floor(rnd() * 9),
      op: OPS[Math.floor(rnd() * 4)],
    }));
    const counts = new Map<number, number[][]>();
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 10; j++) {
        if (j === i) continue;
        for (let k = 0; k < 10; k++) {
          if (k === i || k === j) continue;
          const v = evalTriple(tiles[i], tiles[j], tiles[k]);
          if (!v || v.d !== 1 || v.n < 2 || v.n > 60) continue;
          const list = counts.get(v.n) || [];
          list.push([i, j, k]);
          counts.set(v.n, list);
        }
      }
    }
    const options = [...counts.entries()].filter(([, list]) => list.length >= 2 && list.length <= 5);
    if (options.length) {
      const [target, solutions] = options[Math.floor(rnd() * options.length)];
      return { tiles, target, solutions };
    }
  }
  // Fallback that always works (rarely reached)
  const tiles: EqTile[] = [
    { num: 7, op: '+' },
    { num: 9, op: '+' },
    { num: 3, op: '÷' },
    { num: 2, op: '×' },
    { num: 5, op: '−' },
    { num: 4, op: '+' },
    { num: 6, op: '−' },
    { num: 8, op: '÷' },
    { num: 1, op: '×' },
    { num: 9, op: '+' },
  ];
  const target = 10;
  return { tiles, target, solutions: allSolutions(tiles, target) };
}

const ROUNDS = 5;
const ROUND_MS = 60000;

function exprOf(tiles: EqTile[], sol: number[]): string {
  const [a, b, c] = sol.map((i) => tiles[i]);
  return `${a.num} ${b.op} ${b.num} ${c.op} ${c.num}`;
}

function valueLabel(v: Frac | null): string {
  if (!v) return 'undefined';
  if (v.d === 1) return String(v.n);
  return `${v.n}/${v.d}`;
}

type Stage = 'intro' | 'play' | 'roundEnd' | 'done';

export function EquationPyramidGame({ meta, onBack, onRules }: SoloProps) {
  const [stage, setStage] = useState<Stage>('intro');
  const [roundIdx, setRoundIdx] = useState(0);
  const [puzzle, setPuzzle] = useState<EqPuzzle | null>(null);
  const [found, setFound] = useState<string[]>([]);
  const [sel, setSel] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [roundStart, setRoundStart] = useState(0);
  const [totals, setTotals] = useState({ found: 0, possible: 0, elapsed: 0 });
  const [roundSummary, setRoundSummary] = useState<{ found: number; possible: number; cleared: boolean } | null>(null);
  const seedRef = useRef(randomSeed());
  const now = useNow(100);

  const nextSeed = () => {
    seedRef.current = (Math.imul(seedRef.current || 1, 1664525) + 1013904223) >>> 0;
    return seedRef.current;
  };

  const openRound = (idx: number, seed: number) => {
    const p = makeEqPuzzle(seed);
    const t = Date.now();
    setPuzzle(p);
    setRoundIdx(idx);
    setFound([]);
    setSel([]);
    setFeedback(null);
    setRoundStart(t);
    setDeadline(t + ROUND_MS);
    setRoundSummary(null);
    setStage('play');
  };

  const begin = () => {
    setTotals({ found: 0, possible: 0, elapsed: 0 });
    openRound(0, nextSeed());
  };

  const finishRound = (cleared: boolean) => {
    if (!puzzle || !roundSummary) {
      const f = found.length;
      const poss = puzzle?.solutions.length ?? 0;
      setRoundSummary({ found: f, possible: poss, cleared });
      setTotals((t) => ({ found: t.found + f, possible: t.possible + poss, elapsed: t.elapsed + Math.min(ROUND_MS, Date.now() - roundStart) }));
      setStage('roundEnd');
    }
  };

  // time out
  useEffect(() => {
    if (stage !== 'play' || !puzzle) return;
    if (now >= deadline) finishRound(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, deadline, stage, puzzle]);

  const tapTile = (i: number) => {
    if (stage !== 'play' || !puzzle || sel.length >= 3) return;
    if (sel.includes(i)) {
      setSel(sel.slice(0, sel.indexOf(i)));
      setFeedback(null);
      return;
    }
    const next = [...sel, i];
    if (next.length < 3) {
      setSel(next);
      setFeedback(null);
      return;
    }
    const [a, b, c] = next.map((k) => puzzle.tiles[k]);
    const val = evalTriple(a, b, c);
    const key = next.join(',');
    const text = `${a.num} ${b.op} ${b.num} ${c.op} ${c.num}`;
    if (equalsTarget(val, puzzle.target)) {
      if (found.includes(key)) {
        setFeedback({ ok: false, text: `${text} = ${puzzle.target}, but you already found that order.` });
      } else {
        const nf = [...found, key];
        setFound(nf);
        setFeedback({ ok: true, text: `${text} = ${puzzle.target}. Found ${nf.length} of ${puzzle.solutions.length}.` });
        if (nf.length === puzzle.solutions.length) {
          window.setTimeout(() => {
            const f = nf.length;
            const poss = puzzle.solutions.length;
            setRoundSummary({ found: f, possible: poss, cleared: true });
            setTotals((t) => ({ found: t.found + f, possible: t.possible + poss, elapsed: t.elapsed + Math.min(ROUND_MS, Date.now() - roundStart) }));
            setStage('roundEnd');
          }, 450);
        }
      }
    } else {
      setFeedback({ ok: false, text: `${text} = ${valueLabel(val)}, not ${puzzle.target}.` });
    }
    setSel([]);
  };

  const nextRound = () => {
    if (roundIdx + 1 >= ROUNDS) {
      setStage('done');
      return;
    }
    openRound(roundIdx + 1, nextSeed());
  };

  if (stage === 'intro') {
    return (
      <SoloFrame title="Equation Pyramid" sub="Season 2 · Day 6 · Prison match" onBack={onBack} onRules={onRules}>
        <IntroCard stamp="Prison match" tone="ink" title="Equation Pyramid">
          <p className="setup-lede">{meta.brief}</p>
          <ol className="intro-steps">
            <li>Tap three different tiles in order: the first counts only its number, the next two bring their operator.</li>
            <li>× and ÷ are worked out before + and −; fractions on the way are fine.</li>
            <li>Find every expression that lands on the target before the minute runs out.</li>
            <li>Five boards. Each valid expression is one point; the same tiles in a new order counts again.</li>
          </ol>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 14 }} onClick={begin}>
            Start board 1
          </button>
        </IntroCard>
      </SoloFrame>
    );
  }

  if (stage === 'done') {
    return (
      <SoloFrame title="Equation Pyramid" sub="Season 2 · Day 6 · Prison match" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp="Five boards"
          tone="b"
          title={`${totals.found} expressions found.`}
          reason={`Out of ${totals.possible} on the five boards, in ${fmtTotal(totals.elapsed)} of thinking time.`}
          stats={[
            { label: 'Expressions found', value: `${totals.found} / ${totals.possible}` },
            { label: 'Time on the clock', value: fmtTotal(totals.elapsed) },
            { label: 'Boards', value: '5' },
          ]}
          actions={
            <>
              <button className="btn btn-ink" onClick={begin}>
                Five fresh boards
              </button>
              <button className="btn btn-line" onClick={onBack}>
                Back to Day 6
              </button>
            </>
          }
        />
      </SoloFrame>
    );
  }

  if (stage === 'roundEnd' && roundSummary && puzzle) {
    return (
      <SoloFrame title="Equation Pyramid" sub="Season 2 · Day 6 · Prison match" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp={roundSummary.cleared ? 'Board cleared' : 'Time'}
          tone={roundSummary.cleared ? 'b' : 'v'}
          title={roundSummary.cleared ? 'Every expression found.' : `${roundSummary.found} of ${roundSummary.possible} found.`}
          reason={
            roundSummary.cleared
              ? `All ${roundSummary.possible} ways to make ${puzzle.target} from this board.`
              : `The minute ran out. The board held ${roundSummary.possible} way${roundSummary.possible === 1 ? '' : 's'} to make ${puzzle.target}.`
          }
          actions={
            <button className="btn btn-ink btn-block" onClick={nextRound}>
              {roundIdx + 1 >= ROUNDS ? 'See the final tally' : `Next board (${roundIdx + 2} of ${ROUNDS})`}
            </button>
          }
        >
          <div className="eq-sollist">
            {puzzle.solutions.map((sol) => (
              <span className="eq-sol" key={sol.join(',')}>
                {exprOf(puzzle.tiles, sol)} = {puzzle.target}
              </span>
            ))}
          </div>
        </ResultCard>
      </SoloFrame>
    );
  }

  if (!puzzle) return null;
  const remain = Math.max(0, deadline - now);
  const selTiles = sel.map((i) => puzzle.tiles[i]);

  return (
    <SoloFrame title="Equation Pyramid" sub="Season 2 · Day 6 · Prison match" onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">
            Board {roundIdx + 1} of {ROUNDS}
          </span>
          <span className="solo-strip-sub">
            {found.length} of {puzzle.solutions.length} found
          </span>
        </div>
        <span className={cn('solo-clock display num', remain <= 10000 && 'urgent')}>{fmtClock(remain)}</span>
      </div>

      <section className="paper eq-target">
        <span className="eq-target-label">Make</span>
        <b className="display num eq-target-num">{puzzle.target}</b>
        <span className="eq-target-note">three tiles, in order</span>
      </section>

      <div className="eq-expr" aria-live="polite">
        {[0, 1, 2].map((slot) => {
          const t = selTiles[slot];
          return (
            <div key={slot} className={cn('eq-slot', t && 'filled', slot === 0 && 'first')}>
              {t ? (
                <>
                  {slot > 0 && <span className="eq-tile-op">{t.op}</span>}
                  <span className="eq-tile-num display num">{t.num}</span>
                </>
              ) : (
                <span className="eq-slot-dash">+</span>
              )}
            </div>
          );
        })}
        <span className="eq-eq">= {puzzle.target}</span>
      </div>

      {feedback ? (
        <p className={cn('eq-feedback', feedback.ok ? 'ok' : 'bad')}>{feedback.text}</p>
      ) : (
        <p className="eq-feedback muted">Tap three different tiles. Tap a chosen tile to take it back.</p>
      )}

      <div className="eq-tiles" role="group" aria-label="Number tiles">
        {puzzle.tiles.map((t, i) => {
          const at = sel.indexOf(i);
          return (
            <button
              key={i}
              type="button"
              className={cn('eq-tile', at >= 0 && 'on')}
              onClick={() => tapTile(i)}
              aria-label={`Tile ${t.op} ${t.num}${at >= 0 ? `, chosen as tile ${at + 1}` : ''}`}
            >
              <span className="eq-tile-op">{t.op}</span>
              <span className="eq-tile-num display num">{t.num}</span>
              {at >= 0 && <span className="eq-tile-at">{at + 1}</span>}
            </button>
          );
        })}
      </div>

      <div className="btn-row" style={{ marginTop: 10 }}>
        <button className="btn btn-line-felt btn-sm" onClick={() => { setSel([]); setFeedback(null); }} disabled={sel.length === 0}>
          Clear picks
        </button>
        <button className="btn btn-line-felt btn-sm" onClick={() => finishRound(false)}>
          Move on to the next board
        </button>
      </div>
    </SoloFrame>
  );
}
