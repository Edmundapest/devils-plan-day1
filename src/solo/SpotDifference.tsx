import { useEffect, useRef, useState } from 'react';
import { IntroCard, ResultCard, SoloFrame, fmtTotal, type SoloProps } from './kit';
import { useNow } from '../components/ui';
import { mulberry32, randomSeed, shuffle } from '../lib/rng';
import { cn, fmtClock } from '../lib/util';

export interface SDGlyph {
  shape: number;
  color: number;
}
export type SDCell = SDGlyph | null;

export interface SDPuzzle {
  cols: number;
  rows: number;
  base: SDCell[];
  variant: SDCell[];
  changed: number[];
}

export const SD_SHAPES = 7;
export const SD_COLORS = 6;

const HEX = ['#EA5A36', '#3F9488', '#E2B04A', '#7FA8D9', '#B58BC9', '#8BAA4A'];

export function ShapeGlyph({ shape, color, size = 38 }: { shape: number; color: number; size?: number }) {
  const fill = HEX[color % HEX.length];
  const stroke = 'rgba(21,32,27,.55)';
  const common = { fill, stroke, strokeWidth: 2, strokeLinejoin: 'round' as const };
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      {shape === 0 && <circle cx="20" cy="20" r="14" {...common} />}
      {shape === 1 && <rect x="7" y="7" width="26" height="26" rx="4" {...common} />}
      {shape === 2 && <polygon points="20,5 35,33 5,33" {...common} />}
      {shape === 3 && <polygon points="20,4 24.7,14.6 36.2,15.7 27.5,23.2 30.1,34.4 20,28.6 9.9,34.4 12.5,23.2 3.8,15.7 15.3,14.6" {...common} />}
      {shape === 4 && <polygon points="20,4 36,20 20,36 4,20" {...common} />}
      {shape === 5 && <path d="M15 6h10v9h9v10h-9v9H15v-9H6V15h9z" {...common} />}
      {shape === 6 && <path d="M26 5a15 15 0 1 0 9 25 12.5 12.5 0 0 1-9-25z" {...common} />}
    </svg>
  );
}

export function makeSDPuzzle(seed: number): SDPuzzle {
  const rnd = mulberry32(seed >>> 0 || 1);
  const cols = 7;
  const rows = 5;
  const n = cols * rows;
  const base: SDCell[] = Array.from({ length: n }, () =>
    rnd() < 0.14 ? null : { shape: Math.floor(rnd() * SD_SHAPES), color: Math.floor(rnd() * SD_COLORS) },
  );
  const pick = shuffle(
    Array.from({ length: n }, (_, i) => i),
    rnd,
  ).slice(0, 5);
  const variant: SDCell[] = base.map((c) => (c ? { ...c } : null));
  for (const i of pick) {
    const b = base[i];
    if (!b) {
      variant[i] = { shape: Math.floor(rnd() * SD_SHAPES), color: Math.floor(rnd() * SD_COLORS) };
      continue;
    }
    const roll = rnd();
    if (roll < 0.4) {
      variant[i] = { ...b, color: (b.color + 1 + Math.floor(rnd() * (SD_COLORS - 1))) % SD_COLORS };
    } else if (roll < 0.8) {
      variant[i] = { ...b, shape: (b.shape + 1 + Math.floor(rnd() * (SD_SHAPES - 1))) % SD_SHAPES };
    } else {
      variant[i] = null;
    }
  }
  return { cols, rows, base, variant, changed: pick };
}

function SceneGrid({
  cells,
  cols,
  rows,
  marks,
  changed,
  reveal,
  disabled,
  onTap,
}: {
  cells: SDCell[];
  cols: number;
  rows: number;
  marks?: Set<number>;
  changed?: number[];
  reveal?: boolean;
  disabled?: boolean;
  onTap?: (i: number) => void;
}) {
  const changedSet = new Set(changed || []);
  return (
    <div className="sd-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} role="group" aria-label="Picture">
      {cells.map((c, i) => {
        const marked = marks?.has(i) ?? false;
        const isChanged = changedSet.has(i);
        let overlay: React.ReactNode = null;
        if (onTap) {
          if (marked && !reveal) overlay = <span className="sd-mark" aria-hidden="true">✕</span>;
        }
        if (reveal && marks) {
          if (isChanged && marked) overlay = <span className="sd-mark hit" aria-hidden="true">✓</span>;
          else if (isChanged) overlay = <span className="sd-mark missed" aria-hidden="true">✕</span>;
          else if (marked) overlay = <span className="sd-mark wrong" aria-hidden="true">✕</span>;
        }
        const cls = cn(
          'sd-cell',
          onTap && 'tappable',
          marked && 'marked',
          reveal && isChanged && 'changed',
          reveal && marked && !isChanged && 'bad',
        );
        const content = (
          <>
            {c ? <ShapeGlyph shape={c.shape} color={c.color} size={36} /> : <span className="sd-empty" aria-hidden="true" />}
            {overlay}
          </>
        );
        if (onTap) {
          return (
            <button
              key={i}
              type="button"
              className={cls}
              disabled={disabled}
              onClick={() => onTap(i)}
              aria-label={`Square ${i + 1}${marked ? ', marked' : ''}`}
              aria-pressed={marked}
            >
              {content}
            </button>
          );
        }
        return (
          <div key={i} className={cls}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

const ROUNDS = 3;
const STUDY_MS = 25000;
const FIND_MS = 90000;

type Stage = 'intro' | 'study' | 'find' | 'result' | 'done';

export function SpotDifferenceGame({ meta, onBack, onRules }: SoloProps) {
  const [stage, setStage] = useState<Stage>('intro');
  const [round, setRound] = useState(0);
  const [puzzle, setPuzzle] = useState<SDPuzzle | null>(null);
  const [marks, setMarks] = useState<Set<number>>(new Set());
  const [deadline, setDeadline] = useState(0);
  const [roundStart, setRoundStart] = useState(0);
  const [totals, setTotals] = useState({ hits: 0, elapsed: 0 });
  const [lastScore, setLastScore] = useState(0);
  const seedRef = useRef(randomSeed());
  const now = useNow(200);

  const nextSeed = () => {
    seedRef.current = (Math.imul(seedRef.current || 1, 1664525) + 1013904223) >>> 0;
    return seedRef.current;
  };

  const openRound = (idx: number, freshSeed: boolean) => {
    const p = makeSDPuzzle(freshSeed ? nextSeed() : seedRef.current);
    const t = Date.now();
    setPuzzle(p);
    setRound(idx);
    setMarks(new Set());
    setRoundStart(t);
    setDeadline(t + STUDY_MS);
    setStage('study');
  };

  const begin = () => {
    setTotals({ hits: 0, elapsed: 0 });
    openRound(0, true);
  };

  const startFinding = () => {
    if (stage !== 'study') return;
    const t = Date.now();
    setRoundStart(t);
    setDeadline(t + FIND_MS);
    setStage('find');
  };

  const check = (finalMarks: Set<number>) => {
    if (!puzzle || stage !== 'find') return;
    const hits = [...finalMarks].filter((i) => puzzle.changed.includes(i)).length;
    setLastScore(hits);
    setTotals((t) => ({ hits: t.hits + hits, elapsed: t.elapsed + Math.min(FIND_MS, Date.now() - roundStart) }));
    setStage('result');
  };

  const toggle = (i: number) => {
    if (stage !== 'find') return;
    const next = new Set(marks);
    if (next.has(i)) next.delete(i);
    else if (next.size < 5) next.add(i);
    setMarks(next);
    if (next.size === 5) window.setTimeout(() => check(next), 150);
  };

  const nextRound = () => {
    if (round + 1 >= ROUNDS) {
      setStage('done');
      return;
    }
    openRound(round + 1, true);
  };

  // study clock
  useEffect(() => {
    if (stage === 'study' && now >= deadline) startFinding();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, deadline, stage]);

  // find clock
  useEffect(() => {
    if (stage === 'find' && now >= deadline) check(marks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, deadline, stage]);

  if (stage === 'intro') {
    return (
      <SoloFrame title="Spot the Difference" sub="Season 3 · Day 2 · Exile match" onBack={onBack} onRules={onRules}>
        <IntroCard stamp="Exile match" tone="ink" title="Spot the Difference">
          <p className="setup-lede">{meta.brief}</p>
          <ol className="intro-steps">
            <li>Study the picture. You have 25 seconds — or hide it early when you are ready.</li>
            <li>The same picture appears with five changes. Tap the five squares you think changed.</li>
            <li>Five taps and it locks in. Each correct square is one point, out of 15 across three rounds.</li>
          </ol>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 14 }} onClick={begin}>
            Show me the picture
          </button>
        </IntroCard>
      </SoloFrame>
    );
  }

  if (stage === 'done') {
    return (
      <SoloFrame title="Spot the Difference" sub="Season 3 · Day 2 · Exile match" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp="Three pictures"
          tone={totals.hits >= 12 ? 'cure' : 'b'}
          title={`${totals.hits} of 15 changes spotted.`}
          reason={`In ${fmtTotal(totals.elapsed)} of looking, across three rounds.`}
          stats={[
            { label: 'Changes spotted', value: `${totals.hits} / 15` },
            { label: 'Time used', value: fmtTotal(totals.elapsed) },
          ]}
          actions={
            <>
              <button className="btn btn-ink" onClick={begin}>
                Three new pictures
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

  if (!puzzle) return null;
  const remain = Math.max(0, deadline - now);

  return (
    <SoloFrame title="Spot the Difference" sub="Season 3 · Day 2 · Exile match" onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">
            Picture {round + 1} of {ROUNDS}
          </span>
          <span className="solo-strip-sub">
            {stage === 'study'
              ? 'Memorise the picture'
              : stage === 'find'
                ? `Marked ${marks.size} of 5`
                : `${lastScore} of 5 changes spotted`}
          </span>
        </div>
        <span className={cn('solo-clock display num', remain <= 10000 && 'urgent')}>
          {fmtClock(stage === 'study' ? Math.min(remain, STUDY_MS) : remain)}
        </span>
      </div>

      <section className="paper sd-card">
        {stage === 'study' && <SceneGrid cells={puzzle.base} cols={puzzle.cols} rows={puzzle.rows} />}
        {stage === 'find' && (
          <SceneGrid cells={puzzle.variant} cols={puzzle.cols} rows={puzzle.rows} marks={marks} onTap={toggle} />
        )}
        {stage === 'result' && (
          <SceneGrid cells={puzzle.variant} cols={puzzle.cols} rows={puzzle.rows} marks={marks} changed={puzzle.changed} reveal />
        )}
      </section>

      {stage === 'study' && (
        <div className="cta-dock dock-block" style={{ paddingTop: 8 }}>
          <div>
            <button className="btn btn-ink btn-lg btn-block" onClick={startFinding}>
              I’m ready — hide it and start finding
            </button>
            <p className="dock-note">The picture disappears for good. Five changes are waiting.</p>
          </div>
        </div>
      )}

      {stage === 'find' && (
        <>
          <p className="eq-feedback muted">
            Tap up to five squares you think changed. Tap a marked square again to remove it.
          </p>
          <div className="btn-row">
            <button className="btn btn-line-felt btn-sm" onClick={() => setMarks(new Set())} disabled={marks.size === 0}>
              Clear marks
            </button>
            <button className="btn btn-ink btn-sm" onClick={() => check(marks)} disabled={marks.size === 0}>
              Check {marks.size} mark{marks.size === 1 ? '' : 's'}
            </button>
          </div>
        </>
      )}

      {stage === 'result' && (
        <section className="paper">
          <div className="row-between">
            <h3 className="card-title">
              {lastScore === 5 ? 'All five changes found.' : `${lastScore} of 5 changes found.`}
            </h3>
            <span className="muted">✓ yours · ✕ missed or wrong</span>
          </div>
          <button className="btn btn-ink btn-block" style={{ marginTop: 12 }} onClick={nextRound}>
            {round + 1 >= ROUNDS ? 'See the final tally' : `Next picture (${round + 2} of ${ROUNDS})`}
          </button>
        </section>
      )}
    </SoloFrame>
  );
}
