export const BOARD = 6;
export const BOARD_CELLS = BOARD * BOARD;

export type Cell = [number, number];

export interface Orient {
  cells: Cell[]; // normalized cells
  w: number;
  h: number;
  anchor: Cell; // row-major first cell of the normalized shape
  offsets: Cell[]; // cells relative to anchor
  key: string;
}

/** Base shapes drawn as grids */
export const SHAPES: Record<string, string[]> = {
  I2: ['XX'],
  I3: ['XXX'],
  L3: ['XX', 'X.'],
  I4: ['XXXX'],
  O4: ['XX', 'XX'],
  T4: ['XXX', '.X.'],
  L4: ['XXX', 'X..'],
  S4: ['.XX', 'XX.'],
  I5: ['XXXXX'],
  L5: ['XXXX', 'X...'],
  P5: ['XX', 'XX', 'X.'],
  N5: ['XX..', '.XXX'],
  T5: ['XXX', '.X.', '.X.'],
  U5: ['X.X', 'XXX'],
  V5: ['X..', 'X..', 'XXX'],
  W5: ['X..', 'XX.', '.XX'],
  X5: ['.X.', 'XXX', '.X.'],
  Y5: ['.X..', 'XXXX'],
  Z5: ['XX.', '.X.', '.XX'],
  F5: ['.XX', 'XX.', '.X.'],
};

export const SHAPES_BY_SIZE: Record<number, string[]> = {
  2: ['I2'],
  3: ['I3', 'L3'],
  4: ['I4', 'O4', 'T4', 'L4', 'S4'],
  5: ['I5', 'L5', 'P5', 'N5', 'T5', 'U5', 'V5', 'W5', 'X5', 'Y5', 'Z5', 'F5'],
};

export const PIECE_COLORS = ['mustard', 'coral', 'sea', 'sky', 'lilac', 'leaf'] as const;

export const PIECE_HEX: Record<string, string> = {
  mustard: '#E2B04A',
  coral: '#EA5A36',
  sea: '#3F9488',
  sky: '#7FA8D9',
  lilac: '#B58BC9',
  leaf: '#8BAA4A',
};

function parseShape(rows: string[]): Cell[] {
  const cells: Cell[] = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === 'X') cells.push([r, c]);
  });
  return cells;
}

function normalize(cells: Cell[]): Cell[] {
  const minR = Math.min(...cells.map((c) => c[0]));
  const minC = Math.min(...cells.map((c) => c[1]));
  return cells.map(([r, c]) => [r - minR, c - minC] as Cell).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function transform(cells: Cell[], flip: boolean, rot: number): Cell[] {
  let out = cells.map(([r, c]) => [r, flip ? -c : c] as Cell);
  for (let i = 0; i < rot; i++) out = out.map(([r, c]) => [c, -r] as Cell);
  return normalize(out);
}

const orientCache = new Map<string, Orient[]>();

export function orientationsOf(shape: string): Orient[] {
  const cached = orientCache.get(shape);
  if (cached) return cached;
  const base = parseShape(SHAPES[shape]);
  const seen = new Set<string>();
  const out: Orient[] = [];
  for (let flip = 0; flip < 2; flip++) {
    for (let rot = 0; rot < 4; rot++) {
      const cells = transform(base, flip === 1, rot);
      const key = cells.map(([r, c]) => `${r},${c}`).join(';');
      if (seen.has(key)) continue;
      seen.add(key);
      const anchor = cells[0];
      const offsets = cells.map(([r, c]) => [r - anchor[0], c - anchor[1]] as Cell);
      const h = Math.max(...cells.map((c) => c[0])) + 1;
      const w = Math.max(...cells.map((c) => c[1])) + 1;
      out.push({ cells, w, h, anchor, offsets, key });
    }
  }
  orientCache.set(shape, out);
  return out;
}

/** Absolute cell indices for an orientation placed with its anchor on anchorCell; null if it leaves the board. */
export function cellsAt(orient: Orient, anchorCell: number): number[] | null {
  const ar = Math.floor(anchorCell / BOARD);
  const ac = anchorCell % BOARD;
  const out: number[] = [];
  for (const [dr, dc] of orient.offsets) {
    const r = ar + dr;
    const c = ac + dc;
    if (r < 0 || r >= BOARD || c < 0 || c >= BOARD) return null;
    out.push(r * BOARD + c);
  }
  return out;
}

export function shapeSize(shape: string): number {
  return parseShape(SHAPES[shape]).length;
}

function indexOfCells(shape: string, cells: Cell[]): number {
  const key = normalize(cells)
    .map(([r, c]) => `${r},${c}`)
    .join(';');
  return orientationsOf(shape).findIndex((o) => o.key === key);
}

/** Index of the orientation rotated 90° clockwise. */
export function rotatedIndex(shape: string, oi: number): number {
  const ors = orientationsOf(shape);
  const cur = ors[oi] || ors[0];
  const idx = indexOfCells(shape, transform(cur.cells, false, 1));
  return idx >= 0 ? idx : (oi + 1) % ors.length;
}

/** Index of the mirrored orientation. */
export function flippedIndex(shape: string, oi: number): number {
  const ors = orientationsOf(shape);
  const cur = ors[oi] || ors[0];
  const idx = indexOfCells(shape, transform(cur.cells, true, 0));
  return idx >= 0 ? idx : oi;
}
