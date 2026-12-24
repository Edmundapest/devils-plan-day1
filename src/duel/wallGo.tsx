import { useEffect, useState } from 'react';
import type { OnlineConfig } from '../lib/net';
import { cn } from '../lib/util';
import { viewBase, type DuelAdapter, type DuelPlayer, type DuelViewBase } from './common';

export const WG_N = 7;
export const WG_CELLS = 49;
export const WG_V = 42; // wallsV[r*6+c] between (r,c) and (r,c+1)
export const WG_H = 42; // wallsH[r*7+c] between (r,c) and (r+1,c)

export type WGSide = 'U' | 'D' | 'L' | 'R';
export type WGAction =
  | { type: 'place'; cell: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'wall'; side: WGSide }
  | { type: 'again' };

export interface WGState {
  game: 'wallgo';
  variant: 'classic' | 'two';
  code: string;
  hostId: string;
  players: DuelPlayer[];
  started: boolean;
  stage: 'placing' | 'moving' | 'over';
  cells: number[]; // 0 empty, 1 p0, 2 p1
  isRound: boolean[]; // Wall Go II: round pieces move differently from square ones
  wallsV: boolean[];
  wallsH: boolean[];
  queue: number[]; // placement order
  placeIdx: number;
  turn: 0 | 1;
  movedTo: number | null;
  winner: 0 | 1 | null;
  draw: boolean;
  result: { scores: [number, number]; areas: [number, number] } | null;
  firstPlayer: 0 | 1;
}

export interface WGView extends DuelViewBase {
  variant: 'classic' | 'two';
  stage: 'placing' | 'moving' | 'over';
  cells: number[];
  isRound: boolean[];
  wallsV: boolean[];
  wallsH: boolean[];
  placeIdx: number;
  movedTo: number | null;
  result: { scores: [number, number]; areas: [number, number] } | null;
}

export interface WGLike {
  cells: number[];
  wallsV: boolean[];
  wallsH: boolean[];
  isRound?: boolean[];
  variant?: 'classic' | 'two';
}

function clone(s: WGState): WGState {
  return structuredClone(s);
}

export function rc(cell: number): [number, number] {
  return [Math.floor(cell / WG_N), cell % WG_N];
}
function idx(r: number, c: number): number {
  return r * WG_N + c;
}

export function wallBetween(s: WGLike, a: number, b: number): boolean {
  const [r1, c1] = rc(a);
  const [r2, c2] = rc(b);
  if (r1 === r2 && Math.abs(c1 - c2) === 1) {
    return s.wallsV[r1 * (WG_N - 1) + Math.min(c1, c2)];
  }
  if (c1 === c2 && Math.abs(r1 - r2) === 1) {
    return s.wallsH[Math.min(r1, r2) * WG_N + c1];
  }
  return true;
}

export function openSides(s: WGLike, cell: number): WGSide[] {
  const [r, c] = rc(cell);
  const out: WGSide[] = [];
  if (r > 0 && !s.wallsH[(r - 1) * WG_N + c]) out.push('U');
  if (r < WG_N - 1 && !s.wallsH[r * WG_N + c]) out.push('D');
  if (c > 0 && !s.wallsV[r * (WG_N - 1) + c - 1]) out.push('L');
  if (c < WG_N - 1 && !s.wallsV[r * (WG_N - 1) + c]) out.push('R');
  return out;
}

export function validDests(s: WGLike, from: number): number[] {
  const found = new Set<number>();
  const dirs: [WGSide, number, number][] = [
    ['U', -1, 0],
    ['D', 1, 0],
    ['L', 0, -1],
    ['R', 0, 1],
  ];
  const stepTo = (cell: number, side: WGSide): number => {
    const [r, c] = rc(cell);
    const [, dr, dc] = dirs.find((d) => d[0] === side)!;
    const rr = r + dr;
    const cc = c + dc;
    if (rr < 0 || rr >= WG_N || cc < 0 || cc >= WG_N) return -1;
    return idx(rr, cc);
  };
  if (s.variant === 'two' && s.isRound) {
    const round = s.isRound[from];
    if (round) {
      // one step, then optionally one more to the left or right of that step (never straight on)
      for (const [d1] of dirs) {
        if (!openSides(s, from).includes(d1)) continue;
        const mid = stepTo(from, d1);
        if (mid < 0 || s.cells[mid] !== 0) continue;
        if (openSides(s, mid).length > 0) found.add(mid);
        const side = d1 === 'U' || d1 === 'D' ? (['L', 'R'] as WGSide[]) : (['U', 'D'] as WGSide[]);
        for (const d2 of side) {
          if (!openSides(s, mid).includes(d2)) continue;
          const end = stepTo(mid, d2);
          if (end < 0 || s.cells[end] !== 0) continue;
          if (openSides(s, end).length > 0) found.add(end);
        }
      }
      return [...found];
    }
    // square piece: 1 or 2 squares straight, never staying
    for (const [d1] of dirs) {
      let cur = from;
      for (let step = 1; step <= 2; step++) {
        if (!openSides(s, cur).includes(d1)) break;
        const nb = stepTo(cur, d1);
        if (nb < 0 || s.cells[nb] !== 0) break;
        if (openSides(s, nb).length > 0) found.add(nb);
        cur = nb;
      }
    }
    return [...found];
  }
  if (openSides(s, from).length > 0) found.add(from); // classic: staying is a 0-step move
  const seen = new Set<number>([from]);
  let frontier = [from];
  for (let step = 0; step < 2; step++) {
    const next: number[] = [];
    for (const cur of frontier) {
      const [r, c] = rc(cur);
      const nbrs: [number, WGSide][] = [
        [r > 0 ? idx(r - 1, c) : -1, 'U'],
        [r < WG_N - 1 ? idx(r + 1, c) : -1, 'D'],
        [c > 0 ? idx(r, c - 1) : -1, 'L'],
        [c < WG_N - 1 ? idx(r, c + 1) : -1, 'R'],
      ];
      for (const [nb, side] of nbrs) {
        if (nb < 0 || seen.has(nb)) continue;
        if (openSides(s, cur).indexOf(side) < 0) continue;
        if (s.cells[nb] !== 0) continue; // pieces block both landing and passing
        seen.add(nb);
        next.push(nb);
        if (openSides(s, nb).length > 0) found.add(nb);
      }
    }
    frontier = next;
  }
  return [...found];
}

export function hasAnyMove(s: WGState, player: 0 | 1): boolean {
  for (let i = 0; i < WG_CELLS; i++) {
    if (s.cells[i] === player + 1 && validDests(s, i).length > 0) return true;
  }
  return false;
}

export interface WGRegions {
  mixed: boolean;
  sizes: number[];
  owners: number[];
  scores: [number, number];
  areas: [number, number];
}

export function regionsOf(s: WGLike): WGRegions {
  const seen = new Array<boolean>(WG_CELLS).fill(false);
  const sizes: number[] = [];
  const owners: number[] = [];
  let mixed = false;
  const scores: [number, number] = [0, 0];
  const areas: [number, number] = [0, 0];
  for (let start = 0; start < WG_CELLS; start++) {
    if (seen[start]) continue;
    let size = 0;
    let mask = 0;
    const stack = [start];
    seen[start] = true;
    while (stack.length) {
      const cur = stack.pop()!;
      size++;
      if (s.cells[cur]) mask |= 1 << (s.cells[cur] - 1);
      const [r, c] = rc(cur);
      const nbrs: number[] = [];
      if (r > 0 && !s.wallsH[(r - 1) * WG_N + c]) nbrs.push(idx(r - 1, c));
      if (r < WG_N - 1 && !s.wallsH[r * WG_N + c]) nbrs.push(idx(r + 1, c));
      if (c > 0 && !s.wallsV[r * (WG_N - 1) + c - 1]) nbrs.push(idx(r, c - 1));
      if (c < WG_N - 1 && !s.wallsV[r * (WG_N - 1) + c]) nbrs.push(idx(r, c + 1));
      for (const nb of nbrs) {
        if (!seen[nb]) {
          seen[nb] = true;
          stack.push(nb);
        }
      }
    }
    sizes.push(size);
    owners.push(mask);
    if (mask === 3) mixed = true;
    if (mask & 1) {
      scores[0] += size;
      areas[0] = Math.max(areas[0], size);
    }
    if (mask & 2) {
      scores[1] += size;
      areas[1] = Math.max(areas[1], size);
    }
  }
  return { mixed, sizes, owners, scores, areas };
}

function finishIfClosed(s: WGState): boolean {
  const reg = regionsOf(s);
  if (reg.mixed) return false;
  s.stage = 'over';
  s.result = { scores: reg.scores, areas: reg.areas };
  if (reg.scores[0] === reg.scores[1]) {
    if (reg.areas[0] === reg.areas[1]) {
      s.draw = true;
      s.winner = null;
    } else {
      s.winner = reg.areas[0] > reg.areas[1] ? 0 : 1;
    }
  } else {
    s.winner = reg.scores[0] > reg.scores[1] ? 0 : 1;
  }
  return true;
}

function freshGame(s: WGState, first: 0 | 1): void {
  s.firstPlayer = first;
  s.cells = new Array(WG_CELLS).fill(0);
  s.isRound = new Array(WG_CELLS).fill(false);
  s.cells[idx(1, 1)] = 1;
  s.cells[idx(5, 5)] = 1;
  s.cells[idx(1, 5)] = 2;
  s.cells[idx(5, 1)] = 2;
  if (s.variant === 'two') {
    for (const c of [idx(1, 1), idx(5, 5), idx(1, 5), idx(5, 1)]) s.isRound[c] = true;
  }
  s.wallsV = new Array(WG_V).fill(false);
  s.wallsH = new Array(WG_H).fill(false);
  s.queue = first === 0 ? [0, 1, 1, 0] : [1, 0, 0, 1];
  s.placeIdx = 0;
  s.turn = s.queue[0] as 0 | 1;
  s.stage = 'placing';
  s.movedTo = null;
  s.winner = null;
  s.draw = false;
  s.result = null;
}

export function wgActIdx(state: WGState, actor: 0 | 1, action: WGAction): WGState {
  if (!state.started || state.stage === 'over') return state;
  const s = clone(state);

  if (action.type === 'again') return state;

  if (s.stage === 'placing') {
    if (action.type !== 'place') return state;
    if (actor !== s.turn || actor !== s.queue[s.placeIdx]) return state;
    if (action.cell < 0 || action.cell >= WG_CELLS || s.cells[action.cell] !== 0) return state;
    s.cells[action.cell] = actor + 1;
    s.isRound[action.cell] = false;
    s.placeIdx += 1;
    if (s.placeIdx >= s.queue.length) {
      s.stage = 'moving';
      s.turn = s.queue[0] as 0 | 1;
      s.movedTo = null;
    } else {
      s.turn = s.queue[s.placeIdx] as 0 | 1;
    }
    return s;
  }

  // moving
  if (actor !== s.turn) return state;

  if (action.type === 'move') {
    if (s.movedTo !== null) return state;
    const { from, to } = action;
    if (s.cells[from] !== actor + 1) return state;
    if (!validDests(s, from).includes(to)) return state;
    s.cells[from] = 0;
    s.cells[to] = actor + 1;
    s.isRound[to] = !!s.isRound[from];
    s.isRound[from] = false;
    s.movedTo = to;
    return s;
  }

  if (action.type === 'wall') {
    if (s.movedTo === null) return state;
    const [r, c] = rc(s.movedTo);
    const side = action.side;
    if (!openSides(s, s.movedTo).includes(side)) return state;
    if (side === 'U') s.wallsH[(r - 1) * WG_N + c] = true;
    else if (side === 'D') s.wallsH[r * WG_N + c] = true;
    else if (side === 'L') s.wallsV[r * (WG_N - 1) + c - 1] = true;
    else s.wallsV[r * (WG_N - 1) + c] = true;
    s.movedTo = null;
    if (finishIfClosed(s)) return s;
    const other: 0 | 1 = actor === 0 ? 1 : 0;
    if (hasAnyMove(s, other)) s.turn = other;
    else if (!hasAnyMove(s, actor)) {
      // nobody can move: score it as it stands
      finishIfClosed(s);
      if (s.stage !== 'over') {
        const reg = regionsOf(s);
        s.stage = 'over';
        s.result = { scores: reg.scores, areas: reg.areas };
        if (reg.scores[0] === reg.scores[1]) {
          if (reg.areas[0] === reg.areas[1]) s.draw = true;
          else s.winner = reg.areas[0] > reg.areas[1] ? 0 : 1;
        } else s.winner = reg.scores[0] > reg.scores[1] ? 0 : 1;
      }
    }
    return s;
  }

  return state;
}

function newState(code: string, hostId: string, players: DuelPlayer[], started: boolean, first: 0 | 1, variant: 'classic' | 'two' = 'classic'): WGState {
  const s: WGState = {
    game: 'wallgo',
    variant,
    code,
    hostId,
    players,
    started,
    stage: 'placing',
    cells: new Array(WG_CELLS).fill(0),
    isRound: new Array(WG_CELLS).fill(false),
    wallsV: new Array(WG_V).fill(false),
    wallsH: new Array(WG_H).fill(false),
    queue: [0, 1, 1, 0],
    placeIdx: 0,
    turn: 0,
    movedTo: null,
    winner: null,
    draw: false,
    result: null,
    firstPlayer: first,
  };
  freshGame(s, first);
  return s;
}

export function wgView(state: WGState, viewerId: string | null, ctx: { code: string }, now = Date.now()): WGView {
  return {
    ...viewBase(state, viewerId, 'wallgo', now),
    code: ctx.code || state.code,
    variant: state.variant,
    stage: state.stage,
    cells: state.cells.slice(),
    isRound: state.isRound.slice(),
    wallsV: state.wallsV.slice(),
    wallsH: state.wallsH.slice(),
    placeIdx: state.placeIdx,
    movedTo: state.movedTo,
    result: state.result ? { scores: [state.result.scores[0], state.result.scores[1]], areas: [state.result.areas[0], state.result.areas[1]] } : null,
  };
}

export const wgOnline: OnlineConfig<WGState, WGView, WGAction> = {
  game: 'wallgo',
  create: (code, host) => newState(code, host.clientId, [{ id: host.clientId, name: host.name }], false, 0),
  join: (state, client) => {
    const existing = state.players.find((p) => p.id === client.clientId);
    if (existing) return { state, admit: true };
    if (state.players.length >= 2 || state.started) return { state, admit: false, reason: 'This duel already has its two players.' };
    const s = clone(state);
    s.players.push({ id: client.clientId, name: client.name });
    s.started = true;
    freshGame(s, Math.random() < 0.5 ? 0 : 1);
    return { state: s, admit: true };
  },
  leave: (state) => state,
  act: (state, clientId, action) => {
    const i = state.players.findIndex((p) => p.id === clientId);
    if (i < 0) return state;
    if (action.type === 'again') {
      if (clientId !== state.hostId || !state.started || state.stage !== 'over') return state;
      const s = clone(state);
      freshGame(s, s.firstPlayer === 0 ? 1 : 0);
      return s;
    }
    return wgActIdx(state, i as 0 | 1, action);
  },
  tick: (state) => state,
  view: (state, viewerId, ctx) => wgView(state, viewerId, ctx),
};

export const wgLocal = {
  create(first: string, second: string, _now: number) {
    return newState('LOCAL', 'p0', [{ id: 'p0', name: first || 'Player 1' }, { id: 'p1', name: second || 'Player 2' }], true, Math.random() < 0.5 ? 0 : 1);
  },
  view(s: WGState, now: number) {
    return wgView(s, null, { code: 'LOCAL' }, now);
  },
  act(s: WGState, a: WGAction, _now: number) {
    if (a.type === 'again') {
      const c = clone(s);
      freshGame(c, c.firstPlayer === 0 ? 1 : 0);
      return c;
    }
    return wgActIdx(s, s.turn, a);
  },
  again(s: WGState, _now: number) {
    const c = clone(s);
    freshGame(c, c.firstPlayer === 0 ? 1 : 0);
    return c;
  },
};

export const wg2Online: OnlineConfig<WGState, WGView, WGAction> = {
  game: 'wallgo2',
  create: (code, host) => newState(code, host.clientId, [{ id: host.clientId, name: host.name }], false, 0, 'two'),
  join: (state, client) => {
    const existing = state.players.find((p) => p.id === client.clientId);
    if (existing) return { state, admit: true };
    if (state.players.length >= 2 || state.started) return { state, admit: false, reason: 'This duel already has its two players.' };
    const s = clone(state);
    s.players.push({ id: client.clientId, name: client.name });
    s.started = true;
    freshGame(s, Math.random() < 0.5 ? 0 : 1);
    return { state: s, admit: true };
  },
  leave: (state) => state,
  act: (state, clientId, action) => {
    const i = state.players.findIndex((p) => p.id === clientId);
    if (i < 0) return state;
    if (action.type === 'again') {
      if (clientId !== state.hostId || !state.started || state.stage !== 'over') return state;
      const s = clone(state);
      freshGame(s, s.firstPlayer === 0 ? 1 : 0);
      return s;
    }
    return wgActIdx(state, i as 0 | 1, action);
  },
  tick: (state) => state,
  view: (state, viewerId, ctx) => wgView(state, viewerId, ctx),
};

export const wg2Local = {
  create(first: string, second: string, _now: number) {
    return newState('LOCAL', 'p0', [{ id: 'p0', name: first || 'Player 1' }, { id: 'p1', name: second || 'Player 2' }], true, Math.random() < 0.5 ? 0 : 1, 'two');
  },
  view(s: WGState, now: number) {
    return wgView(s, null, { code: 'LOCAL' }, now);
  },
  act(s: WGState, a: WGAction, _now: number) {
    if (a.type === 'again') {
      const c = clone(s);
      freshGame(c, c.firstPlayer === 0 ? 1 : 0);
      return c;
    }
    return wgActIdx(s, s.turn, a);
  },
  again(s: WGState, _now: number) {
    const c = clone(s);
    freshGame(c, c.firstPlayer === 0 ? 1 : 0);
    return c;
  },
};

const WG_COLOR = ['#F3E7CE', '#EA5A36'];
const SIDE_LABEL: Record<WGSide, string> = { U: 'Up', D: 'Down', L: 'Left', R: 'Right' };

const DIRS: [WGSide, number, number][] = [
  ['U', -1, 0],
  ['D', 1, 0],
  ['L', 0, -1],
  ['R', 0, 1],
];

export function WallGoBoard({ view, send }: { view: WGView; send: (a: WGAction) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const local = view.you === null;
  const meIdx = local ? view.turn : (view.you as 0 | 1);
  const canAct = view.stage !== 'over' && (local || view.you === view.turn);
  const me = meIdx + 1;

  useEffect(() => {
    setSel(null);
  }, [view.turn, view.stage, view.movedTo, view.placeIdx]);

  const dests = new Set<number>();
  if (sel !== null && view.stage === 'moving' && view.movedTo === null) {
    for (const d of validDests(view, sel)) dests.add(d);
  }

  const tapCell = (i: number) => {
    if (!canAct) return;
    if (view.stage === 'placing') {
      if (view.cells[i] === 0) send({ type: 'place', cell: i });
      return;
    }
    if (view.movedTo !== null) return; // building a wall now
    if (view.cells[i] === me) {
      setSel(sel === i ? null : i);
    } else if (sel !== null && dests.has(i)) {
      send({ type: 'move', from: sel, to: i });
      setSel(null);
    }
  };

  const wallLines: React.ReactNode[] = [];
  for (let r = 0; r < WG_N; r++) {
    for (let c = 0; c < WG_N - 1; c++) {
      if (view.wallsV[r * (WG_N - 1) + c]) {
        const x = (c + 1) * 100;
        wallLines.push(
          <g key={`v${r}-${c}`}>
            <line x1={x} y1={r * 100 + 6} x2={x} y2={(r + 1) * 100 - 6} stroke="rgba(21,32,27,.85)" strokeWidth="30" strokeLinecap="round" />
            <line x1={x} y1={r * 100 + 6} x2={x} y2={(r + 1) * 100 - 6} stroke="#E2B04A" strokeWidth="17" strokeLinecap="round" />
          </g>,
        );
      }
    }
  }
  for (let r = 0; r < WG_N - 1; r++) {
    for (let c = 0; c < WG_N; c++) {
      if (view.wallsH[r * WG_N + c]) {
        const y = (r + 1) * 100;
        wallLines.push(
          <g key={`h${r}-${c}`}>
            <line x1={c * 100 + 6} y1={y} x2={(c + 1) * 100 - 6} y2={y} stroke="rgba(21,32,27,.85)" strokeWidth="30" strokeLinecap="round" />
            <line x1={c * 100 + 6} y1={y} x2={(c + 1) * 100 - 6} y2={y} stroke="#E2B04A" strokeWidth="17" strokeLinecap="round" />
          </g>,
        );
      }
    }
  }

  return (
    <div className="wg-wrap">
      <section className="paper duel-card wg-card">
        <div className={cn('wg-board', view.variant === 'two' && 'two')}>
          {view.cells.map((v, i) => {
            const isSel = sel === i;
            const isDest = dests.has(i);
            const isMoved = view.movedTo === i;
            const [r, c] = rc(i);
            const canPlaceHere = view.stage === 'placing' && canAct && v === 0;
            return (
              <button
                key={i}
                type="button"
                className={cn(
                  'wg-cell',
                  v !== 0 && 'taken',
                  v === 1 && 'p0',
                  v === 2 && 'p1',
                  isSel && 'sel',
                  isDest && 'dest',
                  isMoved && 'movedto',
                  canPlaceHere && 'canplace',
                )}
                onClick={() => tapCell(i)}
                aria-label={`Square row ${r + 1}, column ${c + 1}${v ? (v === 1 ? ', bone piece' : ', coral piece') : ', empty'}`}
              >
                {v !== 0 && <span className={cn('wg-piece', view.variant === 'two' && view.isRound[i] && 'round')} style={{ background: WG_COLOR[v - 1] }} />}
              </button>
            );
          })}
          <svg viewBox="0 0 700 700" preserveAspectRatio="none" className="wg-walls" aria-hidden="true" pointerEvents="none">
            {wallLines}
          </svg>
        </div>

        <div className="duel-legend">
          <span className="duel-chip">
            <i style={{ background: WG_COLOR[0] }} /> {view.players[0]?.name}
            {view.result ? ` · ${view.result.scores[0]} squares` : ''}
            {view.you === 0 ? ' (you)' : ''}
          </span>
          <span className="duel-chip">
            <i style={{ background: WG_COLOR[1] }} /> {view.players[1]?.name}
            {view.result ? ` · ${view.result.scores[1]} squares` : ''}
            {view.you === 1 ? ' (you)' : ''}
          </span>
        </div>
      </section>

      {view.stage === 'moving' && view.movedTo !== null && canAct && (
        <div className="paper wg-wallbar">
          <div className="card-title wg-walltitle">Build a wall on an open side ({rc(view.movedTo)[0] + 1}, {rc(view.movedTo)[1] + 1})</div>
          <div className="wg-wallsides">
            {DIRS.map(([side, dr, dc]) => {
              const r = rc(view.movedTo!)[0] + dr;
              const c = rc(view.movedTo!)[1] + dc;
              const inside = r >= 0 && r < WG_N && c >= 0 && c < WG_N;
              const open = openSides(view, view.movedTo!).includes(side);
              return (
                <button key={side} type="button" className="btn btn-brass btn-sm" disabled={!open} onClick={() => send({ type: 'wall', side })}>
                  {SIDE_LABEL[side]}
                  {!inside ? ' (edge)' : !open ? ' (walled)' : ''}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export const wgAdapter: DuelAdapter<WGState, WGView, WGAction> = {
  key: 'wall-go',
  online: wgOnline,
  local: wgLocal,
  Board: WallGoBoard,
  headline: (v) => {
    if (v.stage === 'over') {
      if (v.winner !== null) return `${v.players[v.winner]?.name || 'Player'} takes the land`;
      return 'The land is shared';
    }
    if (v.stage === 'placing') return `${v.players[v.turn]?.name}: place a free piece`;
    if (v.movedTo !== null) return `${v.players[v.turn]?.name}: build a wall`;
    return `${v.players[v.turn]?.name}: move a piece`;
  },
  hint: (v) =>
    v.stage === 'placing'
      ? 'Tap an empty square to place your free piece. Order: first, second, second, first.'
      : v.movedTo !== null
        ? 'Pick one open side of the square your piece stopped on. Outer edges cannot be walled.'
        : v.variant === 'two'
          ? 'Wall Go II: you must move. Square pieces go 1–2 straight; round pieces step 1, then may turn 1 left or right. Then build a wall.'
          : 'Tap one of your pieces, then a ringed square within two steps. Tap the piece itself to stay put, then build a wall.',
};

export const wg2Adapter: DuelAdapter<WGState, WGView, WGAction> = {
  ...wgAdapter,
  key: 'wall-go-2',
  online: wg2Online,
  local: wg2Local,
};
