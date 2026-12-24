import { useEffect, useState } from 'react';
import type { OnlineConfig } from '../lib/net';
import { cn } from '../lib/util';
import { viewBase, type DuelAdapter, type DuelPlayer, type DuelViewBase } from './common';

const N = 5;
const POINTS = 25;
const GOATS_TOTAL = 20;

/** Orthogonal neighbours plus the two long diagonals (standard Bagh Chal lines). */
export const BC_ADJ: number[][] = (() => {
  const adj: number[][] = Array.from({ length: POINTS }, () => []);
  const add = (a: number, b: number) => {
    if (a < 0 || a >= POINTS || b < 0 || b >= POINTS) return;
    if (!adj[a].includes(b)) adj[a].push(b);
    if (!adj[b].includes(a)) adj[b].push(a);
  };
  const link = (r1: number, c1: number, r2: number, c2: number) => {
    if (r2 < 0 || r2 >= N || c2 < 0 || c2 >= N) return;
    add(r1 * N + c1, r2 * N + c2);
  };
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      link(r, c, r - 1, c);
      link(r, c, r + 1, c);
      link(r, c, r, c - 1);
      link(r, c, r, c + 1);
      if (r === c) {
        link(r, c, r - 1, c - 1);
        link(r, c, r + 1, c + 1);
      }
      if (r + c === N - 1) {
        link(r, c, r - 1, c + 1);
        link(r, c, r + 1, c - 1);
      }
    }
  }
  return adj;
})();

export interface BCBoardState {
  tigers: number[]; // 25
  goats: number[]; // 25
  goatsLeft: number;
  captured: number;
}

export type BCAction =
  | { type: 'tiger'; from: number; to: number }
  | { type: 'goat'; from?: number; to: number }
  | { type: 'again' };

export interface BCState {
  game: 'baghchal';
  code: string;
  hostId: string;
  players: DuelPlayer[];
  started: boolean;
  first: 0 | 1;
  turn: 0 | 1;
  step: 'tiger' | 'goat';
  opening: boolean;
  boards: [BCBoardState, BCBoardState]; // board t: player t is tigers
  winner: 0 | 1 | null;
  winReason: string;
  draw: boolean;
  plies: number;
}

export interface BCView extends DuelViewBase {
  step: 'tiger' | 'goat';
  opening: boolean;
  boards: [BCBoardState, BCBoardState];
  winReason: string;
}

function emptyBoard(): BCBoardState {
  return { tigers: new Array(POINTS).fill(0), goats: new Array(POINTS).fill(0), goatsLeft: GOATS_TOTAL, captured: 0 };
}

function freshBoardB(): BCBoardState {
  const b = emptyBoard();
  for (const corner of [0, 4, 20, 24]) b.tigers[corner] = 1;
  return b;
}

function clone(s: BCState): BCState {
  return structuredClone(s);
}

function freshState(s: BCState, first: 0 | 1): void {
  s.first = first;
  s.turn = first;
  s.step = 'goat';
  s.opening = true;
  s.boards = [freshBoardB(), freshBoardB()];
  s.winner = null;
  s.winReason = '';
  s.draw = false;
  s.plies = 0;
}

export interface TigerMove {
  from: number;
  to: number;
  jump: boolean;
}

export function tigerMoves(b: BCBoardState): TigerMove[] {
  const out: TigerMove[] = [];
  for (let i = 0; i < POINTS; i++) {
    if (!b.tigers[i]) continue;
    for (const nb of BC_ADJ[i]) {
      if (b.goats[nb] === 0 && b.tigers[nb] === 0) {
        out.push({ from: i, to: nb, jump: false });
        continue;
      }
      if (b.goats[nb]) {
        const r = Math.floor(i / N);
        const c = i % N;
        const r1 = Math.floor(nb / N);
        const c1 = nb % N;
        const r2 = r1 + (r1 - r);
        const c2 = c1 + (c1 - c);
        if (r2 < 0 || r2 >= N || c2 < 0 || c2 >= N) continue;
        const land = r2 * N + c2;
        if (BC_ADJ[nb].includes(land) && b.goats[land] === 0 && b.tigers[land] === 0) {
          out.push({ from: i, to: land, jump: true });
        }
      }
    }
  }
  return out;
}

export interface GoatMove {
  from?: number;
  to: number;
}

export function goatMoves(b: BCBoardState): GoatMove[] {
  const out: GoatMove[] = [];
  if (b.goatsLeft > 0) {
    for (let i = 0; i < POINTS; i++) if (!b.tigers[i] && !b.goats[i]) out.push({ to: i });
    return out;
  }
  for (let i = 0; i < POINTS; i++) {
    if (!b.goats[i]) continue;
    for (const nb of BC_ADJ[i]) {
      if (!b.tigers[nb] && !b.goats[nb]) out.push({ from: i, to: nb });
    }
  }
  return out;
}

/** Winner of a single board as a player index, or null. Board b: player b owns the tigers. */
export function boardWinner(b: BCBoardState, boardIdx: 0 | 1): { winner: 0 | 1; reason: string } | null {
  if (b.captured >= 5) return { winner: boardIdx, reason: 'Five goats captured' };
  if (tigerMoves(b).length === 0) return { winner: (1 - boardIdx) as 0 | 1, reason: 'Tigers have no move' };
  if (b.goatsLeft === 0 && goatMoves(b).length === 0) return { winner: boardIdx, reason: 'Goats have no move' };
  return null;
}

export function bcActIdx(state: BCState, actor: 0 | 1, action: BCAction): BCState {
  if (!state.started || state.winner !== null || state.draw) return state;
  if (action.type === 'again') return state;
  if (actor !== state.turn) return state;
  const s = clone(state);

  if (s.step === 'tiger') {
    if (action.type !== 'tiger') return state;
    const b = s.boards[actor]; // actor is the tiger owner on board `actor`
    const legal = tigerMoves(b).some((m) => m.from === action.from && m.to === action.to);
    if (!legal) return state;
    const jump = b.goats[action.to] === 0 && b.tigers[action.to] === 0;
    // work out whether it was a jump: landing two steps away
    const rf = Math.floor(action.from / N);
    const cf = action.from % N;
    const rt = Math.floor(action.to / N);
    const ct = action.to % N;
    const isJump = Math.abs(rt - rf) === 2 || Math.abs(ct - cf) === 2;
    void jump;
    b.tigers[action.from] = 0;
    b.tigers[action.to] = 1;
    if (isJump) {
      const mid = ((rf + rt) / 2) * N + (cf + ct) / 2;
      b.goats[mid] = 0;
      b.captured += 1;
    }
    afterMove(s, actor, 'tiger');
    return s;
  }

  // goat step: actor moves goats on board (1 - actor)
  if (action.type !== 'goat') return state;
  const boardIdx = (1 - actor) as 0 | 1;
  const b = s.boards[boardIdx];
  if (b.goatsLeft > 0) {
    if (action.from !== undefined) return state;
    if (action.to < 0 || action.to >= POINTS || b.tigers[action.to] || b.goats[action.to]) return state;
    b.goats[action.to] = 1;
    b.goatsLeft -= 1;
  } else {
    if (action.from === undefined) return state;
    if (!b.goats[action.from]) return state;
    if (!BC_ADJ[action.from].includes(action.to)) return state;
    if (b.tigers[action.to] || b.goats[action.to]) return state;
    b.goats[action.from] = 0;
    b.goats[action.to] = 1;
  }
  afterMove(s, actor, 'goat');
  return s;
}

function afterMove(s: BCState, actor: 0 | 1, kind: 'tiger' | 'goat'): void {
  s.plies += 1;
  const boardIdx = (kind === 'tiger' ? actor : 1 - actor) as 0 | 1;
  const w = boardWinner(s.boards[boardIdx], boardIdx);
  if (w) {
    s.winner = w.winner;
    s.winReason = `${w.reason} on Board ${boardIdx + 1}`;
    return;
  }
  if (s.opening) {
    s.opening = false;
    s.step = 'tiger';
    s.turn = (1 - s.turn) as 0 | 1;
    return;
  }
  if (kind === 'tiger') {
    s.step = 'goat';
  } else {
    s.step = 'tiger';
    s.turn = (1 - s.turn) as 0 | 1;
  }
  if (s.plies >= 300) {
    s.winner = null;
    s.draw = true;
  }
}

function newState(code: string, hostId: string, players: DuelPlayer[], started: boolean, first: 0 | 1): BCState {
  const s: BCState = {
    game: 'baghchal',
    code,
    hostId,
    players,
    started,
    first,
    turn: first,
    step: 'goat',
    opening: true,
    boards: [freshBoardB(), freshBoardB()],
    winner: null,
    winReason: '',
    draw: false,
    plies: 0,
  };
  freshState(s, first);
  return s;
}

export function bcView(state: BCState, viewerId: string | null, ctx: { code: string }, now = Date.now()): BCView {
  return {
    ...viewBase(state, viewerId, 'baghchal', now),
    code: ctx.code || state.code,
    step: state.step,
    opening: state.opening,
    boards: [
      { tigers: state.boards[0].tigers.slice(), goats: state.boards[0].goats.slice(), goatsLeft: state.boards[0].goatsLeft, captured: state.boards[0].captured },
      { tigers: state.boards[1].tigers.slice(), goats: state.boards[1].goats.slice(), goatsLeft: state.boards[1].goatsLeft, captured: state.boards[1].captured },
    ],
    winReason: state.winReason,
  };
}

export const bcOnline: OnlineConfig<BCState, BCView, BCAction> = {
  game: 'baghchal',
  create: (code, host) => newState(code, host.clientId, [{ id: host.clientId, name: host.name }], false, 0),
  join: (state, client) => {
    const existing = state.players.find((p) => p.id === client.clientId);
    if (existing) return { state, admit: true };
    if (state.players.length >= 2 || state.started) return { state, admit: false, reason: 'This duel already has its two players.' };
    const s = clone(state);
    s.players.push({ id: client.clientId, name: client.name });
    s.started = true;
    freshState(s, Math.random() < 0.5 ? 0 : 1);
    return { state: s, admit: true };
  },
  leave: (state) => state,
  act: (state, clientId, action) => {
    const i = state.players.findIndex((p) => p.id === clientId);
    if (i < 0) return state;
    if (action.type === 'again') {
      if (clientId !== state.hostId || !state.started || !(state.winner !== null || state.draw)) return state;
      const s = clone(state);
      freshState(s, s.first === 0 ? 1 : 0);
      return s;
    }
    return bcActIdx(state, i as 0 | 1, action);
  },
  tick: (state) => state,
  view: (state, viewerId, ctx) => bcView(state, viewerId, ctx),
};

export const bcLocal = {
  create(first: string, second: string, _now: number) {
    return newState('LOCAL', 'p0', [{ id: 'p0', name: first || 'Player 1' }, { id: 'p1', name: second || 'Player 2' }], true, Math.random() < 0.5 ? 0 : 1);
  },
  view(s: BCState, now: number) {
    return bcView(s, null, { code: 'LOCAL' }, now);
  },
  act(s: BCState, a: BCAction, _now: number) {
    if (a.type === 'again') {
      const c = clone(s);
      freshState(c, c.first === 0 ? 1 : 0);
      return c;
    }
    return bcActIdx(s, s.turn, a);
  },
  again(s: BCState, _now: number) {
    const c = clone(s);
    freshState(c, c.first === 0 ? 1 : 0);
    return c;
  },
};

const CENTER = (i: number) => ({ x: 26 + (i % N) * 52, y: 26 + Math.floor(i / N) * 52 });

function BaghChalBoard({ view, send }: { view: BCView; send: (a: BCAction) => void }) {
  const local = view.you === null;
  const meIdx = (local ? view.turn : (view.you as 0 | 1)) as 0 | 1;
  const canAct = view.started && view.winner === null && !view.draw && (local || view.you === view.turn);
  const activeBoard = (view.step === 'tiger' ? meIdx : 1 - meIdx) as 0 | 1;
  const [sel, setSel] = useState<number | null>(null);

  useEffect(() => {
    setSel(null);
  }, [view.turn, view.step, view.opening, view.winner]);

  const board = view.boards[activeBoard];
  const myRoleOnActive: 'tiger' | 'goat' = view.step;
  const dests = new Map<number, { from?: number }>();
  if (canAct) {
    if (view.step === 'tiger') {
      const moves = tigerMoves(board).filter((m) => m.from === sel);
      for (const m of moves) dests.set(m.to, { from: m.from });
    } else if (board.goatsLeft > 0) {
      for (const m of goatMoves(board)) dests.set(m.to, {});
    } else if (sel !== null) {
      for (const m of goatMoves(board)) if (m.from === sel) dests.set(m.to, { from: sel });
    }
  }

  const tap = (bIdx: 0 | 1, i: number) => {
    if (!canAct || bIdx !== activeBoard) return;
    const b = view.boards[bIdx];
    if (view.step === 'tiger') {
      if (b.tigers[i] && sel !== i) {
        setSel(i);
        return;
      }
      if (sel !== null && dests.has(i)) {
        send({ type: 'tiger', from: sel, to: i });
        setSel(null);
      } else if (b.tigers[i] && sel === i) {
        setSel(null);
      }
      return;
    }
    // goats
    if (b.goatsLeft > 0) {
      if (!b.tigers[i] && !b.goats[i]) send({ type: 'goat', to: i });
      return;
    }
    if (sel !== null && dests.has(i)) {
      send({ type: 'goat', from: sel, to: i });
      setSel(null);
      return;
    }
    if (b.goats[i]) setSel(sel === i ? null : i);
  };

  const lines: React.ReactNode[] = [];
  BC_ADJ.forEach((list, a) =>
    list
      .filter((b) => b > a)
      .map((b) => {
        const p = CENTER(a);
        const q = CENTER(b);
        return <line key={`${a}-${b}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="rgba(21,32,27,.4)" strokeWidth="2.2" strokeLinecap="round" />;
      }),
  );

  return (
    <div className="bc-boards">
      {([0, 1] as const).map((bIdx) => {
        const b = view.boards[bIdx];
        const tigerP = view.players[bIdx];
        const goatP = view.players[1 - bIdx];
        const isActive = bIdx === activeBoard && view.winner === null && !view.draw;
        return (
          <section key={bIdx} className={cn('paper duel-card bc-card', isActive && 'active')}>
            <div className="bc-head">
              <span className="bc-title">
                Board {bIdx + 1} · <b>{tigerP?.name || '—'}</b> tigers vs <b>{goatP?.name || '—'}</b> goats
              </span>
              <span className="bc-stats num">
                {b.captured}/5 caught · {b.goatsLeft} goats to place
              </span>
            </div>
            <div className="bc-board">
              <svg viewBox="0 0 260 260" className="bc-lines" aria-hidden="true">
                {lines}
              </svg>
              {Array.from({ length: POINTS }, (_, i) => {
                const hasTiger = !!b.tigers[i];
                const hasGoat = !!b.goats[i];
                const canPickTiger = canAct && isActive && view.step === 'tiger' && hasTiger;
                const canPickGoat = canAct && isActive && view.step === 'goat' && hasGoat && b.goatsLeft === 0;
                const isSel = sel === i && isActive;
                const isDest = isActive && dests.has(i);
                const movableHere = canAct && isActive && ((view.step === 'tiger' && hasTiger && tigerMoves(b).some((m) => m.from === i)) || (view.step === 'goat' && b.goatsLeft === 0 && hasGoat && goatMoves(b).some((m) => m.from === i)));
                return (
                  <button
                    key={i}
                    type="button"
                    className={cn(
                      'bc-pt',
                      (canPickTiger || canPickGoat) && 'pickable',
                      movableHere && 'movable',
                      isSel && 'sel',
                      isDest && 'dest',
                    )}
                    onClick={() => tap(bIdx, i)}
                    aria-label={hasTiger ? 'Tiger' : hasGoat ? 'Goat' : 'Empty point'}
                  >
                    {hasTiger && <span className="bc-tiger" aria-hidden="true" />}
                    {hasGoat && <span className="bc-goat" aria-hidden="true" />}
                    {isDest && <span className="bc-destring" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export const bcAdapter: DuelAdapter<BCState, BCView, BCAction> = {
  key: 'bagh-chal',
  online: bcOnline,
  local: bcLocal,
  Board: BaghChalBoard,
  headline: (v) => {
    if (v.winner !== null) return `${v.players[v.winner]?.name || 'Player'} wins`;
    if (v.draw) return 'A draw after 300 moves';
    if (v.opening) return `${v.players[v.turn]?.name}: place the first goat`;
    if (v.step === 'tiger') return `${v.players[v.turn]?.name}: move tigers on Board ${v.turn + 1}`;
    return `${v.players[v.turn]?.name}: move goats on Board ${2 - v.turn}`;
  },
  hint: (v) =>
    v.opening
      ? 'The first turn is a single goat placement on the board where you are the goats.'
      : v.step === 'tiger'
        ? 'Move a tiger one step, or jump a goat to capture it. Five goats captured wins the game.'
        : 'Place a goat on an empty point, or slide one along a line once all twenty are placed.',
};
