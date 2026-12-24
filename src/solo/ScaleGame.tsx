import { useRef, useState } from 'react';
import { IntroCard, ResultCard, SoloFrame, useBest, type SoloProps } from './kit';
import { Sheet } from '../components/ui';
import { randomSeed } from '../lib/rng';
import { cn } from '../lib/util';
import {
  MINERALS,
  PAN_KEYS,
  SEATS,
  addPending,
  canName,
  nameWeights,
  newScaleGame,
  pendingTotal,
  removePending,
  scoreOf,
  seatRemaining,
  weigh,
  type PanKey,
  type ScaleState,
} from './scaleEngine';

const PAN_LABEL: Record<PanKey, string> = {
  mainL: 'Main scale · left pan',
  mainR: 'Main scale · right pan',
  testL: 'Test scale · left pan',
  testR: 'Test scale · right pan',
};

function Diamond({ hex, size = 16 }: { hex: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <polygon points="10,2 18,9 10,18 2,9" fill={hex} stroke="rgba(21,32,27,.6)" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function CubeRow({ counts, pending, hexOf }: { counts: number[]; pending: number[]; hexOf: (i: number) => string }) {
  const chips: React.ReactNode[] = [];
  counts.forEach((c, i) => {
    for (let k = 0; k < c; k++) chips.push(<span key={`c${i}-${k}`} className="sc-cube" style={{ background: hexOf(i), opacity: 0.72 }} />);
  });
  pending.forEach((c, i) => {
    for (let k = 0; k < c; k++) chips.push(<span key={`p${i}-${k}`} className="sc-cube pending" style={{ background: hexOf(i) }} />);
  });
  return <>{chips.length ? chips : <span className="sc-pan-empty">empty</span>}</>;
}

function tiltLabel(t: -1 | 0 | 1 | null): string {
  if (t === null) return 'Not weighed yet';
  if (t === 0) return 'Level';
  return t === 1 ? 'Left side down' : 'Right side down';
}

export function ScaleGame({ meta, onBack, onRules }: SoloProps) {
  const [state, setState] = useState<ScaleState>(() => newScaleGame(randomSeed()));
  const [panSheet, setPanSheet] = useState<PanKey | null>(null);
  const [naming, setNaming] = useState(false);
  const [guess, setGuess] = useState<number[]>([5, 5, 5, 5, 5]);
  const [newBest, setNewBest] = useState(false);
  const [best, submitBest] = useBest('scale');
  const startedRef = useRef(true);

  const begin = () => {
    setState(newScaleGame(randomSeed()));
    setPanSheet(null);
    setNaming(false);
    setNewBest(false);
    startedRef.current = true;
  };

  // results
  if (state.phase !== 'play' && startedRef.current) {
    const won = state.phase === 'won';
    const score = scoreOf(state);
    return (
      <SoloFrame title="Scale Game" sub="Season 1 · Day 4 · Prize match" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp={won ? 'Weights named' : 'Out of cubes'}
          tone={won ? 'b' : 'v'}
          title={won ? 'All five, right to the gram.' : 'No seat could weigh any more.'}
          reason={
            won
              ? 'The main scale was level, and your guess matched every mineral on the first right set.'
              : 'Every seat ran below two cubes. The hidden weights were:'
          }
          stats={[
            { label: 'Cubes placed', value: String(state.cubesPlaced) },
            { label: 'Wrong sets', value: String(state.wrongCalls) },
            { label: 'Score (lower is better)', value: String(score) },
          ]}
          actions={
            <>
              <button
                className="btn btn-ink"
                onClick={() => {
                  begin();
                }}
              >
                Five new minerals
              </button>
              <button className="btn btn-line" onClick={onBack}>
                Back to Day 4
              </button>
            </>
          }
        >
          <div className="sc-reveal">
            {MINERALS.map((m, i) => (
              <span key={m.name} className="sc-reveal-row">
                <Diamond hex={m.hex} /> {m.name} <b className="num">{state.weights[i]} g</b>
              </span>
            ))}
          </div>
        </ResultCard>
      </SoloFrame>
    );
  }

  const mineralsPool = state.pools[state.seat];

  return (
    <SoloFrame title="Scale Game" sub="Season 1 · Day 4 · Prize match" onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">
            Seat {state.seat + 1} of {SEATS}
          </span>
          <span className="solo-strip-sub">
            Cubes placed {state.cubesPlaced} · wrong sets {state.wrongCalls}
          </span>
        </div>
        <span className="chip chip-felt">Score so far {scoreOf(state)}</span>
      </div>

      <section className="paper sc-clue">
        <div className="sc-minerals">
          {MINERALS.map((m, i) => (
            <span key={m.name} className="sc-mineral">
              <Diamond hex={m.hex} /> {m.name}
            </span>
          ))}
        </div>
        <p className="card-note">
          <b>Clue:</b> {MINERALS[state.clue.i].name} weighs <b>{state.weights[state.clue.i]} g</b> and is the{' '}
          {['1st', '2nd', '3rd', '4th', '5th'][state.clue.rank - 1]} lightest. All five weights are different whole numbers
          from 1 to 20.
        </p>
      </section>

      <section className="paper sc-scales">
        {(['main', 'test'] as const).map((which) => {
          const tilt = state.lastTilt ? state.lastTilt[which] : null;
          const deg = tilt === 1 ? -7 : tilt === -1 ? 7 : 0;
          const lk: PanKey = which === 'main' ? 'mainL' : 'testL';
          const rk: PanKey = which === 'main' ? 'mainR' : 'testR';
          return (
            <div className="sc-scale" key={which}>
              <div className="sc-scale-title">{which === 'main' ? 'Main scale' : 'Test scale'}</div>
              <div className="sc-beam-wrap" aria-hidden="true">
                <span className="sc-fulcrum" />
                <span className="sc-beam" style={{ transform: `rotate(${deg}deg)` }} />
              </div>
              <div className="sc-pans">
                <button type="button" className="sc-pan" onClick={() => setPanSheet(lk)} aria-label={`${PAN_LABEL[lk]} — add cubes`}>
                  <CubeRow counts={state.committed[lk]} pending={state.pending[lk]} hexOf={(i) => MINERALS[i].hex} />
                </button>
                <button type="button" className="sc-pan" onClick={() => setPanSheet(rk)} aria-label={`${PAN_LABEL[rk]} — add cubes`}>
                  <CubeRow counts={state.committed[rk]} pending={state.pending[rk]} hexOf={(i) => MINERALS[i].hex} />
                </button>
              </div>
              <div className="sc-pan-labels" aria-hidden="true">
                <span>left</span>
                <span>right</span>
              </div>
              <div className={cn('sc-tilt', tilt === 0 && 'level')}>{tiltLabel(tilt)}</div>
            </div>
          );
        })}
      </section>

      <p className={cn('eq-feedback', state.message ? 'bad' : 'muted')} aria-live="polite">
        {state.message ||
          (pendingTotal(state) > 0
            ? `${pendingTotal(state)} cube${pendingTotal(state) === 1 ? '' : 's'} ready on the pans. Weigh when you have at least two.`
            : 'Tap a pan to add cubes from this seat’s supply, then weigh. The scales only tip when the turn ends.')}
      </p>

      <div className="btn-row">
        <button type="button" className="btn btn-ink" onClick={() => setState(weigh(state))} disabled={pendingTotal(state) < 2}>
          Weigh the scales
        </button>
        <button
          type="button"
          className="btn btn-brass"
          onClick={() => {
            setGuess([5, 5, 5, 5, 5]);
            setNaming(true);
          }}
          disabled={!canName(state)}
        >
          Name the weights
        </button>
      </div>
      <div className="btn-row" style={{ marginTop: 8 }}>
        <button type="button" className="btn btn-line-felt btn-sm" onClick={() => setState({ ...state, phase: 'lost', message: '' })}>
          Give up (shows the weights)
        </button>
        <button type="button" className="btn btn-line-felt btn-sm" onClick={begin}>
          New minerals
        </button>
      </div>

      <Sheet
        open={panSheet !== null}
        onClose={() => setPanSheet(null)}
        title={panSheet ? PAN_LABEL[panSheet] : ''}
        sub={`Seat ${state.seat + 1}’s cubes. Each seat holds two cubes of every mineral and only uses its own.`}
      >
        {panSheet && (
          <div className="sc-sheet-list">
            {MINERALS.map((m, i) => {
              const inPan = state.pending[panSheet][i];
              const left = seatRemaining(state, i);
              return (
                <div className="sc-sheet-row" key={m.name}>
                  <span className="sc-sheet-name">
                    <Diamond hex={m.hex} /> {m.name}
                    <em>{left} left</em>
                  </span>
                  <span className="sc-stepper">
                    <button type="button" className="sc-step" onClick={() => setState(removePending(state, panSheet, i))} disabled={inPan <= 0} aria-label={`Remove one ${m.name} from this pan`}>
                      −
                    </button>
                    <b className="num">{inPan}</b>
                    <button type="button" className="sc-step" onClick={() => setState(addPending(state, panSheet, i))} disabled={left <= 0} aria-label={`Add one ${m.name} to this pan`}>
                      +
                    </button>
                  </span>
                </div>
              );
            })}
            <button type="button" className="btn btn-ink btn-block" onClick={() => setPanSheet(null)}>
              Done with this pan
            </button>
          </div>
        )}
      </Sheet>

      <Sheet
        open={naming}
        onClose={() => setNaming(false)}
        title="Name all five weights"
        sub="The main scale is level. A wrong set costs 3 on your score and play goes on."
      >
        <div className="sc-sheet-list">
          {MINERALS.map((m, i) => (
            <div className="sc-sheet-row" key={m.name}>
              <span className="sc-sheet-name">
                <Diamond hex={m.hex} /> {m.name}
              </span>
              <span className="sc-stepper">
                <button type="button" className="sc-step" onClick={() => setGuess(guess.map((g, k) => (k === i ? Math.max(1, g - 1) : g)))} aria-label={`Less ${m.name}`}>
                  −
                </button>
                <b className="num sc-guess">{guess[i]}</b>
                <button type="button" className="sc-step" onClick={() => setGuess(guess.map((g, k) => (k === i ? Math.min(20, g + 1) : g)))} aria-label={`More ${m.name}`}>
                  +
                </button>
              </span>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-ink btn-block"
            onClick={() => {
              const next = nameWeights(state, guess);
              if (next.phase === 'won') setNewBest(submitBest(scoreOf(next)));
              setState(next);
              setNaming(false);
            }}
          >
            Name them — grams
          </button>
        </div>
      </Sheet>
    </SoloFrame>
  );
}
