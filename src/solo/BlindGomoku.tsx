import { useEffect, useRef, useState } from 'react';
import { IntroCard, ResultCard, SoloFrame, useBest, type SoloProps } from './kit';
import { mulberry32, randomSeed } from '../lib/rng';
import { cn } from '../lib/util';

const N = 13;
const WIN_LEN = 5;
const COLORS = ['#F3E7CE', '#EA5A36', '#E2B04A', '#3F9488', '#7FA8D9', '#B58BC9', '#8BAA4A'];
const COLOR_NAMES = ['bone', 'coral', 'mustard', 'sea', 'sky', 'lilac', 'leaf'];
const DIRS: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1]];

export interface GomokuState {
  board: number[]; // 0 empty, 1 player, 2 house
  colors: number[]; // palette index per cell
  last: number;
  turn: 1 | 2;
  winner: 0 | 1 | 2; // 1 player, 2 house, 0 none
  moves: number; // player stones placed
  over: boolean;
}

export function countLine(board: number[], idx: number, dr: number, dc: number, owner: number): number {
  const r0 = Math.floor(idx / N);
  const c0 = idx % N;
  let n = 1;
  for (const sign of [1, -1]) {
    let r = r0 + dr * sign;
    let c = c0 + dc * sign;
    while (r >= 0 && r < N && c >= 0 && c < N && board[r * N + c] === owner) {
      n++;
      r += dr * sign;
      c += dc * sign;
    }
  }
  return n;
}

export function winnerAt(board: number[], idx: number): 0 | 1 | 2 {
  const owner = board[idx];
  if (!owner) return 0;
  for (const [dr, dc] of DIRS) {
    if (countLine(board, idx, dr, dc, owner) >= WIN_LEN) return owner as 1 | 2;
  }
  return 0;
}

function linePotential(board: number[], idx: number, owner: number): number {
  let best = 0;
  for (const [dr, dc] of DIRS) best = Math.max(best, countLine(board, idx, dr, dc, owner));
  return best;
}

/** House move: win if it can, block the player's five if it must, otherwise grow its own lines near the action. */
export function houseMove(board: number[], rnd: () => number): number {
  const empty: number[] = [];
  for (let i = 0; i < board.length; i++) if (!board[i]) empty.push(i);
  if (!empty.length) return -1;
  const score = new Map<number, number>();
  for (const i of empty) {
    const r = Math.floor(i / N);
    const c = i % N;
    let near = false;
    for (let rr = Math.max(0, r - 2); rr <= Math.min(N - 1, r + 2) && !near; rr++) {
      for (let cc = Math.max(0, c - 2); cc <= Math.min(N - 1, c + 2); cc++) {
        if (board[rr * N + cc]) {
          near = true;
          break;
        }
      }
    }
    const test = board.slice();
    test[i] = 2;
    if (linePotential(test, i, 2) >= WIN_LEN) return i; // immediate win
    test[i] = 1;
    const blocksWin = linePotential(test, i, 1) >= WIN_LEN;
    let s = 0;
    const b2 = board.slice();
    b2[i] = 2;
    const pl = linePotential(b2, i, 2);
    const pb = linePotential(test, i, 1);
    s += pl * pl * 3 + pb * pb * 2.2;
    // open three/four shaping
    if (pl >= 4) s += 40;
    if (pb >= 4) s += 60;
    if (near) s += 6;
    s += (13 - (Math.abs(r - 6) + Math.abs(c - 6))) * 0.25;
    if (blocksWin) s += 100000;
    score.set(i, s + rnd() * 1.5);
  }
  let best = empty[0];
  let bestS = -Infinity;
  for (const [i, s] of score) {
    if (s > bestS) {
      bestS = s;
      best = i;
    }
  }
  return best;
}

function initialBoard(): GomokuState {
  return { board: new Array(N * N).fill(0), colors: new Array(N * N).fill(0), last: -1, turn: 1, winner: 0, moves: 0, over: false };
}

function place(state: GomokuState, idx: number, owner: 1 | 2, color: number): GomokuState {
  const board = state.board.slice();
  const colors = state.colors.slice();
  board[idx] = owner;
  colors[idx] = color;
  const w = winnerAt(board, idx);
  const over = w !== 0 || board.every((v) => v !== 0);
  return { ...state, board, colors, last: idx, winner: w, over, turn: owner === 1 ? 2 : 1, moves: state.moves + (owner === 1 ? 1 : 0) };
}

export function playerMove(state: GomokuState, idx: number, color: number): GomokuState {
  if (state.over || state.turn !== 1 || state.board[idx]) return state;
  return place(state, idx, 1, color);
}

export function botMove(state: GomokuState, rnd: () => number): GomokuState {
  if (state.over || state.turn !== 2) return state;
  const idx = houseMove(state.board, rnd);
  if (idx < 0) return state;
  // the house answers with a stone of the same colour as the player's newest stone
  const color = state.last >= 0 ? state.colors[state.last] : 0;
  return place(state, idx, 2, color);
}

type Stage = 'intro' | 'play' | 'done';

export function BlindGomokuGame({ meta, onBack, onRules }: SoloProps) {
  const [stage, setStage] = useState<Stage>('intro');
  const [state, setState] = useState<GomokuState>(() => initialBoard());
  const [sel, setSel] = useState<number | null>(null);
  const [thinking, setThinking] = useState(false);
  const [newBest, setNewBest] = useState(false);
  const seedRef = useRef(randomSeed());
  const rndRef = useRef(mulberry32(seedRef.current));
  const [best, submitBest] = useBest('blind-gomoku');

  const finish = (s: GomokuState) => {
    if (s.winner === 1) setNewBest(submitBest(s.moves));
    else if (s.over && s.winner === 0) submitBest(9999); // draw sets no real score
    setStage('done');
  };

  const begin = () => {
    rndRef.current = mulberry32((seedRef.current = (seedRef.current * 1664525 + 1013904223) >>> 0));
    setState(initialBoard());
    setSel(null);
    setThinking(false);
    setNewBest(false);
    setStage('play');
  };

  // house reply
  const busyRef = useRef(false);
  useEffect(() => {
    if (stage !== 'play' || state.over || state.turn !== 2 || busyRef.current) return;
    busyRef.current = true;
    setThinking(true);
    const id = window.setTimeout(() => {
      busyRef.current = false;
      setThinking(false);
      setState((prev) => {
        if (prev.over || prev.turn !== 2) return prev;
        const next = botMove(prev, rndRef.current);
        if (next.over) window.setTimeout(() => finish(next), 350);
        return next;
      });
    }, 420);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, stage]);

  const chooseColor = (color: number) => {
    if (stage !== 'play' || sel === null || state.turn !== 1 || state.over) return;
    const next = playerMove(state, sel, color);
    if (next === state) return;
    setState(next);
    setSel(null);
    if (next.over) window.setTimeout(() => finish(next), 400);
  };

  if (stage === 'intro') {
    return (
      <SoloFrame title="Blind Gomoku" sub="Season 1 · Day 6 · Hidden stage" onBack={onBack} onRules={onRules}>
        <IntroCard stamp="Hidden stage" tone="cure" title="Blind Gomoku">
          <p className="setup-lede">{meta.brief}</p>
          <ol className="intro-steps">
            <li>You go first on a 13×13 board. Tap an empty square, then pick one of seven colours for your stone.</li>
            <li>The house answers with a stone of that same colour. Nothing on the board marks whose stone is whose — only the newest stone is ringed.</li>
            <li>Use colours as your memory code: five of your own stones in a row, column or diagonal wins.</li>
            <li>Your score is the number of stones you needed. Fewer is better.</li>
          </ol>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 14 }} onClick={begin}>
            Take the first move
          </button>
          {best !== null && best < 9999 && <p className="best-line">Best on this device: {best} stones</p>}
        </IntroCard>
      </SoloFrame>
    );
  }

  if (stage === 'done') {
    const won = state.winner === 1;
    return (
      <SoloFrame title="Blind Gomoku" sub="Season 1 · Day 6 · Hidden stage" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp={won ? 'Five in a row' : state.winner === 2 ? 'The house got five' : 'Board full'}
          tone={won ? 'cure' : 'v'}
          title={won ? 'You saw it before the house did.' : state.winner === 2 ? 'The house saw five first.' : 'A draw on a full board.'}
          reason={
            won
              ? `Five of your stones in a row, placed in ${state.moves} moves.${newBest ? ' A new best on this device.' : ''}`
              : 'Every stone keeps its colour on the board. Play out the pattern in your head and go again.'
          }
          stats={[
            { label: 'Your stones placed', value: String(state.moves) },
            { label: 'Result', value: won ? 'Won' : state.winner === 2 ? 'Lost' : 'Draw' },
          ]}
          actions={
            <>
              <button className="btn btn-ink" onClick={begin}>
                Play the house again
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

  return (
    <SoloFrame title="Blind Gomoku" sub="Season 1 · Day 6 · Hidden stage" onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">{state.turn === 1 ? (sel === null ? 'Your move' : 'Pick a colour for that square') : thinking ? 'The house is thinking…' : 'The house moves'}</span>
          <span className="solo-strip-sub">Your stones: {state.moves} · the newest stone is ringed</span>
        </div>
        <span className="chip chip-felt">House plays your colour</span>
      </div>

      <div className="bg-board" role="grid" aria-label="13 by 13 blind gomoku board">
        {state.board.map((owner, i) => {
          const has = owner !== 0;
          const isSel = sel === i;
          const isLast = state.last === i;
          const dim = sel !== null && !has && !isSel;
          return (
            <button
              key={i}
              type="button"
              className={cn('bg-cell', has && 'taken', isLast && 'last', isSel && 'sel')}
              disabled={has || state.over}
              onClick={() => {
                if (state.turn !== 1 || state.over) return;
                setSel(sel === i ? null : i);
              }}
              aria-label={has ? 'Stone' : `Empty square ${i + 1}`}
            >
              {has && <span className="bg-stone" style={{ background: COLORS[state.colors[i]] }} />}
              {!has && isSel && <span className="bg-pick" aria-hidden="true" />}
              {!has && !isSel && dim && <span className="bg-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <div className="bg-palette" role="group" aria-label="Stone colours">
        {COLORS.map((hex, ci) => (
          <button
            key={ci}
            type="button"
            className="bg-color"
            style={{ background: hex }}
            disabled={sel === null || state.turn !== 1}
            onClick={() => chooseColor(ci)}
            aria-label={`Place a ${COLOR_NAMES[ci]} stone`}
          />
        ))}
      </div>
      <p className="eq-feedback muted">
        {sel === null
          ? 'Tap an empty square, then choose its colour. The house answers with the same colour.'
          : 'Now tap one of the seven colours to place your stone.'}
      </p>
    </SoloFrame>
  );
}
