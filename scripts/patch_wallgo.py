import io

# ---- 1. s3d.tsx: clean makeTrafficFormula ----
p = 'src/solo/more/s3d.tsx'
s = open(p, encoding='utf-8').read()
a = s.index("export function makeTrafficFormula(r: Rnd): string {")
b = s.index("const TL_KEYPAD =")
new_fn = '''export function makeTrafficFormula(r: Rnd): string {
  const ops: ('+' | '−' | '×')[] = ['+', '−', '×'];
  for (let k = 0; k < 5000; k++) {
    const a = 1 + Math.floor(r() * 9);
    const b = 10 + Math.floor(r() * 40);
    const c = 1 + Math.floor(r() * 9);
    const o1 = pick(ops, r);
    const o2 = pick(ops, r);
    let fin: number;
    if (o1 === '×' && o2 === '×') fin = a * b * c;
    else if (o1 === '×') fin = o2 === '+' ? a * b + c : a * b - c;
    else if (o2 === '×') fin = o1 === '+' ? a + b * c : a - b * c;
    else fin = o1 === '+' ? (o2 === '+' ? a + b + c : a + b - c) : o2 === '+' ? a - b + c : a - b - c;
    if (fin < 10 || fin > 99) continue;
    const out = `${a}${o1}${b}${o2}${c}=${fin}`;
    if (out.length === 9) return out;
  }
  return '3×12−5=31';
}

'''
s = s[:a] + new_fn + s[b:]
open(p, 'w', encoding='utf-8').write(s)

# ---- 2. wallGo.tsx: Wall Go II variant ----
p = 'src/duel/wallGo.tsx'
s = open(p, encoding='utf-8').read()

def rep(old, new):
    global s
    assert old in s, old[:60]
    s = s.replace(old, new)

rep("""export interface WGState {
  game: 'wallgo';
  code: string;
  hostId: string;
  players: DuelPlayer[];
  started: boolean;
  stage: 'placing' | 'moving' | 'over';
  cells: number[]; // 0 empty, 1 p0, 2 p1
  wallsV: boolean[];""", """export interface WGState {
  game: 'wallgo';
  variant: 'classic' | 'two';
  code: string;
  hostId: string;
  players: DuelPlayer[];
  started: boolean;
  stage: 'placing' | 'moving' | 'over';
  cells: number[]; // 0 empty, 1 p0, 2 p1
  isRound: boolean[]; // Wall Go II: round pieces move differently from square ones
  wallsV: boolean[];""")

rep("""export interface WGView extends DuelViewBase {
  stage: 'placing' | 'moving' | 'over';
  cells: number[];""", """export interface WGView extends DuelViewBase {
  variant: 'classic' | 'two';
  stage: 'placing' | 'moving' | 'over';
  cells: number[];
  isRound: boolean[];""")

rep("""export interface WGLike {
  cells: number[];
  wallsV: boolean[];
  wallsH: boolean[];
}""", """export interface WGLike {
  cells: number[];
  wallsV: boolean[];
  wallsH: boolean[];
  isRound?: boolean[];
  variant?: 'classic' | 'two';
}""")

a = s.index("export function validDests(s: WGLike, from: number): number[] {")
b = s.index("export function hasAnyMove(")
new_dests = """export function validDests(s: WGLike, from: number): number[] {
  const found = new Set<number>();
  const dirs: [WGSide, number, number][] = [
    ['U', -1, 0],
    ['D', 1, 0],
    ['L', 0, -1],
    ['R', 0, 1],
  ];
  const stepTo = (cell: number, side: WGSide): number => {
    const [r, c] = rc(cell);
    const [dr, dc] = dirs.find((d) => d[0] === side)!;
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

"""
s = s[:a] + new_dests + s[b:]

rep("""  s.firstPlayer = first;
  s.cells = new Array(WG_CELLS).fill(0);
  s.cells[idx(1, 1)] = 1;
  s.cells[idx(5, 5)] = 1;
  s.cells[idx(1, 5)] = 2;
  s.cells[idx(5, 1)] = 2;
  s.wallsV = new Array(WG_V).fill(false);""", """  s.firstPlayer = first;
  s.cells = new Array(WG_CELLS).fill(0);
  s.isRound = new Array(WG_CELLS).fill(false);
  s.cells[idx(1, 1)] = 1;
  s.cells[idx(5, 5)] = 1;
  s.cells[idx(1, 5)] = 2;
  s.cells[idx(5, 1)] = 2;
  if (s.variant === 'two') {
    for (const c of [idx(1, 1), idx(5, 5), idx(1, 5), idx(5, 1)]) s.isRound[c] = true;
  }
  s.wallsV = new Array(WG_V).fill(false);""")

rep("""    s.cells[action.cell] = actor + 1;
    s.placeIdx += 1;""", """    s.cells[action.cell] = actor + 1;
    s.isRound[action.cell] = false;
    s.placeIdx += 1;""")

rep("""    if (!validDests(s, from).includes(to)) return state;
    s.cells[from] = 0;
    s.cells[to] = actor + 1;
    s.movedTo = to;
    return s;""", """    if (!validDests(s, from).includes(to)) return state;
    s.cells[from] = 0;
    s.cells[to] = actor + 1;
    s.isRound[to] = !!s.isRound[from];
    s.isRound[from] = false;
    s.movedTo = to;
    return s;""")

rep("""function newState(code: string, hostId: string, players: DuelPlayer[], started: boolean, first: 0 | 1): WGState {
  const s: WGState = {
    game: 'wallgo',
    code,
    hostId,
    players,
    started,
    stage: 'placing',
    cells: new Array(WG_CELLS).fill(0),""", """function newState(code: string, hostId: string, players: DuelPlayer[], started: boolean, first: 0 | 1, variant: 'classic' | 'two' = 'classic'): WGState {
  const s: WGState = {
    game: 'wallgo',
    variant,
    code,
    hostId,
    players,
    started,
    stage: 'placing',
    cells: new Array(WG_CELLS).fill(0),
    isRound: new Array(WG_CELLS).fill(false),""")

rep("""    ...viewBase(state, viewerId, 'wallgo', now),
    code: ctx.code || state.code,
    stage: state.stage,
    cells: state.cells.slice(),""", """    ...viewBase(state, viewerId, 'wallgo', now),
    code: ctx.code || state.code,
    variant: state.variant,
    stage: state.stage,
    cells: state.cells.slice(),
    isRound: state.isRound.slice(),""")

marker = "const WG_COLOR = ['#F3E7CE', '#EA5A36'];"
extra = """export const wg2Online: OnlineConfig<WGState, WGView, WGAction> = {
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

"""
rep(marker, extra + marker)
rep("""        <div className="wg-board">""", """        <div className={cn('wg-board', view.variant === 'two' && 'two')}>""")
rep("""                {v !== 0 && <span className="wg-piece" style={{ background: WG_COLOR[v - 1] }} />}""",
    """                {v !== 0 && <span className={cn('wg-piece', view.variant === 'two' && view.isRound[i] && 'round')} style={{ background: WG_COLOR[v - 1] }} />}""")
rep("""  hint: (v) =>
    v.stage === 'placing'
      ? 'Tap an empty square to place your free piece. Order: first, second, second, first.'
      : v.movedTo !== null
        ? 'Pick one open side of the square your piece stopped on. Outer edges cannot be walled.'
        : 'Tap one of your pieces, then a ringed square within two steps. Tap the piece itself to stay put, then build a wall.',
};""", """  hint: (v) =>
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
};""")
open(p, 'w', encoding='utf-8').write(s)
print('patched')
