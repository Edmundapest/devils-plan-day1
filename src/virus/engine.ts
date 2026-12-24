import { mulberry32, randomSeed, shuffle, type Rnd } from '../lib/rng';
import { cleanChat, cleanName, uid } from '../lib/util';
import type { ClientInfo, JoinResult, OnlineConfig } from '../lib/net';

export type Role = 'terrorist' | 'fanatic' | 'investigator' | 'journalist' | 'researcher' | 'citizen';
export type PendingKind = 'none' | 'virus' | 'shoot' | 'cure' | 'research' | 'investigate';
export type Cause = 'virus' | 'shot';

export const MIN_PLAYERS = 8;
export const MAX_PLAYERS = 12;
export const MIN_ROUND_MINUTES = 3;
export const MAX_ROUND_MINUTES = 30;
export const ROUND_PRESETS = [5, 10, 15, 30];

export interface Pending {
  kind: PendingKind;
  targetId: string | null;
}

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  ready: boolean;
  joinedAt: number;
  number: number; // secret ring number 1..N, 0 before the deal
  role: Role | null;
  alive: boolean;
  immune: boolean;
  infectedSince: number | null; // infected at the END of this round
  everInfected: boolean;
  tested: boolean;
  tests: { round: number; result: boolean }[];
  notebook: { round: number; targetId: string; role: Role }[];
  pending: Pending;
  virusLeft: boolean;
  bulletLeft: boolean;
  antidoteLeft: boolean;
}

export interface DeathRecord {
  id: string;
  name: string;
  role: Role;
  cause: Cause;
  deathRound: number;
  by?: string; // unused for now
}

export interface Report {
  round: number; // the round this report opens (R+1 after round R)
  final?: boolean;
  deaths: { id: string; name: string; role: Role; cause: Cause; deathRound: number }[];
  infectedCount: number;
  cureProgress: number;
  cureJustAdvanced: boolean;
  launched: boolean;
}

export interface ChatMsg {
  id: string;
  from: string;
  name: string;
  text: string;
  at: number;
}

export interface ResultRow {
  id: string;
  name: string;
  number: number;
  role: Role;
  immune: boolean;
  alive: boolean;
  fate: string;
  pieces: number;
  note?: string;
}

export interface Ending {
  winner: 'citizens' | 'terrorists' | 'aborted';
  reason: string;
  cureComplete: boolean;
  rows: ResultRow[];
}

export interface Infection {
  launched: boolean;
  originId: string | null;
  launchedAtRound: number | null;
  cw: string | null;
  ccw: string | null;
  cureProgress: number;
}

export interface VState {
  game: 'virus';
  code: string;
  hostId: string;
  phase: 'lobby' | 'reveal' | 'round' | 'ended';
  settings: { roundMinutes: number };
  players: Player[];
  round: number;
  roundStartedAt: number;
  roundEndsAt: number;
  infection: Infection;
  reports: Report[];
  deaths: DeathRecord[];
  chat: ChatMsg[];
  ended: Ending | null;
}

export type VirusAction =
  | { type: 'setMinutes'; minutes: number }
  | { type: 'start' }
  | { type: 'ready' }
  | { type: 'begin' }
  | { type: 'pending'; kind: PendingKind; targetId?: string | null }
  | { type: 'test' }
  | { type: 'endRound' }
  | { type: 'chat'; text: string }
  | { type: 'again' }
  | { type: 'abort' }
  | { type: 'kick'; id: string }
  | { type: 'rename'; name: string }
  | { type: 'addLocal'; name: string }
  | { type: 'leave' };

/* ------------------------------------------------------------------ */
/* Roster & pay tables                                                 */
/* ------------------------------------------------------------------ */

export function rosterFor(n: number): Role[] {
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) throw new Error(`A table needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`);
  const citizens = n >= 12 ? 5 : n >= 11 ? 4 : n >= 10 ? 3 : 2;
  const researchers = n >= 9 ? 2 : 1;
  const roles: Role[] = ['terrorist', 'terrorist', 'fanatic', 'investigator', 'journalist'];
  for (let i = 0; i < researchers; i++) roles.push('researcher');
  for (let i = 0; i < citizens; i++) roles.push('citizen');
  return roles;
}

export function fanaticPay(deathRound: number): number {
  if (deathRound <= 1) return 3;
  if (deathRound <= 3) return 2;
  if (deathRound === 4) return 1;
  return 0;
}

export function researcherPay(deathOrRound: number): number {
  // investigator: both terrorists dead by round 2 -> 4, round 3 -> 3, round 4 -> 2, round 5 -> 1, later -> 0
  if (deathOrRound <= 2) return 4;
  if (deathOrRound === 3) return 3;
  if (deathOrRound === 4) return 2;
  if (deathOrRound === 5) return 1;
  return 0;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function freshInfection(): Infection {
  return { launched: false, originId: null, launchedAtRound: null, cw: null, ccw: null, cureProgress: 0 };
}

function clone<S>(s: S): S {
  return structuredClone(s);
}

export function uniqueName(players: { id?: string; name: string }[], raw: string, selfId?: string): string {
  const base = cleanName(raw);
  const taken = new Set(players.filter((p) => p.id !== selfId).map((p) => p.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; i < 100; i++) {
    const cand = `${base} ${i}`;
    if (!taken.has(cand.toLowerCase())) return cand;
  }
  return `${base} ${Math.floor(Math.random() * 90 + 10)}`;
}

function makePlayer(id: string, name: string, isHost: boolean, now: number): Player {
  return {
    id,
    name: cleanName(name),
    isHost,
    connected: true,
    ready: false,
    joinedAt: now,
    number: 0,
    role: null,
    alive: true,
    immune: false,
    infectedSince: null,
    everInfected: false,
    tested: false,
    tests: [],
    notebook: [],
    pending: { kind: 'none', targetId: null },
    virusLeft: false,
    bulletLeft: false,
    antidoteLeft: false,
  };
}

export function playerById(s: VState, id: string | null | undefined): Player | undefined {
  if (!id) return undefined;
  return s.players.find((p) => p.id === id);
}

/* ------------------------------------------------------------------ */
/* Creation, joining, leaving                                          */
/* ------------------------------------------------------------------ */

export function createVirusState(code: string, host: ClientInfo, now: number): VState {
  return {
    game: 'virus',
    code,
    hostId: host.clientId,
    phase: 'lobby',
    settings: { roundMinutes: 10 },
    players: [makePlayer(host.clientId, host.name, true, now)],
    round: 0,
    roundStartedAt: 0,
    roundEndsAt: 0,
    infection: freshInfection(),
    reports: [],
    deaths: [],
    chat: [],
    ended: null,
  };
}

export function joinVirus(state: VState, client: ClientInfo, now: number): JoinResult<VState> {
  const existing = state.players.find((p) => p.id === client.clientId);
  if (existing) {
    const s = clone(state);
    const p = playerById(s, client.clientId)!;
    p.connected = true;
    if (s.phase === 'lobby') p.name = uniqueName(s.players, client.name, client.clientId);
    return { state: s, admit: true };
  }
  if (state.phase === 'lobby') {
    if (state.players.length >= MAX_PLAYERS) {
      return { state, admit: false, reason: `The table is full. ${MAX_PLAYERS} seats is the maximum.` };
    }
    const s = clone(state);
    s.players.push(makePlayer(client.clientId, uniqueName(state.players, client.name), false, now));
    return { state: s, admit: true };
  }
  if (state.phase === 'ended') {
    return { state, admit: false, reason: 'This match has ended. Ask the host to deal a new one.' };
  }
  return { state, admit: false, reason: 'This match is already under way. Ask the host for a new room.' };
}

export function leaveVirus(state: VState, clientId: string, _now: number): VState {
  const p = playerById(state, clientId);
  if (!p) return state;
  const s = clone(state);
  if (s.phase === 'lobby') {
    s.players = s.players.filter((x) => x.id !== clientId);
  } else {
    const pl = playerById(s, clientId)!;
    pl.connected = false;
    pl.ready = false;
  }
  return s;
}

/* ------------------------------------------------------------------ */
/* Dealing                                                             */
/* ------------------------------------------------------------------ */

export function assignTable(s: VState, seed: number): void {
  const n = s.players.length;
  const roles = shuffle(rosterFor(n), mulberry32(seed));
  const numbers = shuffle(
    Array.from({ length: n }, (_, i) => i + 1),
    mulberry32(seed ^ 0x9e3779b9),
  );
  const rnd = mulberry32(seed ^ 0x51ed270b);
  s.players.forEach((p, i) => {
    p.role = roles[i];
    p.number = numbers[i];
    p.alive = true;
    p.immune = false;
    p.infectedSince = null;
    p.everInfected = false;
    p.tested = false;
    p.tests = [];
    p.notebook = [];
    p.pending = { kind: 'none', targetId: null };
    p.ready = false;
    p.virusLeft = p.role === 'terrorist';
    p.bulletLeft = p.role === 'terrorist';
    p.antidoteLeft = p.role === 'terrorist';
  });
  const citizens = s.players.filter((p) => p.role === 'citizen');
  const carrier = citizens[Math.floor(rnd() * citizens.length)];
  carrier.immune = true;
  s.infection = freshInfection();
  s.round = 0;
  s.roundStartedAt = 0;
  s.roundEndsAt = 0;
  s.reports = [];
  s.deaths = [];
  s.ended = null;
  s.phase = 'reveal';
}

function startRoundOne(s: VState, now: number): void {
  s.phase = 'round';
  s.round = 1;
  s.roundStartedAt = now;
  s.roundEndsAt = now + s.settings.roundMinutes * 60000;
  s.players.forEach((p) => {
    p.pending = { kind: 'none', targetId: null };
    p.ready = false;
  });
  s.reports = [
    {
      round: 1,
      deaths: [],
      infectedCount: 0,
      cureProgress: 0,
      cureJustAdvanced: false,
      launched: false,
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Ability validation                                                  */
/* ------------------------------------------------------------------ */

export function canUseKind(s: VState, p: Player, kind: PendingKind): boolean {
  if (!p.alive || !p.role) return false;
  switch (kind) {
    case 'none':
      return true;
    case 'virus':
      return p.role === 'terrorist' && p.virusLeft && !s.infection.launched;
    case 'shoot':
      return p.role === 'investigator' || (p.role === 'terrorist' && p.bulletLeft);
    case 'cure':
      return p.role === 'terrorist' && p.antidoteLeft;
    case 'research':
      return p.role === 'researcher';
    case 'investigate':
      return p.role === 'journalist';
    default:
      return false;
  }
}

export function validTarget(s: VState, actor: Player, kind: PendingKind, targetId: string | null): boolean {
  if (kind === 'none') return true;
  const t = playerById(s, targetId);
  if (!t || !t.alive) return false;
  if (kind === 'shoot' || kind === 'investigate') return t.id !== actor.id;
  if (kind === 'research') return t.id !== actor.id && t.role !== 'researcher';
  return true; // virus, cure: any living player, including yourself
}

/* ------------------------------------------------------------------ */
/* Action dispatch                                                     */
/* ------------------------------------------------------------------ */

export function actVirus(state: VState, clientId: string, raw: VirusAction, now: number): VState {
  const action = raw as VirusAction;
  const actor = playerById(state, clientId);
  const isHost = clientId === state.hostId;

  switch (action.type) {
    case 'chat': {
      if (!actor) return state;
      const text = cleanChat(action.text);
      if (!text) return state;
      if (state.phase !== 'lobby' && !actor.alive) return state;
      const s = clone(state);
      s.chat.push({ id: uid('m'), from: actor.id, name: actor.name, text, at: now });
      if (s.chat.length > 100) s.chat = s.chat.slice(-100);
      return s;
    }
    case 'setMinutes': {
      if (!isHost || state.phase !== 'lobby') return state;
      const m = Math.max(MIN_ROUND_MINUTES, Math.min(MAX_ROUND_MINUTES, Math.round(Number(action.minutes) || 10)));
      if (m === state.settings.roundMinutes) return state;
      const s = clone(state);
      s.settings.roundMinutes = m;
      return s;
    }
    case 'rename': {
      if (!actor || state.phase !== 'lobby') return state;
      const name = cleanName(action.name);
      if (name === actor.name) return state;
      const s = clone(state);
      playerById(s, clientId)!.name = name;
      return s;
    }
    case 'addLocal': {
      // used by the one-phone mode only (the host adds seats on the shared device)
      if (!isHost || state.phase !== 'lobby') return state;
      if (state.players.length >= MAX_PLAYERS) return state;
      const s = clone(state);
      s.players.push(makePlayer('local-' + uid(), uniqueName(state.players, action.name), false, now));
      return s;
    }
    case 'kick': {
      if (!isHost || state.phase !== 'lobby') return state;
      if (action.id === s_hostId(state)) return state;
      if (!playerById(state, action.id)) return state;
      const s = clone(state);
      s.players = s.players.filter((p) => p.id !== action.id);
      return s;
    }
    case 'leave': {
      return leaveVirus(state, clientId, now);
    }
    case 'start': {
      if (!isHost || state.phase !== 'lobby') return state;
      if (state.players.length < MIN_PLAYERS || state.players.length > MAX_PLAYERS) return state;
      const s = clone(state);
      assignTable(s, randomSeed());
      return s;
    }
    case 'ready': {
      if (state.phase !== 'reveal' || !actor) return state;
      const s = clone(state);
      const p = playerById(s, clientId)!;
      p.ready = true;
      if (s.players.every((x) => x.connected ? x.ready : true)) {
        // everyone seated at a live device is ready
        if (s.players.some((x) => x.connected)) startRoundOne(s, now);
      }
      return s;
    }
    case 'begin': {
      if (!isHost || state.phase !== 'reveal') return state;
      const s = clone(state);
      startRoundOne(s, now);
      return s;
    }
    case 'pending': {
      if (state.phase !== 'round' || !actor) return state;
      const s = clone(state);
      const p = playerById(s, clientId)!;
      if (!p.alive) return state;
      const kind = action.kind;
      if (!canUseKind(s, p, kind)) return state;
      const targetId = kind === 'none' ? null : (action.targetId ?? null);
      if (!validTarget(s, p, kind, targetId)) return state;
      if (p.pending.kind === kind && p.pending.targetId === targetId) return state;
      p.pending = { kind, targetId };
      return s;
    }
    case 'test': {
      if (state.phase !== 'round' || !actor) return state;
      const p = playerById(state, clientId)!;
      if (!p.alive || p.tested) return state;
      const s = clone(state);
      const sp = playerById(s, clientId)!;
      sp.tested = true;
      sp.tests.push({ round: s.round, result: sp.infectedSince !== null });
      return s;
    }
    case 'endRound': {
      if (!isHost || state.phase !== 'round') return state;
      return resolveRound(state, now, true);
    }
    case 'abort': {
      if (!isHost || (state.phase !== 'round' && state.phase !== 'reveal')) return state;
      const s = clone(state);
      s.ended = buildEnding(s, 'aborted', 'The host ended the match before it finished.');
      s.phase = 'ended';
      s.roundEndsAt = 0;
      return s;
    }
    case 'again': {
      if (!isHost || state.phase !== 'ended') return state;
      const s = clone(state);
      s.players = s.players.filter((p) => p.connected || p.isHost);
      s.players.forEach((p) => {
        p.ready = false;
        p.number = 0;
        p.role = null;
        p.alive = true;
        p.immune = false;
        p.infectedSince = null;
        p.everInfected = false;
        p.tested = false;
        p.tests = [];
        p.notebook = [];
        p.pending = { kind: 'none', targetId: null };
        p.virusLeft = false;
        p.bulletLeft = false;
        p.antidoteLeft = false;
      });
      s.phase = 'lobby';
      s.round = 0;
      s.roundStartedAt = 0;
      s.roundEndsAt = 0;
      s.infection = freshInfection();
      s.reports = [];
      s.deaths = [];
      s.ended = null;
      return s;
    }
    default:
      return state;
  }
}

function s_hostId(state: VState): string {
  return state.hostId;
}

/* ------------------------------------------------------------------ */
/* Tick                                                                */
/* ------------------------------------------------------------------ */

export function tickVirus(state: VState, now: number): VState {
  if (state.phase === 'round' && now >= state.roundEndsAt) {
    return resolveRound(state, now, false);
  }
  return state;
}

/* ------------------------------------------------------------------ */
/* End of round resolution                                             */
/* ------------------------------------------------------------------ */

export function resolveRound(state: VState, now: number, _forced: boolean): VState {
  if (state.phase !== 'round') return state;
  const s = clone(state);
  const R = s.round;
  const players = s.players;
  const P = (id: string | null | undefined) => playerById(s, id);
  const deathsNow: DeathRecord[] = [];

  const kill = (victim: Player, cause: Cause, deathRound: number) => {
    if (!victim.alive) return;
    victim.alive = false;
    victim.infectedSince = null;
    victim.pending = { kind: 'none', targetId: null };
    deathsNow.push({ id: victim.id, name: victim.name, role: victim.role!, cause, deathRound });
  };

  // Actions declared during the round still resolve if the actor is shot this round.
  const acts = players
    .filter((p) => p.alive && p.pending.kind !== 'none')
    .map((p) => ({ actorId: p.id, kind: p.pending.kind, targetId: p.pending.targetId }));

  // 1. Researchers' trial
  const researchers = players.filter((p) => p.role === 'researcher' && p.alive);
  let researchSuccess = false;
  if (researchers.length > 0) {
    const picks = researchers.map((r) => acts.find((a) => a.actorId === r.id && a.kind === 'research')?.targetId ?? null);
    if (picks[0] && picks.every((t) => t === picks[0])) {
      const t = P(picks[0]);
      if (t && t.alive && t.immune) {
        s.infection.cureProgress = Math.min(2, s.infection.cureProgress + 1);
        researchSuccess = true;
      }
    }
  }

  // 2. Outbreak launch (both living terrorists must name the same player)
  let launchedNow = false;
  const terrorists = players.filter((p) => p.role === 'terrorist' && p.alive);
  if (!s.infection.launched && terrorists.length > 0) {
    const picks = terrorists.map((t) => acts.find((a) => a.actorId === t.id && a.kind === 'virus')?.targetId ?? null);
    if (picks[0] && picks.every((t) => t === picks[0])) {
      const target = P(picks[0]);
      if (target && target.alive) {
        s.infection.launched = true;
        s.infection.originId = target.id;
        s.infection.launchedAtRound = R;
        s.infection.cw = target.id;
        s.infection.ccw = target.id;
        for (const t of terrorists) t.virusLeft = false;
        if (target.infectedSince === null) {
          target.infectedSince = R;
          target.everInfected = true;
        }
        launchedNow = true;
      }
    }
  }

  // 3. Antidotes (resolve before spread; curing a frontier stops the wave on that side)
  for (const a of acts) {
    if (a.kind !== 'cure') continue;
    const giver = P(a.actorId);
    if (!giver || giver.role !== 'terrorist' || !giver.antidoteLeft) continue;
    giver.antidoteLeft = false;
    const t = P(a.targetId);
    if (t && t.alive && t.infectedSince !== null) t.infectedSince = null;
  }

  // 4. Bullets (simultaneous)
  for (const a of acts) {
    if (a.kind !== 'shoot') continue;
    const shooter = P(a.actorId);
    if (!shooter) continue;
    if (shooter.role === 'terrorist') {
      if (!shooter.bulletLeft) continue;
      shooter.bulletLeft = false;
    } else if (shooter.role !== 'investigator') {
      continue;
    }
    const t = P(a.targetId);
    if (t && t.alive && t.id !== shooter.id) kill(t, 'shot', R);
  }

  // 5. The virus spreads one living seat in each direction from its frontier.
  if (s.infection.launched && s.infection.launchedAtRound !== null && R > s.infection.launchedAtRound) {
    const n = players.length;
    const advance = (frontierId: string | null, dir: 1 | -1): string | null => {
      const f = P(frontierId);
      // dead or cured before spreading: the wave stalls on this side
      if (!f || !f.alive || f.infectedSince === null) return frontierId;
      for (let k = 1; k < n; k++) {
        const num = (((f.number - 1 + dir * k) % n) + n) % n + 1;
        const cand = players.find((x) => x.number === num);
        if (!cand || !cand.alive) continue; // the dead are skipped
        if (cand.everInfected) return frontierId; // the waves have met or the ring is covered
        cand.infectedSince = R;
        cand.everInfected = true;
        return cand.id;
      }
      return frontierId;
    };
    s.infection.cw = advance(s.infection.cw, 1);
    s.infection.ccw = advance(s.infection.ccw, -1);
  }

  // 6. Antibody carriers recover after they have had their chance to spread.
  for (const p of players) {
    if (p.immune && p.alive && p.infectedSince !== null && p.infectedSince < R) p.infectedSince = null;
  }

  // 7. Deaths from the virus at the start of the next round.
  for (const p of players) {
    if (!p.alive || p.immune || p.infectedSince === null) continue;
    if (p.infectedSince + 2 === R + 1) kill(p, 'virus', R + 1);
  }

  // 8. Journalist's notes (the antibody carrier reads as an ordinary citizen).
  for (const a of acts) {
    if (a.kind !== 'investigate') continue;
    const j = P(a.actorId);
    if (!j || j.role !== 'journalist') continue;
    const t = P(a.targetId);
    if (!t || !t.role) continue;
    j.notebook.push({ round: R, targetId: t.id, role: t.role });
  }

  s.deaths.push(...deathsNow);

  // Public report
  const infectedCount = players.filter((p) => p.alive && p.infectedSince !== null).length;

  // 9. Win check
  const terroristsAlive = players.filter((p) => p.role === 'terrorist' && p.alive);
  const cureComplete = s.infection.cureProgress >= 2;
  const othersAlive = players.filter((p) => p.alive && p.role !== 'terrorist');
  const citizensWin = cureComplete || terroristsAlive.length === 0;
  const terroristsWin = terroristsAlive.length > 0 && othersAlive.every((p) => p.immune);

  const report: Report = {
    round: R + 1,
    deaths: deathsNow.map((d) => ({ ...d })),
    infectedCount,
    cureProgress: s.infection.cureProgress,
    cureJustAdvanced: researchSuccess,
    launched: launchedNow,
  };

  if (citizensWin || terroristsWin) {
    report.final = true;
    s.reports.push(report);
    if (s.reports.length > 30) s.reports = s.reports.slice(-30);
    if (citizensWin) {
      s.ended = buildEnding(
        s,
        'citizens',
        cureComplete ? 'Both trials succeeded. The cure is complete.' : 'Both terrorists are dead.',
      );
    } else {
      s.ended = buildEnding(s, 'terrorists', 'Everyone except the terrorists and the antibody carrier is gone.');
    }
    s.phase = 'ended';
    s.roundEndsAt = 0;
    return s;
  }

  // 10. Next round opens
  s.reports.push(report);
  if (s.reports.length > 30) s.reports = s.reports.slice(-30);
  s.round = R + 1;
  s.roundStartedAt = now;
  s.roundEndsAt = now + s.settings.roundMinutes * 60000;
  for (const p of s.players) p.pending = { kind: 'none', targetId: null };
  return s;
}

/* ------------------------------------------------------------------ */
/* Ending & pieces                                                     */
/* ------------------------------------------------------------------ */

function fateOf(s: VState, p: Player): string {
  const d = s.deaths.find((x) => x.id === p.id);
  if (!d) return 'Survived';
  if (d.cause === 'shot') return `Shot in round ${d.deathRound}`;
  return `Died of the virus as round ${d.deathRound} began`;
}

export function buildEnding(s: VState, winner: Ending['winner'], reason: string): Ending {
  const cureComplete = s.infection.cureProgress >= 2;
  let citizensWin = false;
  let terroristsWin = false;
  if (winner !== 'aborted') {
    const tAlive = s.players.filter((p) => p.role === 'terrorist' && p.alive);
    const othersAlive = s.players.filter((p) => p.alive && p.role !== 'terrorist');
    citizensWin = cureComplete || tAlive.length === 0;
    terroristsWin = tAlive.length > 0 && othersAlive.every((p) => p.immune);
    if (winner === 'citizens' && !citizensWin) citizensWin = true;
    if (winner === 'terrorists' && !terroristsWin) terroristsWin = true;
  }

  const deadTerrorists = s.deaths.filter((d) => d.role === 'terrorist');
  const bothTerroristsDead = deadTerrorists.length >= 2;
  const terroristDeadRound = bothTerroristsDead ? Math.max(...deadTerrorists.map((d) => d.deathRound)) : null;

  const rows: ResultRow[] = s.players.map((p) => {
    const death = s.deaths.find((x) => x.id === p.id);
    const role = p.role || 'citizen';
    let pieces = 0;
    let note: string | undefined;
    if (winner !== 'aborted') {
      if (role === 'terrorist') {
        if (terroristsWin) {
          pieces = 4;
          note = 'Winning team';
        }
      } else if (role === 'investigator') {
        if (bothTerroristsDead && terroristDeadRound !== null) {
          pieces = researcherPay(terroristDeadRound);
          note = `Both terrorists dead by round ${terroristDeadRound}`;
        }
      } else if (role === 'fanatic') {
        if (death) {
          pieces = fanaticPay(death.deathRound);
          note = `Died in round ${death.deathRound}`;
        }
      } else {
        // citizen team: citizen, researcher, journalist
        if (citizensWin) {
          pieces = 1 + (p.alive ? 1 : 0);
          if (role === 'researcher' && cureComplete) pieces += 1;
        }
      }
    }
    return {
      id: p.id,
      name: p.name,
      number: p.number,
      role,
      immune: p.immune,
      alive: p.alive,
      fate: fateOf(s, p),
      pieces,
      note,
    };
  });

  // Stable, readable order: pieces desc, then name
  rows.sort((a, b) => b.pieces - a.pieces || a.name.localeCompare(b.name));

  return { winner, reason, cureComplete, rows };
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

export interface VPublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  alive: boolean;
  role: Role | null; // revealed at the end, or when dead
  ready: boolean;
  isMe: boolean;
}

export interface VPartner {
  id: string;
  name: string;
  alive: boolean;
  pending: Pending | null;
}

export interface VMe {
  id: string;
  name: string;
  role: Role;
  number: number;
  tableSize: number;
  alive: boolean;
  ready: boolean;
  isHost: boolean;
  pending: Pending | null;
  partners: VPartner[];
  abilities: {
    virus: boolean;
    shoot: boolean;
    cure: boolean;
    research: boolean;
    investigate: boolean;
    test: boolean;
  };
  virusLeft: boolean;
  bulletLeft: boolean;
  antidoteLeft: boolean;
  tested: boolean;
  tests: { round: number; result: boolean }[];
  notebook: { round: number; targetId: string; role: Role }[];
}

export interface VirusView {
  game: 'virus';
  code: string;
  now: number;
  phase: VState['phase'];
  isHost: boolean;
  viewerId: string | null;
  me: VMe | null;
  players: VPublicPlayer[];
  table: { count: number; min: number; max: number; canStart: boolean };
  settings: { roundMinutes: number };
  round: number;
  roundStartedAt: number;
  roundEndsAt: number;
  infection: { launched: boolean; infectedCount: number; cureProgress: number; cureComplete: boolean };
  reports: Report[];
  deaths: DeathRecord[];
  chat: ChatMsg[];
  ended: Ending | null;
  roster: { terrorists: number; citizens: number; researchers: number };
}

export function makeVirusView(state: VState, viewerId: string | null, ctx: { code: string; game: string }, now = Date.now()): VirusView {
  const me = playerById(state, viewerId);
  const isHost = !!viewerId && viewerId === state.hostId;
  const n = state.players.length;
  const ended = state.phase === 'ended';
  const revealAll = ended;

  const players: VPublicPlayer[] = state.players.map((p) => ({
    id: p.id,
    name: p.name,
    isHost: p.isHost,
    connected: p.connected,
    alive: p.alive,
    role: revealAll ? p.role : p.alive ? null : p.role,
    ready: state.phase === 'reveal' ? p.ready : false,
    isMe: p.id === viewerId,
  }));

  let meView: VMe | null = null;
  if (me && me.role) {
    const partners: VPartner[] = [];
    if (me.role === 'terrorist' || me.role === 'researcher') {
      for (const p of state.players) {
        if (p.id !== me.id && p.role === me.role) {
          partners.push({
            id: p.id,
            name: p.name,
            alive: p.alive,
            pending: state.phase === 'round' && p.alive && p.pending.kind !== 'none' ? { ...p.pending } : null,
          });
        }
      }
    }
    const inRound = state.phase === 'round';
    meView = {
      id: me.id,
      name: me.name,
      role: me.role,
      number: me.number,
      tableSize: n,
      alive: me.alive,
      ready: me.ready,
      isHost: me.isHost,
      pending: me.pending.kind !== 'none' ? { ...me.pending } : null,
      partners,
      abilities: {
        virus: inRound && me.alive && canUseKind(state, me, 'virus'),
        shoot: inRound && me.alive && canUseKind(state, me, 'shoot'),
        cure: inRound && me.alive && canUseKind(state, me, 'cure'),
        research: inRound && me.alive && canUseKind(state, me, 'research'),
        investigate: inRound && me.alive && canUseKind(state, me, 'investigate'),
        test: inRound && me.alive && !me.tested,
      },
      virusLeft: me.virusLeft,
      bulletLeft: me.bulletLeft,
      antidoteLeft: me.antidoteLeft,
      tested: me.tested,
      tests: me.tests.slice(),
      notebook: me.notebook.slice(),
    };
  }

  const rolePool = n >= MIN_PLAYERS && n <= MAX_PLAYERS ? rosterFor(n) : [];

  return {
    game: 'virus',
    code: ctx.code || state.code,
    now,
    phase: state.phase,
    isHost,
    viewerId,
    me: meView,
    players,
    table: {
      count: n,
      min: MIN_PLAYERS,
      max: MAX_PLAYERS,
      canStart: isHost && state.phase === 'lobby' && n >= MIN_PLAYERS && n <= MAX_PLAYERS,
    },
    settings: { ...state.settings },
    round: state.round,
    roundStartedAt: state.roundStartedAt,
    roundEndsAt: state.roundEndsAt,
    infection: {
      launched: state.infection.launched,
      infectedCount: state.players.filter((p) => p.alive && p.infectedSince !== null).length,
      cureProgress: state.infection.cureProgress,
      cureComplete: state.infection.cureProgress >= 2,
    },
    reports: state.reports.slice(-12),
    deaths: state.deaths.slice(),
    chat: state.chat.slice(-60),
    ended: state.ended,
    roster: {
      terrorists: rolePool.filter((r) => r === 'terrorist').length,
      citizens: rolePool.filter((r) => r === 'citizen').length,
      researchers: rolePool.filter((r) => r === 'researcher').length,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Online wiring                                                       */
/* ------------------------------------------------------------------ */

export const virusOnline: OnlineConfig<VState, VirusView, VirusAction> = {
  game: 'virus',
  create: (code, host, now) => createVirusState(code, host, now),
  join: (state, client, now) => joinVirus(state, client, now),
  leave: (state, clientId, now) => leaveVirus(state, clientId, now),
  act: (state, clientId, action, now) => actVirus(state, clientId, action, now),
  tick: (state, now) => tickVirus(state, now),
  view: (state, viewerId, ctx) => makeVirusView(state, viewerId, ctx),
};

/* ------------------------------------------------------------------ */
/* Local (one phone) helpers                                           */
/* ------------------------------------------------------------------ */

export function createLocalVirus(hostName: string, now: number): VState {
  return createVirusState('LOCAL', { clientId: 'local-host', name: cleanName(hostName) }, now);
}

export function localWho(state: VState, clientId: string): string {
  if (clientId === 'local-host') return state.hostId;
  return clientId;
}
