import { mulberry32, shuffle } from '../lib/rng';

export const MINERALS = [
  { name: 'Ruby', hex: '#EA5A36' },
  { name: 'Cobalt', hex: '#7FA8D9' },
  { name: 'Jade', hex: '#3F9488' },
  { name: 'Amber', hex: '#E2B04A' },
  { name: 'Amethyst', hex: '#B58BC9' },
];
export const SEATS = 7;
export const CUBES_PER_SEAT = 2;

export interface Pans {
  mainL: number[];
  mainR: number[];
  testL: number[];
  testR: number[];
}
export type PanKey = keyof Pans;
export const PAN_KEYS: PanKey[] = ['mainL', 'mainR', 'testL', 'testR'];

export type Tilt = -1 | 0 | 1; // 1 = left heavier (left down), -1 = right heavier, 0 = level

export interface ScaleState {
  weights: number[];
  clue: { i: number; rank: number };
  seat: number;
  pools: number[][];
  committed: Pans;
  pending: Pans;
  lastTilt: { main: Tilt; test: Tilt } | null;
  cubesPlaced: number;
  wrongCalls: number;
  phase: 'play' | 'won' | 'lost';
  message: string;
}

function zeroPans(): Pans {
  return { mainL: [0, 0, 0, 0, 0], mainR: [0, 0, 0, 0, 0], testL: [0, 0, 0, 0, 0], testR: [0, 0, 0, 0, 0] };
}
function clonePans(p: Pans): Pans {
  return { mainL: [...p.mainL], mainR: [...p.mainR], testL: [...p.testL], testR: [...p.testR] };
}
function clone(s: ScaleState): ScaleState {
  return {
    ...s,
    weights: [...s.weights],
    clue: { ...s.clue },
    pools: s.pools.map((r) => [...r]),
    committed: clonePans(s.committed),
    pending: clonePans(s.pending),
    lastTilt: s.lastTilt ? { ...s.lastTilt } : null,
  };
}

export function newScaleGame(seed: number): ScaleState {
  const rnd = mulberry32(seed >>> 0 || 1);
  const weights = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], rnd).slice(0, 5);
  const i = Math.floor(rnd() * 5);
  const rank = 1 + weights.filter((w) => w < weights[i]).length;
  return {
    weights,
    clue: { i, rank },
    seat: 0,
    pools: Array.from({ length: SEATS }, () => [CUBES_PER_SEAT, CUBES_PER_SEAT, CUBES_PER_SEAT, CUBES_PER_SEAT, CUBES_PER_SEAT]),
    committed: zeroPans(),
    pending: zeroPans(),
    lastTilt: null,
    cubesPlaced: 0,
    wrongCalls: 0,
    phase: 'play',
    message: '',
  };
}

export function seatRemaining(s: ScaleState, mineral: number): number {
  let used = 0;
  for (const k of PAN_KEYS) used += s.pending[k][mineral];
  return s.pools[s.seat][mineral] - used;
}

export function pendingTotal(s: ScaleState): number {
  let n = 0;
  for (const k of PAN_KEYS) for (const v of s.pending[k]) n += v;
  return n;
}

export function addPending(s: ScaleState, pan: PanKey, mineral: number): ScaleState {
  if (s.phase !== 'play') return s;
  if (seatRemaining(s, mineral) <= 0) return s;
  const n = clone(s);
  n.pending[pan][mineral] += 1;
  n.message = '';
  return n;
}

export function removePending(s: ScaleState, pan: PanKey, mineral: number): ScaleState {
  if (s.phase !== 'play' || s.pending[pan][mineral] <= 0) return s;
  const n = clone(s);
  n.pending[pan][mineral] -= 1;
  n.message = '';
  return n;
}

export function sideSum(counts: number[], weights: number[]): number {
  return counts.reduce((a, c, i) => a + c * weights[i], 0);
}

export function tiltOf(left: number, right: number): Tilt {
  return left === right ? 0 : left > right ? 1 : -1;
}

function nextSeatWithCubes(s: ScaleState, from: number): number {
  for (let k = 1; k <= SEATS; k++) {
    const seat = (from + k) % SEATS;
    const sum = s.pools[seat].reduce((a, b) => a + b, 0);
    if (sum >= 2) return seat;
  }
  return -1;
}

export function weigh(s: ScaleState): ScaleState {
  if (s.phase !== 'play' || pendingTotal(s) < 2) return s;
  const n = clone(s);
  let placed = 0;
  for (const k of PAN_KEYS) {
    for (let i = 0; i < 5; i++) {
      n.committed[k][i] += n.pending[k][i];
      n.pools[n.seat][i] -= n.pending[k][i];
      placed += n.pending[k][i];
    }
  }
  n.pending = zeroPans();
  n.cubesPlaced += placed;
  const main = tiltOf(sideSum(n.committed.mainL, n.weights), sideSum(n.committed.mainR, n.weights));
  const test = tiltOf(sideSum(n.committed.testL, n.weights), sideSum(n.committed.testR, n.weights));
  n.lastTilt = { main, test };
  const next = nextSeatWithCubes(n, n.seat);
  if (next < 0) {
    n.phase = 'lost';
    n.message = 'No seat has two cubes left to weigh with. The five weights stay a secret.';
    return n;
  }
  n.seat = next;
  n.message = '';
  return n;
}

export function canName(s: ScaleState): boolean {
  if (s.phase !== 'play') return false;
  const l = sideSum(s.committed.mainL, s.weights);
  const r = sideSum(s.committed.mainR, s.weights);
  const cubes = s.committed.mainL.reduce((a, b) => a + b, 0) + s.committed.mainR.reduce((a, b) => a + b, 0);
  return cubes > 0 && l === r;
}

export function nameWeights(s: ScaleState, guess: number[]): ScaleState {
  if (!canName(s)) return s;
  const n = clone(s);
  const right = guess.length === 5 && guess.every((g, i) => g === s.weights[i]);
  if (right) {
    n.phase = 'won';
    n.message = 'All five weights, right to the gram.';
    return n;
  }
  n.wrongCalls += 1;
  n.message = 'That set is not right. The scales stay where they are — keep weighing.';
  return n;
}

export function scoreOf(s: ScaleState): number {
  return s.cubesPlaced + 3 * s.wrongCalls;
}
