import { useState, type ReactNode } from 'react';
import type { GameDef } from '../catalog';
import { GameTopBar } from '../components/GameTopBar';
import { loadJson, saveJson } from '../lib/util';

export interface SoloProps {
  meta: GameDef;
  onBack: () => void;
  onRules: () => void;
}

export function SoloFrame({
  title,
  sub,
  onBack,
  onRules,
  children,
  dock,
}: {
  title: string;
  sub?: string;
  onBack: () => void;
  onRules: () => void;
  children: ReactNode;
  dock?: ReactNode;
}) {
  return (
    <div className="screen felt-bg solo-screen">
      <GameTopBar title={title} sub={sub} onBack={onBack} onRules={onRules} />
      <div className="wrap screen-body solo-body">{children}</div>
      {dock && (
        <div className="cta-dock dock-block">
          <div className="wrap">{dock}</div>
        </div>
      )}
    </div>
  );
}

export function ResultCard({
  stamp,
  tone,
  title,
  reason,
  stats,
  actions,
  children,
}: {
  stamp: string;
  tone: 'v' | 'b' | 'cure' | 'ink';
  title: string;
  reason?: ReactNode;
  stats?: { label: string; value: string }[];
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const stampCls = tone === 'v' ? 'stamp-v' : tone === 'b' ? 'stamp-b' : tone === 'cure' ? 'stamp-cure' : 'stamp-ink';
  const verdictCls = tone === 'v' ? 'verdict-terrorists' : tone === 'cure' ? 'verdict-citizens' : 'verdict-aborted';
  return (
    <section className={`paper verdict ${verdictCls}`}>
      <span className={`stamp stamp-big ${stampCls}`}>{stamp}</span>
      <h1 className="display verdict-title">{title}</h1>
      {reason && <div className="verdict-reason">{reason}</div>}
      {stats && stats.length > 0 && (
        <dl className="stat-row">
          {stats.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd className="display num">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
      {actions && <div className="btn-row result-actions">{actions}</div>}
    </section>
  );
}

export function IntroCard({
  stamp,
  tone,
  title,
  children,
  steps,
}: {
  stamp: string;
  tone: 'v' | 'b' | 'cure' | 'ink';
  title: string;
  children?: ReactNode;
  steps?: string[];
}) {
  const stampCls = tone === 'v' ? 'stamp-v' : tone === 'b' ? 'stamp-b' : tone === 'cure' ? 'stamp-cure' : 'stamp-ink';
  return (
    <section className="paper setup-slip">
      <span className={`stamp ${stampCls}`}>{stamp}</span>
      <h1 className="display setup-title">{title}</h1>
      {children}
      {steps && steps.length > 0 && (
        <ol className="intro-steps">
          {steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Best score kept on this device. Lower is better by default. */
export function useBest(key: string, lowerIsBetter = true): [number | null, (v: number) => boolean] {
  const [best, setBest] = useState<number | null>(() => loadJson<number | null>('dpd1-best-' + key, null));
  const submit = (v: number) => {
    if (best === null || (lowerIsBetter ? v < best : v > best)) {
      setBest(v);
      saveJson('dpd1-best-' + key, v);
      return true;
    }
    return false;
  };
  return [best, submit];
}

export function BestLine({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <p className="best-line">
      <b>Best on this device:</b> {label} {value}
    </p>
  );
}

export function fmtTotal(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
