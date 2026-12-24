import { randomSeed } from '../lib/rng';
import { cleanChat, cleanName, uid } from '../lib/util';
import type { ClientInfo, JoinResult, OnlineConfig } from '../lib/net';
import { BOARD_CELLS, PIECE_COLORS, cellsAt, orientationsOf } from './polyomino';
import { buildPuzzles, type PuzzleDef } from './generator';

export const MAX_PUZZLE_PLAYERS = 10;
export const MIN_PLAYERS_ONLINE = 2;
export const PRIZE_SHOW = 50_000_000;
export const TURN_PRESETS = [6000, 9000, 12000, 15000];
export const COUNTDOWN_MS = 3000;
export const SOLVED_PAUSE_MS = 3600;
export const FAILED_PAUSE_MS = 2800;

export type PuzzleMode = 'solo' | 'local' | 'online';
export type PPhase = 'lobby' | 'countdown' | 'solving' | 'handoff' | 'solved' | 'failed' | 'ended';

export interface PuzzleSettings {
  turnMs: number;
  totalPuzzles: 5 | 10;
  puzzleMs: number;
}

export interface PPlayer {
  id: string;
  name: string;
  seat: number;
  connected: boolean;
  solved: number;
  isHost: boolean;
}

export interface Placement {
  piece: number;
  orient: number;
  anchor: number;
}

export interface SolvedInfo {
  puzzleNumber: number;
  index: number;
  bySeat: number;
  byName: string;
  timeLeftMs: number;
}

export interface SeatResult {
  id: string;
  name: string;
  seat: number;
  solved: number;
  pieces: number;
  connected: boolean;
}

export interface PuzzleResults {
  success: boolean;
  failedAt: number | null;
  totalTimeLeftMs: number;
  puzzleTimes: number[];
  seats: SeatResult[];
  prize: number;
}

export interface ChatMsg {
  id: string;
  from: string;
  name: string;
  text: string;
  at: number;
}

export interface PState {
  game: 'puzzle';
  code: string;
  hostId: string;
  mode: PuzzleMode;
  phase: PPhase;
  settings: PuzzleSettings;
  players: PPlayer[];
  puzzles: PuzzleDef[];
  puzzleIndex: number;
  placements: (Placement | null)[];
  activeSeat: number;
  countdownEndsAt: number;
  puzzleEndsAt: number;
  turnEndsAt: number;
  pausedRemainingMs: number | null;
  nextAt: number;
  solvedInfo: SolvedInfo | null;
  accruedTimeLeftMs: number;
  puzzleTimes: number[];
  results: PuzzleResults | null;
  chat: ChatMsg[];
}

export type PuzzleAction =
  | { type: 'start' }
  | { type: 'setTurnMs'; turnMs: number }
  | { type: 'setTotal'; total: 5 | 10 }
  | { type: 'place'; piece: number; orient: number; anchor: number }
  | { type: 'lift'; piece: number }
  | { type: 'resumeTurn' }
  | { type: 'chat'; text: string }
  | { type: 'again' }
  | { type: 'kick'; id: string }
  | { type: 'rename'; name: string }
  | { type: 'addLocal'; name: string }
  | { type: 'leave' };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function clone<S>(s: S): S {
  return structuredClone(s);
}

export function lockMsFor(turnMs: number): number {
  return Math.min(1500, Math.floor(turnMs * 0.25));
}

export function turnsOn(s: { mode: PuzzleMode; players: unknown[] }): boolean {
  return s.mode !== 'solo' && s.players.length > 1;
}

export function uniquePuzzleName(players: { id?: string; name: string }[], raw: string, selfId?: string): string {
  const base = cleanName(raw);
  const taken = new Set(players.filter((p) => p.id !== selfId).map((p) => p.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; i < 100; i++) {
    const cand = `${base} ${i}`;
    if (!taken.has(cand.toLowerCase())) return cand;
  }
  return `${base} ${Math.floor(Math.random() * 90 + 10)}`;
}

function makePPlayer(id: string, name: string, seat: number, isHost: boolean): PPlayer {
  return { id, name: cleanName(name), seat, connected: true, solved: 0, isHost };
}

function firstConnectedSeat(s: PState): number {
  const idx = s.players.findIndex((p) => p.connected);
  return idx >= 0 ? idx : 0;
}

function nextConnectedSeat(s: PState, from: number): number {
  const n = s.players.length;
  for (let i = 1; i <= n; i++) {
    const idx = (from + i) % n;
    if (s.players[idx]?.connected) return idx;
  }
  return from;
}

function reseat(s: PState): void {
  s.players.forEach((p, i) => {
    p.seat = i;
  });
}

/* ------------------------------------------------------------------ */
/* Creation / joining / leaving                                        */
/* ------------------------------------------------------------------ */

export function createPuzzleState(code: string, host: ClientInfo, mode: PuzzleMode, now: number): PState {
  return {
    game: 'puzzle',
    code,
    hostId: host.clientId,
    mode,
    phase: 'lobby',
    settings: { turnMs: 10000, totalPuzzles: 10, puzzleMs: 180000 },
    players: [makePPlayer(host.clientId, host.name, 0, true)],
    puzzles: [],
    puzzleIndex: 0,
    placements: [],
    activeSeat: 0,
    countdownEndsAt: 0,
    puzzleEndsAt: 0,
    turnEndsAt: 0,
    pausedRemainingMs: null,
    nextAt: 0,
    solvedInfo: null,
    accruedTimeLeftMs: 0,
    puzzleTimes: [],
    results: null,
    chat: [],
  };
}

export function joinPuzzle(state: PState, client: ClientInfo, _now: number): JoinResult<PState> {
  const existing = state.players.find((p) => p.id === client.clientId);
  if (existing) {
    const s = clone(state);
    const p = s.players.find((x) => x.id === client.clientId)!;
    p.connected = true;
    if (s.phase === 'lobby') p.name = uniquePuzzleName(s.players, client.name, client.clientId);
    return { state: s, admit: true };
  }
  if (state.phase === 'lobby') {
    if (state.players.length >= MAX_PUZZLE_PLAYERS) {
      return { state, admit: false, reason: `The table is full. ${MAX_PUZZLE_PLAYERS} players is the maximum.` };
    }
    const s = clone(state);
    s.players.push(makePPlayer(client.clientId, uniquePuzzleName(state.players, client.name), s.players.length, false));
    return { state: s, admit: true };
  }
  if (state.phase === 'ended') {
    return { state, admit: false, reason: 'This match has ended. Ask the host to deal a new one.' };
  }
  return { state, admit: false, reason: 'This match is already under way. Ask the host for a new room.' };
}

export function leavePuzzle(state: PState, clientId: string, _now: number): PState {
  const p = state.players.find((x) => x.id === clientId);
  if (!p) return state;
  const s = clone(state);
  if (s.phase === 'lobby') {
    s.players = s.players.filter((x) => x.id !== clientId);
    reseat(s);
  } else {
    const pl = s.players.find((x) => x.id === clientId)!;
    pl.connected = false;
  }
  return s;
}

/* ------------------------------------------------------------------ */
/* Starting                                                            */
/* ------------------------------------------------------------------ */

function beginPuzzle(s: PState, now: number): void {
  const s2 = s;
  s2.phase = 'countdown';
  s2.countdownEndsAt = now + COUNTDOWN_MS;
  s2.nextAt = 0;
  s2.puzzleIndex = 0;
  s2.placements = s2.puzzles[0].pieces.map(() => null);
  s2.activeSeat = firstConnectedSeat(s2);
  s2.puzzleEndsAt = 0;
  s2.turnEndsAt = 0;
  s2.pausedRemainingMs = null;
  s2.solvedInfo = null;
  s2.results = null;
  s2.accruedTimeLeftMs = 0;
  s2.puzzleTimes = [];
  s2.players.forEach((p) => (p.solved = 0));
}

function startMatch(state: PState, now: number): PState {
  const s = clone(state);
  s.puzzles = buildPuzzles(s.settings.totalPuzzles, randomSeed());
  beginPuzzle(s, now);
  return s;
}

/* ------------------------------------------------------------------ */
/* Board helpers                                                       */
/* ------------------------------------------------------------------ */

function pieceCellsAt(piece: { shape: string }, orient: number, anchor: number): number[] | null {
  const ors = orientationsOf(piece.shape);
  const o = ors[orient];
  if (!o) return null;
  return cellsAt(o, anchor);
}

export function placementCells(s: PState, p: Placement): number[] | null {
  const piece = s.puzzles[s.puzzleIndex]?.pieces[p.piece];
  if (!piece) return null;
  return pieceCellsAt(piece, p.orient, p.anchor);
}

export function filledCellSet(s: PState, exceptPiece = -1): Set<number> {
  const filled = new Set<number>();
  s.placements.forEach((pl, i) => {
    if (!pl || i === exceptPiece) return;
    const cells = placementCells(s, pl);
    if (cells) for (const c of cells) filled.add(c);
  });
  return filled;
}

function silhouetteCount(s: PState): number {
  const p = s.puzzles[s.puzzleIndex];
  if (!p) return 0;
  let n = 0;
  for (const c of p.cells) if (c) n++;
  return n;
}

export function canPlace(
  s: PState,
  pieceIdx: number,
  orient: number,
  anchor: number,
): { ok: boolean; cells?: number[] } {
  const puz = s.puzzles[s.puzzleIndex];
  if (!puz) return { ok: false };
  const piece = puz.pieces[pieceIdx];
  if (!piece) return { ok: false };
  const cells = pieceCellsAt(piece, orient, anchor);
  if (!cells) return { ok: false };
  const taken = filledCellSet(s, pieceIdx);
  for (const c of cells) {
    if (!puz.cells[c]) return { ok: false };
    if (taken.has(c)) return { ok: false };
  }
  return { ok: true, cells };
}

/* ------------------------------------------------------------------ */
/* Action dispatch                                                     */
/* ------------------------------------------------------------------ */

function failPuzzle(s: PState, now: number): void {
  s.phase = 'failed';
  s.nextAt = now + FAILED_PAUSE_MS;
  s.puzzleEndsAt = 0;
  s.turnEndsAt = 0;
  s.pausedRemainingMs = null;
  s.results = buildResults(s, false, s.puzzleIndex + 1);
}

function advanceAfterSolved(s: PState, now: number): void {
  if (s.puzzleIndex + 1 >= s.puzzles.length) {
    s.phase = 'ended';
    s.results = buildResults(s, true, null);
    s.puzzleEndsAt = 0;
    s.turnEndsAt = 0;
    s.nextAt = 0;
    return;
  }
  s.puzzleIndex += 1;
  s.placements = s.puzzles[s.puzzleIndex].pieces.map(() => null);
  s.solvedInfo = null;
  s.phase = 'countdown';
  s.countdownEndsAt = now + COUNTDOWN_MS;
  s.puzzleEndsAt = 0;
  s.turnEndsAt = 0;
  s.pausedRemainingMs = null;
}

function finishPlacement(s: PState, seat: number, now: number): void {
  const total = silhouetteCount(s);
  const filled = filledCellSet(s);
  if (filled.size < total) return;
  const timeLeftMs = Math.max(0, s.puzzleEndsAt - now);
  const player = s.players[seat];
  if (player) player.solved += 1;
  s.puzzleTimes.push(timeLeftMs);
  s.accruedTimeLeftMs += timeLeftMs;
  s.solvedInfo = {
    puzzleNumber: s.puzzleIndex + 1,
    index: s.puzzleIndex,
    bySeat: seat,
    byName: player ? player.name : '',
    timeLeftMs,
  };
  s.phase = 'solved';
  s.nextAt = now + SOLVED_PAUSE_MS;
  s.puzzleEndsAt = 0;
  s.turnEndsAt = 0;
  s.pausedRemainingMs = null;
}

function canTouch(s: PState, clientId: string, now: number): { ok: boolean; seat: number } {
  const seat = s.players.findIndex((p) => p.id === clientId);
  if (seat < 0) return { ok: false, seat: -1 };
  if (s.phase !== 'solving') return { ok: false, seat };
  if (!s.players[seat].connected) return { ok: false, seat };
  if (turnsOn(s)) {
    if (s.activeSeat !== seat) return { ok: false, seat };
    if (now >= s.turnEndsAt - lockMsFor(s.settings.turnMs)) return { ok: false, seat };
  }
  return { ok: true, seat };
}

export function actPuzzle(state: PState, clientId: string, raw: PuzzleAction, now: number): PState {
  const action = raw as PuzzleAction;
  const actor = state.players.find((p) => p.id === clientId);
  const isHost = clientId === state.hostId;

  switch (action.type) {
    case 'chat': {
      if (!actor) return state;
      const text = cleanChat(action.text);
      if (!text) return state;
      const s = clone(state);
      s.chat.push({ id: uid('m'), from: actor.id, name: actor.name, text, at: now });
      if (s.chat.length > 80) s.chat = s.chat.slice(-80);
      return s;
    }
    case 'rename': {
      if (!actor || state.phase !== 'lobby') return state;
      const name = cleanName(action.name);
      if (name === actor.name) return state;
      const s = clone(state);
      s.players.find((p) => p.id === clientId)!.name = name;
      return s;
    }
    case 'addLocal': {
      if (!isHost || state.phase !== 'lobby' || state.mode === 'solo') return state;
      if (state.players.length >= MAX_PUZZLE_PLAYERS) return state;
      const s = clone(state);
      s.players.push(makePPlayer('local-' + uid(), uniquePuzzleName(state.players, action.name), s.players.length, false));
      return s;
    }
    case 'kick': {
      if (!isHost || state.phase !== 'lobby') return state;
      if (action.id === state.hostId) return state;
      if (!state.players.some((p) => p.id === action.id)) return state;
      const s = clone(state);
      s.players = s.players.filter((p) => p.id !== action.id);
      reseat(s);
      return s;
    }
    case 'leave':
      return leavePuzzle(state, clientId, now);
    case 'setTurnMs': {
      if (!isHost || state.phase !== 'lobby') return state;
      const ms = Math.round(Number(action.turnMs));
      if (!Number.isFinite(ms) || ms < 5000 || ms > 20000) return state;
      if (ms === state.settings.turnMs) return state;
      const s = clone(state);
      s.settings.turnMs = ms;
      return s;
    }
    case 'setTotal': {
      if (!isHost || state.phase !== 'lobby') return state;
      const total = action.total === 5 ? 5 : 10;
      if (total === state.settings.totalPuzzles) return state;
      const s = clone(state);
      s.settings.totalPuzzles = total;
      s.settings.puzzleMs = 180000;
      return s;
    }
    case 'start': {
      if (!isHost || state.phase !== 'lobby') return state;
      const n = state.players.length;
      if (n < 1 || n > MAX_PUZZLE_PLAYERS) return state;
      if (state.mode === 'online' && n < MIN_PLAYERS_ONLINE) return state;
      return startMatch(state, now);
    }
    case 'place': {
      const t = canTouch(state, clientId, now);
      if (!t.ok) return state;
      const pieceIdx = Math.floor(Number(action.piece));
      const orient = Math.floor(Number(action.orient));
      const anchor = Math.floor(Number(action.anchor));
      if (!(pieceIdx >= 0 && pieceIdx < state.placements.length) || anchor < 0 || anchor >= BOARD_CELLS) return state;
      const check = canPlace(state, pieceIdx, orient, anchor);
      if (!check.ok) return state;
      const cur = state.placements[pieceIdx];
      if (cur && cur.orient === orient && cur.anchor === anchor) return state;
      const s = clone(state);
      s.placements[pieceIdx] = { piece: pieceIdx, orient, anchor };
      finishPlacement(s, t.seat, now);
      return s;
    }
    case 'lift': {
      const t = canTouch(state, clientId, now);
      if (!t.ok) return state;
      const pieceIdx = Math.floor(Number(action.piece));
      if (!(pieceIdx >= 0 && pieceIdx < state.placements.length)) return state;
      if (!state.placements[pieceIdx]) return state;
      const s = clone(state);
      s.placements[pieceIdx] = null;
      return s;
    }
    case 'resumeTurn': {
      if (state.phase !== 'handoff' || !isHost) return state;
      const s = clone(state);
      s.phase = 'solving';
      s.puzzleEndsAt = now + (s.pausedRemainingMs ?? s.settings.puzzleMs);
      s.pausedRemainingMs = null;
      s.turnEndsAt = now + s.settings.turnMs;
      return s;
    }
    case 'again': {
      if (!isHost || state.phase !== 'ended') return state;
      const s = clone(state);
      s.players = s.players.filter((p) => p.connected || p.isHost);
      reseat(s);
      s.players.forEach((p) => (p.solved = 0));
      s.phase = 'lobby';
      s.puzzles = [];
      s.puzzleIndex = 0;
      s.placements = [];
      s.activeSeat = 0;
      s.countdownEndsAt = 0;
      s.puzzleEndsAt = 0;
      s.turnEndsAt = 0;
      s.pausedRemainingMs = null;
      s.nextAt = 0;
      s.solvedInfo = null;
      s.accruedTimeLeftMs = 0;
      s.puzzleTimes = [];
      s.results = null;
      return s;
    }
    default:
      return state;
  }
}

/* ------------------------------------------------------------------ */
/* Tick                                                                */
/* ------------------------------------------------------------------ */

export function tickPuzzle(state: PState, now: number): PState {
  switch (state.phase) {
    case 'countdown': {
      if (now < state.countdownEndsAt) return state;
      const s = clone(state);
      s.phase = 'solving';
      s.puzzleEndsAt = s.countdownEndsAt + s.settings.puzzleMs;
      s.turnEndsAt = s.countdownEndsAt + s.settings.turnMs;
      s.activeSeat = firstConnectedSeat(s);
      return s;
    }
    case 'solving': {
      if (now >= state.puzzleEndsAt) {
        const s = clone(state);
        failPuzzle(s, now);
        return s;
      }
      if (turnsOn(state)) {
        const active = state.players[state.activeSeat];
        const expired = now >= state.turnEndsAt;
        const absent = !active || !active.connected;
        if (expired || absent) {
          const s = clone(state);
          const next = nextConnectedSeat(s, s.activeSeat);
          if (s.mode === 'local') {
            s.pausedRemainingMs = Math.max(0, s.puzzleEndsAt - now);
            s.puzzleEndsAt = 0;
            s.turnEndsAt = 0;
            s.activeSeat = next;
            s.phase = 'handoff';
          } else {
            s.activeSeat = next;
            s.turnEndsAt = now + s.settings.turnMs;
          }
          return s;
        }
      }
      return state;
    }
    case 'solved': {
      if (now < state.nextAt) return state;
      const s = clone(state);
      advanceAfterSolved(s, now);
      return s;
    }
    case 'failed': {
      if (now < state.nextAt) return state;
      const s = clone(state);
      s.phase = 'ended';
      s.nextAt = 0;
      return s;
    }
    default:
      return state;
  }
}

/* ------------------------------------------------------------------ */
/* Results & views                                                     */
/* ------------------------------------------------------------------ */

export function buildResults(s: PState, success: boolean, failedAt: number | null): PuzzleResults {
  return {
    success,
    failedAt,
    totalTimeLeftMs: s.accruedTimeLeftMs,
    puzzleTimes: s.puzzleTimes.slice(),
    seats: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      seat: p.seat,
      solved: p.solved,
      pieces: Math.max(0, p.solved - 1),
      connected: p.connected,
    })),
    prize: success && s.settings.totalPuzzles === 10 ? PRIZE_SHOW : 0,
  };
}

export interface PuzzleView {
  game: 'puzzle';
  code: string;
  now: number;
  phase: PPhase;
  mode: PuzzleMode;
  isHost: boolean;
  viewerId: string | null;
  settings: PuzzleSettings;
  turnsOn: boolean;
  lockMs: number;
  totalPuzzles: number;
  puzzleIndex: number;
  me: { id: string; name: string; seat: number; connected: boolean } | null;
  players: { id: string; name: string; seat: number; connected: boolean; solved: number; isMe: boolean }[];
  activeSeat: number;
  activePlayerId: string | null;
  activeName: string | null;
  puzzle: { cells: boolean[]; pieces: { shape: string; color: string }[]; cellCount: number } | null;
  placements: (Placement | null)[];
  filledCount: number;
  clock: {
    countdownEndsAt: number;
    puzzleEndsAt: number;
    turnEndsAt: number;
    pausedRemainingMs: number | null;
    nextAt: number;
  };
  solvedInfo: SolvedInfo | null;
  results: PuzzleResults | null;
  accruedTimeLeftMs: number;
  puzzleTimes: number[];
  chat: ChatMsg[];
  minPlayersOnline: number;
  maxPlayers: number;
}

export function makePuzzleView(state: PState, viewerId: string | null, ctx: { code: string; game: string }, now = Date.now()): PuzzleView {
  const isHost = !!viewerId && viewerId === state.hostId;
  const me = viewerId ? state.players.find((p) => p.id === viewerId) || null : null;
  const puz = state.puzzles[state.puzzleIndex];
  let cellCount = 0;
  if (puz) for (const c of puz.cells) if (c) cellCount++;
  const filled = state.phase === 'lobby' || !puz ? 0 : filledCellSet(state).size;
  const active = turnsOn(state) ? state.players[state.activeSeat] : state.players[0];
  return {
    game: 'puzzle',
    code: ctx.code || state.code,
    now,
    phase: state.phase,
    mode: state.mode,
    isHost,
    viewerId,
    settings: { ...state.settings },
    turnsOn: turnsOn(state),
    lockMs: lockMsFor(state.settings.turnMs),
    totalPuzzles: state.puzzles.length || state.settings.totalPuzzles,
    puzzleIndex: state.puzzleIndex,
    me: me ? { id: me.id, name: me.name, seat: me.seat, connected: me.connected } : null,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      seat: p.seat,
      connected: p.connected,
      solved: p.solved,
      isMe: p.id === viewerId,
    })),
    activeSeat: state.activeSeat,
    activePlayerId: active ? active.id : null,
    activeName: active ? active.name : null,
    puzzle: puz
      ? {
          cells: puz.cells.slice(),
          pieces: puz.pieces.map((p) => ({ shape: p.shape, color: p.color })),
          cellCount,
        }
      : null,
    placements: state.placements.map((p) => (p ? { ...p } : null)),
    filledCount: filled,
    clock: {
      countdownEndsAt: state.countdownEndsAt,
      puzzleEndsAt: state.puzzleEndsAt,
      turnEndsAt: state.turnEndsAt,
      pausedRemainingMs: state.pausedRemainingMs,
      nextAt: state.nextAt,
    },
    solvedInfo: state.solvedInfo ? { ...state.solvedInfo } : null,
    results: state.results,
    accruedTimeLeftMs: state.accruedTimeLeftMs,
    puzzleTimes: state.puzzleTimes.slice(),
    chat: state.chat.slice(-50),
    minPlayersOnline: MIN_PLAYERS_ONLINE,
    maxPlayers: MAX_PUZZLE_PLAYERS,
  };
}

/* ------------------------------------------------------------------ */
/* Online wiring                                                       */
/* ------------------------------------------------------------------ */

export const puzzleOnline: OnlineConfig<PState, PuzzleView, PuzzleAction> = {
  game: 'puzzle',
  create: (code, host, now) => createPuzzleState(code, host, 'online', now),
  join: (state, client, now) => joinPuzzle(state, client, now),
  leave: (state, clientId, now) => leavePuzzle(state, clientId, now),
  act: (state, clientId, action, now) => actPuzzle(state, clientId, action, now),
  tick: (state, now) => tickPuzzle(state, now),
  view: (state, viewerId, ctx) => makePuzzleView(state, viewerId, ctx),
};

/* ------------------------------------------------------------------ */
/* Local (one phone) helpers                                           */
/* ------------------------------------------------------------------ */

export function createLocalPuzzle(hostName: string, mode: 'solo' | 'local', now: number): PState {
  const s = createPuzzleState('LOCAL', { clientId: 'local-host', name: cleanName(hostName) }, mode, now);
  return s;
}

export const PIECE_COLOR_NAMES = PIECE_COLORS;
