import { mulberry32, shuffle, type Rnd } from '../lib/rng';
import {
  BOARD,
  BOARD_CELLS,
  PIECE_COLORS,
  SHAPES_BY_SIZE,
  cellsAt,
  orientationsOf,
  type Orient,
} from './polyomino';

export interface PuzzlePieceDef {
  shape: string;
  color: string;
}

export interface PuzzleDef {
  index: number; // 0-based position in the match
  cells: boolean[]; // silhouette on the 6x6 board
  pieces: PuzzlePieceDef[]; // tray order
  solution: { piece: number; orient: number; anchor: number }[];
}

/** Piece-size line-up for each of the ten show puzzles, easiest first. */
export const SHOW_SPECS: number[][] = [
  [3, 3, 4], // 10 cells
  [3, 4, 4], // 11
  [2, 4, 4, 4], // 14
  [3, 4, 4, 4], // 15
  [2, 4, 5, 5], // 16
  [2, 3, 4, 4, 4], // 17
  [2, 4, 3, 4, 4], // 17
  [3, 3, 4, 4, 4], // 18
  [2, 3, 4, 4, 5], // 18
  [2, 3, 3, 4, 4, 4], // 20
];

export const QUICK_INDICES = [0, 2, 4, 7, 9];

interface Cand {
  shape: string;
  oi: number;
  anchor: number;
  cells: number[];
  score: number;
}

function bboxOf(cells: Iterable<number>): { r0: number; c0: number; r1: number; c1: number } {
  let r0 = BOARD,
    c0 = BOARD,
    r1 = -1,
    c1 = -1;
  for (const cell of cells) {
    const r = Math.floor(cell / BOARD);
    const c = cell % BOARD;
    if (r < r0) r0 = r;
    if (r > r1) r1 = r;
    if (c < c0) c0 = c;
    if (c > c1) c1 = c;
  }
  return { r0, c0, r1, c1 };
}

function adjacentToUnion(cells: number[], union: Set<number>): number {
  let adj = 0;
  for (const cell of cells) {
    const r = Math.floor(cell / BOARD);
    const c = cell % BOARD;
    const nbrs = [
      r > 0 ? cell - BOARD : -1,
      r < BOARD - 1 ? cell + BOARD : -1,
      c > 0 ? cell - 1 : -1,
      c < BOARD - 1 ? cell + 1 : -1,
    ];
    for (const n of nbrs) if (n >= 0 && union.has(n)) adj++;
  }
  return adj;
}

function touchesUnion(cells: number[], union: Set<number>): boolean {
  return adjacentToUnion(cells, union) > 0;
}

function attemptPuzzle(order: number[], rnd: Rnd): { union: Set<number>; sol: { piece: number; shape: string; orient: number; anchor: number }[] } | null {
  const union = new Set<number>();
  const sol: { piece: number; shape: string; orient: number; anchor: number }[] = [];
  for (const size of order) {
    const pool = SHAPES_BY_SIZE[size];
    if (!pool) return null;
    const cands: Cand[] = [];
    const oldBb = union.size ? bboxOf(union) : null;
    const oldArea = oldBb ? (oldBb.r1 - oldBb.r0 + 1) * (oldBb.c1 - oldBb.c0 + 1) : 0;
    const startShape = Math.floor(rnd() * pool.length);
    const seenShapes = size >= 4 ? [pool[startShape], pool[Math.floor(rnd() * pool.length)], pool[Math.floor(rnd() * pool.length)]] : pool;
    for (const shape of new Set(seenShapes)) {
      const ors = orientationsOf(shape);
      for (let oi = 0; oi < ors.length; oi++) {
        for (let anchor = 0; anchor < BOARD_CELLS; anchor++) {
          const cells = cellsAt(ors[oi], anchor);
          if (!cells) continue;
          let free = true;
          for (const c of cells) {
            if (union.has(c)) {
              free = false;
              break;
            }
          }
          if (!free) continue;
          if (union.size === 0) {
            // first piece: keep it near the middle so the rest has room
            const bb = bboxOf(cells);
            const dc = (bb.c0 + bb.c1) / 2 - (BOARD - 1) / 2;
            const dr = (bb.r0 + bb.r1) / 2 - (BOARD - 1) / 2;
            const centerDist = Math.abs(dc) + Math.abs(dr);
            if (centerDist > 2.5) continue;
            cands.push({ shape, oi, anchor, cells, score: -centerDist + rnd() * 0.4 });
          } else {
            if (!touchesUnion(cells, union)) continue;
            const all = new Set(union);
            for (const c of cells) all.add(c);
            const nb = bboxOf(all);
            const area = (nb.r1 - nb.r0 + 1) * (nb.c1 - nb.c0 + 1);
            const growth = area - oldArea;
            const adj = adjacentToUnion(cells, union);
            const score = adj * 1.2 - growth * 0.45 + rnd() * 0.5;
            cands.push({ shape, oi, anchor, cells, score });
          }
        }
      }
    }
    if (!cands.length) return null;
    cands.sort((a, b) => b.score - a.score);
    const top = cands.slice(0, Math.min(5, cands.length));
    const chosen = top[Math.floor(rnd() * top.length)];
    const piece = sol.length;
    for (const c of chosen.cells) union.add(c);
    sol.push({ piece, shape: chosen.shape, orient: chosen.oi, anchor: chosen.anchor });
  }
  return { union, sol };
}

export function generatePuzzle(index: number, seed: number, sizes: number[]): PuzzleDef {
  const rnd = mulberry32((seed ^ Math.imul(index + 17, 0x9e3779b1)) >>> 0);
  // biggest pieces first so they find room
  const order = sizes.slice().sort((a, b) => b - a);
  for (let attempt = 0; attempt < 160; attempt++) {
    const res = attemptPuzzle(order, rnd);
    if (!res) continue;
    const cells: boolean[] = new Array(BOARD_CELLS).fill(false);
    for (const c of res.union) cells[c] = true;

    // tray order is shuffled relative to the placement order
    const trayOrder = shuffle(
      res.sol.map((s) => s.shape),
      rnd,
    );
    const pieces: PuzzlePieceDef[] = trayOrder.map((shape, i) => ({
      shape,
      color: PIECE_COLORS[i % PIECE_COLORS.length],
    }));
    // map each solution piece (by shape index among duplicates) to a tray slot
    const used = new Set<number>();
    const solution: PuzzleDef['solution'] = [];
    const solPieces = res.sol.map((s) => ({ ...s }));
    const trayPieces: { shape: string; tray: number }[] = pieces.map((p, tray) => ({ shape: p.shape, tray }));
    for (const s of solPieces) {
      const slot = trayPieces.find((t) => t.shape === s.shape && !used.has(t.tray));
      if (!slot) continue; // shapes multi-set always matches, this is just safety
      used.add(slot.tray);
      solution.push({ piece: slot.tray, orient: s.orient, anchor: s.anchor });
    }
    return { index, cells, pieces, solution };
  }
  throw new Error('Could not deal puzzle ' + index);
}

export function buildPuzzles(mode: 5 | 10, seed: number): PuzzleDef[] {
  const out: PuzzleDef[] = [];
  if (mode === 10) {
    for (let i = 0; i < 10; i++) out.push(generatePuzzle(i, seed, SHOW_SPECS[i]));
  } else {
    QUICK_INDICES.forEach((specIndex, i) => out.push(generatePuzzle(i, seed, SHOW_SPECS[specIndex])));
  }
  return out;
}

/** Sanity helper used by tests: checks that a puzzle's stored solution fills the silhouette exactly. */
export function verifyPuzzle(p: PuzzleDef): boolean {
  const filled = new Set<number>();
  for (const s of p.solution) {
    const piece = p.pieces[s.piece];
    const ors = orientationsOf(piece.shape);
    const o: Orient | undefined = ors[s.orient];
    if (!o) return false;
    const cells = cellsAt(o, s.anchor);
    if (!cells) return false;
    for (const c of cells) {
      if (!p.cells[c]) return false;
      if (filled.has(c)) return false;
      filled.add(c);
    }
  }
  for (let i = 0; i < BOARD_CELLS; i++) {
    if (p.cells[i] !== filled.has(i)) return false;
  }
  return true;
}
