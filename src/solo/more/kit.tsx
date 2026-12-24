import type { ReactNode } from 'react';
import type { GameDef } from '../../catalog';
import { IntroCard, ResultCard, SoloFrame, type SoloProps } from '../kit';
import { mulberry32, type Rnd } from '../../lib/rng';

export type MProps = SoloProps;

export function MFrame({ meta, onBack, onRules, children }: { meta: GameDef; onBack: () => void; onRules: () => void; children: ReactNode }) {
  return (
    <SoloFrame title={meta.title} sub={`Season ${meta.season} · Day ${meta.day} · ${meta.slot}`} onBack={onBack} onRules={onRules}>
      {children}
    </SoloFrame>
  );
}

export function MIntro({ meta, steps, children, onStart, startLabel, best }: { meta: GameDef; steps: string[]; children?: ReactNode; onStart: () => void; startLabel?: string; best?: string | null }) {
  return (
    <IntroCard stamp={meta.slot} tone={meta.season === 1 ? 'v' : meta.season === 2 ? 'b' : 'cure'} title={meta.title}>
      <p className="setup-lede">{meta.brief}</p>
      {children}
      <ol className="intro-steps">
        {steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 14 }} onClick={onStart}>
        {startLabel || 'Start'}
      </button>
      {best && <p className="best-line">{best}</p>}
    </IntroCard>
  );
}

export function MBest({ label, value }: { label: string; value: string }) {
  return (
    <p className="best-line">
      <b>{label}</b> {value}
    </p>
  );
}

export function MResult({
  stamp,
  tone,
  title,
  reason,
  stats,
  onAgain,
  onBack,
  againLabel,
  children,
}: {
  stamp: string;
  tone: 'v' | 'b' | 'cure' | 'ink';
  title: string;
  reason?: ReactNode;
  stats?: { label: string; value: string }[];
  onAgain: () => void;
  onBack: () => void;
  againLabel?: string;
  children?: ReactNode;
}) {
  return (
    <ResultCard
      stamp={stamp}
      tone={tone}
      title={title}
      reason={reason}
      stats={stats}
      actions={
        <>
          <button className="btn btn-ink" onClick={onAgain}>
            {againLabel || 'Play again'}
          </button>
          <button className="btn btn-line" onClick={onBack}>
            Back to the day
          </button>
        </>
      }
    >
      {children}
    </ResultCard>
  );
}

export function rng(seed?: number): Rnd {
  return mulberry32((seed ?? Math.floor(Math.random() * 0xffffffff)) >>> 0 || 1);
}

export function pick<T>(arr: T[], r: Rnd): T {
  return arr[Math.floor(r() * arr.length)];
}

export function shuffle<T>(arr: T[], r: Rnd): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function sum(a: number[]): number {
  return a.reduce((x, y) => x + y, 0);
}

/** Small chip-style button row */
export function Picks<T extends string | number>({ options, value, onPick, disabled }: { options: { v: T; l: ReactNode; off?: boolean }[]; value?: T | T[] | null; onPick: (v: T) => void; disabled?: boolean }) {
  const on = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <div className="m-picks">
      {options.map((o) => (
        <button key={String(o.v)} type="button" className={'m-pick' + (on(o.v) ? ' on' : '')} disabled={disabled || o.off} onClick={() => onPick(o.v)}>
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function ScoreLines({ rows }: { rows: { name: string; value: string; me?: boolean }[] }) {
  return (
    <div className="m-scores">
      {rows.map((r, i) => (
        <div key={i} className={'m-score' + (r.me ? ' me' : '')}>
          <span>{r.name}</span>
          <b className="num">{r.value}</b>
        </div>
      ))}
    </div>
  );
}
