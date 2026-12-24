import { useEffect, useState } from 'react';
import type { OnlineConfig } from '../lib/net';
import { viewBase, type DuelAdapter, type DuelPlayer, type DuelViewBase } from './common';

export const NMM_POINTS: [number, number][] = [
  [24, 24], [180, 24], [336, 24], [336, 180], [336, 336], [180, 336], [24, 336], [24, 180],
  [80, 80], [180, 80], [280, 80], [280, 180], [280, 280], [180, 280], [80, 280], [80, 180],
  [136, 136], [180, 136], [224, 136], [224, 180], [224, 224], [180, 224], [136, 224], [136, 180],
];

export const NMM_ADJ: number[][] = (() => {
  const pairs: [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0],
    [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 8],
    [16, 17], [17, 18], [18, 19], [19, 20], [20, 21], [21, 22], [22, 23], [23, 16],
    [1, 9], [9, 17], [3, 11], [11, 19], [5, 13], [13, 21], [7, 15], [15, 23],
  ];
  const adj: number[][] = Array.from({ length: 24 }, () => []);
  for (const [a, b] of pairs) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj;
})();

export const NMM_LINES: number[][] = [
  [0, 1, 2], [8, 9, 10], [16, 17, 18],
  [4, 5, 6], [12, 13, 14], [20, 21, 22],
  [0, 7, 6], [8, 15, 14], [16, 23, 22],
  [2, 3, 4], [10, 11, 12], [18, 19, 20],
  [1, 9, 17], [3, 11, 19], [5, 13, 21], [7, 15, 23],
];

export type NMMAction =
  | { type: 'place'; to: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'remove'; at: number }
  | { type: 'again' };

export interface NMMState {
  game: 'nmm';
  code: string;
  hostId: string;
  players: DuelPlayer[];
  started: boolean;
  board: number[]; // 0 empty, 1 player 0, 2 player 1
  turn: 0 | 1;
  phase: 'placing' | 'moving' | 'over';
  placed: [number, number];
  onBoard: [number, number];
  pendingRemove: boolean;
  winner: 0 | 1 | null;
  draw: boolean;
  dryPlies: number;
  firstPlayer: 0 | 1;
}

export interface NMMView extends DuelViewBase {
  board: number[];
  phase: 'placing' | 'moving' | 'over';
  placed: [number, number];
  onBoard: [number, number];
  pendingRemove: boolean;
  dryPlies: number;
}

function clone(s: NMMState): NMMState {
  return structuredClone(s);
}

function inMill(board: number[], cell: number, p: number): boolean {
  return NMM_LINES.some((line) => line.includes(cell) && line.every((c) => board[c] === p));
}

export function removableFor(board: number[], opponent: number): number[] {
  const cells: number[] = [];
  board.forEach((v, i) => {
    if (v === opponent) cells.push(i);
  });
  const loose = cells.filter((i) => !inMill(board, i, opponent));
  return loose.length ? loose : cells;
}

export function hasMove(s: NMMState, p: 0 | 1): boolean {
  const me = p + 1;
  if (s.onBoard[p] < 3) return false;
  const canFly = s.onBoard[p] === 3;
  for (let i = 0; i < 24; i++) {
    if (s.board[i] !== me) continue;
    if (canFly) {
      if (s.board.some((v) => v === 0)) return true;
    } else if (NMM_ADJ[i].some((n) => s.board[n] === 0)) {
      return true;
    }
  }
  return false;
}

function freshBoard(s: NMMState, first: 0 | 1): void {
  s.board = new Array(24).fill(0);
  s.turn = first;
  s.firstPlayer = first;
  s.phase = 'placing';
  s.placed = [0, 0];
  s.onBoard = [0, 0];
  s.pendingRemove = false;
  s.winner = null;
  s.draw = false;
  s.dryPlies = 0;
}

function endIfDraw(s: NMMState): boolean {
  if (s.winner !== null || s.draw) return true;
  if (s.dryPlies >= 40) {
    if (s.onBoard[0] === s.onBoard[1]) {
      s.draw = true;
    } else {
      s.winner = s.onBoard[0] > s.onBoard[1] ? 0 : 1;
    }
    s.phase = 'over';
    return true;
  }
  return false;
}

function switchTurn(s: NMMState): void {
  const other: 0 | 1 = s.turn === 0 ? 1 : 0;
  if (s.placed[0] === 9 && s.placed[1] === 9 && s.phase === 'placing') s.phase = 'moving';
  if (endIfDraw(s)) return;
  if (s.phase === 'moving') {
    if (s.onBoard[other] < 3) {
      s.winner = s.turn;
      s.phase = 'over';
      return;
    }
    if (!hasMove(s, other)) {
      s.winner = s.turn;
      s.phase = 'over';
      return;
    }
  }
  s.turn = other;
}

/** Apply an action for player index `actor` (0 or 1). 'again' is handled by the caller. */
export function nmmActIdx(state: NMMState, actor: 0 | 1, action: NMMAction): NMMState {
  if (!state.started || state.phase === 'over') return state;
  if (actor !== state.turn) return state;
  const s = clone(state);
  const me = actor + 1;
  const opp = me === 1 ? 2 : 1;

  if (action.type === 'remove') {
    if (!s.pendingRemove) return state;
    if (s.board[action.at] !== opp) return state;
    if (!removableFor(s.board, opp).includes(action.at)) return state;
    s.board[action.at] = 0;
    s.onBoard[1 - actor] -= 1;
    s.pendingRemove = false;
    s.dryPlies = 0;
    if (s.phase === 'moving' && s.onBoard[1 - actor] < 3) {
      s.winner = actor;
      s.phase = 'over';
      return s;
    }
    switchTurn(s);
    return s;
  }

  if (s.pendingRemove) return state; // must remove a piece first

  if (action.type === 'place') {
    if (s.phase !== 'placing') return state;
    if (s.placed[actor] >= 9 || s.board[action.to] !== 0) return state;
    s.board[action.to] = me;
    s.placed[actor] += 1;
    s.onBoard[actor] += 1;
    s.dryPlies += 1;
    if (inMill(s.board, action.to, me)) {
      s.pendingRemove = true;
      return s;
    }
    switchTurn(s);
    return s;
  }

  if (action.type === 'move') {
    if (s.phase !== 'moving') return state;
    const { from, to } = action;
    if (from === to || s.board[from] !== me || s.board[to] !== 0) return state;
    const canFly = s.onBoard[actor] === 3;
    if (!canFly && !NMM_ADJ[from].includes(to)) return state;
    s.board[from] = 0;
    s.board[to] = me;
    s.dryPlies += 1;
    if (inMill(s.board, to, me)) {
      s.pendingRemove = true;
      return s;
    }
    switchTurn(s);
    return s;
  }
  return state;
}

function newState(code: string, hostId: string, players: DuelPlayer[], started: boolean, first: 0 | 1): NMMState {
  const s: NMMState = {
    game: 'nmm',
    code,
    hostId,
    players,
    started,
    board: new Array(24).fill(0),
    turn: first,
    phase: 'placing',
    placed: [0, 0],
    onBoard: [0, 0],
    pendingRemove: false,
    winner: null,
    draw: false,
    dryPlies: 0,
    firstPlayer: first,
  };
  freshBoard(s, first);
  return s;
}

export function nmmView(state: NMMState, viewerId: string | null, ctx: { code: string }, now = Date.now()): NMMView {
  return {
    ...viewBase(state, viewerId, 'nmm', now),
    code: ctx.code || state.code,
    board: state.board.slice(),
    phase: state.phase,
    placed: [state.placed[0], state.placed[1]],
    onBoard: [state.onBoard[0], state.onBoard[1]],
    pendingRemove: state.pendingRemove,
    dryPlies: state.dryPlies,
  };
}

export const nmmOnline: OnlineConfig<NMMState, NMMView, NMMAction> = {
  game: 'nmm',
  create: (code, host) => newState(code, host.clientId, [{ id: host.clientId, name: host.name }], false, 0),
  join: (state, client) => {
    const existing = state.players.find((p) => p.id === client.clientId);
    if (existing) return { state, admit: true };
    if (state.players.length >= 2 || state.started) return { state, admit: false, reason: 'This duel already has its two players.' };
    const s = clone(state);
    s.players.push({ id: client.clientId, name: client.name });
    s.started = true;
    freshBoard(s, Math.random() < 0.5 ? 0 : 1);
    return { state: s, admit: true };
  },
  leave: (state) => state,
  act: (state, clientId, action) => {
    const idx = state.players.findIndex((p) => p.id === clientId);
    if (idx < 0) return state;
    if (action.type === 'again') {
      if (clientId !== state.hostId || !state.started || state.phase !== 'over') return state;
      const s = clone(state);
      freshBoard(s, s.firstPlayer === 0 ? 1 : 0);
      return s;
    }
    return nmmActIdx(state, idx as 0 | 1, action);
  },
  tick: (state) => state,
  view: (state, viewerId, ctx) => nmmView(state, viewerId, ctx),
};

export const nmmLocal = {
  create(first: string, second: string, _now: number) {
    return newState('LOCAL', 'p0', [{ id: 'p0', name: first || 'Player 1' }, { id: 'p1', name: second || 'Player 2' }], true, Math.random() < 0.5 ? 0 : 1);
  },
  view(s: NMMState, now: number) {
    return nmmView(s, null, { code: 'LOCAL' }, now);
  },
  act(s: NMMState, a: NMMAction, _now: number) {
    if (a.type === 'again') {
      const c = clone(s);
      freshBoard(c, c.firstPlayer === 0 ? 1 : 0);
      return c;
    }
    return nmmActIdx(s, s.turn, a);
  },
  again(s: NMMState, _now: number) {
    const c = clone(s);
    freshBoard(c, c.firstPlayer === 0 ? 1 : 0);
    return c;
  },
};

const PCOLOR = ['#F3E7CE', '#EA5A36'];

export function NmmBoard({ view, send }: { view: NMMView; send: (a: NMMAction) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const local = view.you === null;
  const meIdx = local ? view.turn : (view.you as 0 | 1);
  const canAct = view.started && view.phase !== 'over' && (local || view.you === view.turn);
  const me = meIdx + 1;
  const removable = view.pendingRemove && canAct ? new Set(removableFor(view.board, me === 1 ? 2 : 1)) : new Set<number>();

  useEffect(() => {
    setSel(null);
  }, [view.turn, view.phase, view.pendingRemove]);

  const canFly = local ? view.onBoard[view.turn] === 3 : view.you !== null && view.onBoard[view.you] === 3;
  const dests = new Set<number>();
  if (sel !== null && view.phase === 'moving') {
    if (canFly) {
      for (let i = 0; i < 24; i++) if (view.board[i] === 0) dests.add(i);
    } else {
      for (const n of NMM_ADJ[sel]) if (view.board[n] === 0) dests.add(n);
    }
  }

  const tap = (i: number) => {
    if (!canAct) return;
    if (view.pendingRemove) {
      if (removable.has(i)) send({ type: 'remove', at: i });
      return;
    }
    if (view.phase === 'placing') {
      if (view.board[i] === 0) send({ type: 'place', to: i });
      return;
    }
    if (view.board[i] === me) {
      setSel(sel === i ? null : i);
    } else if (sel !== null && dests.has(i)) {
      send({ type: 'move', from: sel, to: i });
      setSel(null);
    }
  };

  return (
    <section className="paper duel-card">
      <svg viewBox="0 0 360 360" className="nmm-svg" role="group" aria-label="Nine Men's Morris board">
        {NMM_ADJ.map((list, a) =>
          list
            .filter((b) => b > a)
            .map((b) => (
              <line
                key={`${a}-${b}`}
                x1={NMM_POINTS[a][0]}
                y1={NMM_POINTS[a][1]}
                x2={NMM_POINTS[b][0]}
                y2={NMM_POINTS[b][1]}
                stroke="rgba(21,32,27,.55)"
                strokeWidth="4"
                strokeLinecap="round"
              />
            )),
        )}
        {NMM_POINTS.map(([x, y], i) => {
          const v = view.board[i];
          const isSel = sel === i;
          const isDest = dests.has(i);
          const isRem = removable.has(i);
          return (
            <g key={i} className="nmm-pt" onClick={() => tap(i)}>
              {isDest && <circle cx={x} cy={y} r="17" fill="rgba(226,176,74,.35)" stroke="#B3872B" strokeWidth="2.5" strokeDasharray="4 4" />}
              {isRem && <circle cx={x} cy={y} r="19" fill="none" stroke="#EA5A36" strokeWidth="3.5" strokeDasharray="5 4" className="nmm-pulse" />}
              {v === 0 ? (
                <circle cx={x} cy={y} r="7" fill="#15201B" pointerEvents="none" />
              ) : (
                <circle cx={x} cy={y} r="15" fill={PCOLOR[v - 1]} stroke={isSel ? '#B3872B' : 'rgba(21,32,27,.7)'} strokeWidth={isSel ? 4 : 2.2} pointerEvents="none" />
              )}
              <circle cx={x} cy={y} r="22" fill="rgba(0,0,0,0.001)" />
            </g>
          );
        })}
      </svg>
      <div className="duel-legend">
        <span className="duel-chip">
          <i style={{ background: PCOLOR[0] }} /> {view.players[0]?.name} · {view.onBoard[0]} on board
          {view.you === 0 ? ' (you)' : ''}
        </span>
        <span className="duel-chip">
          <i style={{ background: PCOLOR[1] }} /> {view.players[1]?.name} · {view.onBoard[1]} on board
          {view.you === 1 ? ' (you)' : ''}
        </span>
      </div>
    </section>
  );
}

export const nmmAdapter: DuelAdapter<NMMState, NMMView, NMMAction> = {
  key: 'nine-mens',
  online: nmmOnline,
  local: nmmLocal,
  Board: NmmBoard,
  headline: (v) => {
    if (v.winner !== null) return `${v.players[v.winner]?.name || 'Player'} wins`;
    if (v.draw) return 'A draw';
    if (v.pendingRemove) return `${v.players[v.turn]?.name}: remove a piece`;
    if (v.phase === 'placing') return `${v.players[v.turn]?.name} to place (${v.placed[v.turn]} of 9)`;
    return `${v.players[v.turn]?.name} to move`;
  },
  hint: (v) =>
    v.pendingRemove
      ? 'A mill is closed. Pick an opposing piece — one inside a mill is safe while any loose piece exists.'
      : v.phase === 'placing'
        ? 'Tap an empty point to place a piece.'
        : 'Tap your piece, then a ringed point. With three pieces left you may jump anywhere.',
};
