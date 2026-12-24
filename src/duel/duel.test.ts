import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../lib/rng';
import { NMM_ADJ, NMM_LINES, hasMove, nmmActIdx, nmmLocal, nmmOnline, removableFor, type NMMState } from './nineMens';
import { wgActIdx, wgLocal, wgOnline, wg2Local, validDests, regionsOf } from './wallGo';
import { bcActIdx, bcLocal, bcOnline, tigerMoves, goatMoves, type BCState } from './baghChal';

function playRandomNmm(state: NMMState, seed = 7): NMMState {
  const rnd = mulberry32(seed);
  let s = state;
  let guard = 0;
  while (s.phase !== 'over' && guard++ < 2000) {
    const me = s.turn + 1;
    let acted = false;
    if (s.pendingRemove) {
      const rem = removableFor(s.board, me === 1 ? 2 : 1);
      const pick = rem[Math.floor(rnd() * rem.length)];
      s = nmmActIdx(s, s.turn, { type: 'remove', at: pick });
      acted = true;
    } else if (s.phase === 'placing') {
      const empties: number[] = [];
      s.board.forEach((v, i) => {
        if (v === 0) empties.push(i);
      });
      s = nmmActIdx(s, s.turn, { type: 'place', to: empties[Math.floor(rnd() * empties.length)] });
      acted = true;
    } else {
      const stones: number[] = [];
      s.board.forEach((v, i) => {
        if (v === me) stones.push(i);
      });
      for (const from of stones.sort(() => rnd() - 0.5)) {
        const empties = s.board.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
        const all = s.onBoard[s.turn] === 3 ? empties : NMM_ADJ[from].filter((n) => s.board[n] === 0);
        if (all.length) {
          s = nmmActIdx(s, s.turn, { type: 'move', from, to: all[Math.floor(rnd() * all.length)] });
          acted = true;
          break;
        }
      }
    }
    if (!acted) break;
  }
  return s;
}

describe('Nine Men’s Morris', () => {
  it('has a sane board graph and 16 mill lines', () => {
    expect(NMM_LINES.length).toBe(16);
    expect(NMM_LINES.every((l) => l.length === 3)).toBe(true);
    expect(NMM_ADJ.every((l) => l.length >= 2 && l.length <= 4)).toBe(true);
  });

  it('places, forms a mill, removes a piece and enforces turn order', () => {
    let s = nmmLocal.create('Ana', 'Bo', 0);
    const first = s.turn;
    const me = first + 1;
    s = nmmActIdx(s, first, { type: 'place', to: 0 });
    expect(nmmActIdx(s, first, { type: 'place', to: 0 })).toBe(s); // not your turn / occupied
    expect(nmmActIdx(s, first === 0 ? 1 : 0, { type: 'place', to: 0 })).toBe(s);
    s = nmmActIdx(s, s.turn, { type: 'place', to: 8 });
    s = nmmActIdx(s, s.turn, { type: 'place', to: 1 });
    s = nmmActIdx(s, s.turn, { type: 'place', to: 9 });
    s = nmmActIdx(s, s.turn, { type: 'place', to: 2 }); // closes [0,1,2]
    expect(s.pendingRemove).toBe(true);
    expect(s.turn).toBe(first);
    // cannot place while a removal is pending
    expect(nmmActIdx(s, first, { type: 'place', to: 16 })).toBe(s);
    // opponent has pieces at 8 and 9 plus one more; none are in a mill yet
    const rem = removableFor(s.board, me === 1 ? 2 : 1);
    expect(rem.length).toBeGreaterThan(0);
    const before = s.onBoard[1 - first];
    s = nmmActIdx(s, first, { type: 'remove', at: rem[0] });
    expect(s.onBoard[1 - first]).toBe(before - 1);
    expect(s.pendingRemove).toBe(false);
    expect(s.turn).toBe(first === 0 ? 1 : 0);
  });

  it('protects pieces inside mills while a loose piece exists', () => {
    const board = new Array(24).fill(0);
    for (const c of [0, 1, 2]) board[c] = 2; // player 1 (second) mill
    board[8] = 2; // loose piece
    expect(removableFor(board, 2)).toEqual([8]);
    board[8] = 0;
    board[16] = 2;
    board[17] = 2;
    board[18] = 2; // now every piece is in a mill
    expect(removableFor(board, 2).sort((a, b) => a - b)).toEqual([0, 1, 2, 16, 17, 18]);
  });

  it('finishes random games cleanly (wins, draws, no crashes)', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const base = nmmLocal.create('Ana', 'Bo', 0);
      const s = playRandomNmm(base, seed);
      expect(s.phase).toBe('over');
      expect(s.winner !== null || s.draw).toBe(true);
      if (s.winner !== null && s.placed[0] === 9 && s.placed[1] === 9) {
        // a loss in the moving phase is fewer than three pieces, no legal move, or the dry-ply count
        expect(s.onBoard[1 - s.winner] < 3 || !hasMove(s, (1 - s.winner) as 0 | 1) || s.dryPlies >= 40).toBe(true);
      }
    }
  });

  it('online config starts on the second join and rematches alternate the first move', () => {
    const created = nmmOnline.create('ROOM', { clientId: 'a', name: 'Ana' }, 0);
    expect(created.started).toBe(false);
    const joined = nmmOnline.join(created, { clientId: 'b', name: 'Bo' }, 0);
    expect(joined.admit).toBe(true);
    expect(joined.state.started).toBe(true);
    const again = nmmOnline.join(joined.state, { clientId: 'c', name: 'Cy' }, 0);
    expect(again.admit).toBe(false);
    const s = joined.state;
    s.phase = 'over';
    const first = s.firstPlayer;
    const after = nmmOnline.act(s, 'a', { type: 'again' }, 0);
    expect(after.turn).toBe(first === 0 ? 1 : 0);
    expect(nmmOnline.act(s, 'b', { type: 'again' }, 0)).toBe(s); // only the host rematches
  });
});

describe('Wall Go', () => {
  it('places free pieces first, second, second, first, then moves', () => {
    let s = wgLocal.create('Ana', 'Bo', 0);
    expect(s.stage).toBe('placing');
    const first = s.turn;
    expect(s.queue).toEqual(first === 0 ? [0, 1, 1, 0] : [1, 0, 0, 1]);
    s = wgActIdx(s, first, { type: 'place', cell: 0 });
    s = wgActIdx(s, s.turn, { type: 'place', cell: 2 });
    s = wgActIdx(s, s.turn, { type: 'place', cell: 4 });
    s = wgActIdx(s, s.turn, { type: 'place', cell: 6 });
    expect(s.stage).toBe('moving');
    expect(s.turn).toBe(first);
  });

  it('moves up to two steps around pieces and walls, then builds one wall', () => {
    const s = wgLocal.create('Ana', 'Bo', 0);
    // fixed pieces: p0 at (1,1)=8 and (5,5)=40; p1 at (1,5)=12 and (5,1)=36
    expect(s.cells[8]).toBe(1);
    expect(s.cells[12]).toBe(2);
    expect(validDests(s, 8)).toContain(8);
    expect(validDests(s, 8)).toContain(10); // two steps right (1,3)
    expect(validDests(s, 8)).toContain(22); // two steps down to (3,1)
    expect(validDests(s, 8)).not.toContain(11);
    // open / wall rules
    const t = wgLocal.create('Ana', 'Bo', 0);
    t.stage = 'moving';
    t.turn = 0;
    t.cells = new Array(49).fill(0);
    t.cells[24] = 1; // (3,3)
    t.cells[0] = 2; // keep the other player on the board so the land is not sealed yet
    t.wallsV = new Array(42).fill(false);
    t.wallsH = new Array(42).fill(false);
    let u = wgActIdx(t, 0, { type: 'move', from: 24, to: 24 }); // stay
    expect(u.movedTo).toBe(24);
    expect(wgActIdx(u, 0, { type: 'move', from: 24, to: 25 })).toBe(u);
    u = wgActIdx(u, 0, { type: 'wall', side: 'U' });
    expect(u.wallsH[2 * 7 + 3]).toBe(true);
    expect(u.movedTo).toBe(null);
    expect(u.turn).toBe(1);
    expect(validDests({ cells: t.cells, wallsV: t.wallsV, wallsH: u.wallsH }, 24).includes(24)).toBe(true);
    // walled side blocks the two-step path
    const walled = { cells: t.cells, wallsV: t.wallsV, wallsH: u.wallsH };
    expect(validDests(walled, 24)).not.toContain(10); // (1,3)? 24=(3,3) up up is (1,3)=10 — blocked by wall at (2,3)
  });

  it('scores closed regions when no area holds both players', () => {
    const cells = new Array(49).fill(0);
    cells[0] = 1;
    cells[1] = 1;
    cells[2] = 1;
    cells[10] = 2;
    cells[11] = 2;
    const wallsV = new Array(42).fill(false);
    const wallsH = new Array(42).fill(false);
    // fully wall off column 0 (cells 0,7,14,...) — here simply wall row 0 cells 0,1,2 from below and column 2 side
    for (let c = 0; c <= 2; c++) wallsH[0 * 7 + c] = true; // below row 0
    wallsV[0 * 6 + 2] = true; // right of (0,2)
    // cell 10,11 region sits below the wall
    const reg = regionsOf({ cells, wallsV, wallsH });
    expect(reg.mixed).toBe(false);
    expect(reg.scores[0]).toBe(3);
    expect(reg.scores[1]).toBeGreaterThanOrEqual(2);
  });

  it('plays random full games without crashing and always ends scored', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rnd = mulberry32(seed * 97 + 3);
      let s = wgLocal.create('Ana', 'Bo', 0);
      let guard = 0;
      while (s.stage !== 'over' && guard++ < 800) {
        const actor = s.turn;
        if (s.stage === 'placing') {
          const empties: number[] = [];
          s.cells.forEach((v, i) => {
            if (v === 0) empties.push(i);
          });
          s = wgActIdx(s, actor, { type: 'place', cell: empties[Math.floor(rnd() * empties.length)] });
          continue;
        }
        if (s.movedTo !== null) {
          const sides = (['U', 'D', 'L', 'R'] as const).filter((sd) => {
            const [r, c] = [Math.floor(s.movedTo! / 7), s.movedTo! % 7];
            if (sd === 'U') return r > 0 && !s.wallsH[(r - 1) * 7 + c];
            if (sd === 'D') return r < 6 && !s.wallsH[r * 7 + c];
            if (sd === 'L') return c > 0 && !s.wallsV[r * 6 + c - 1];
            return c < 6 && !s.wallsV[r * 6 + c];
          });
          if (!sides.length) break;
          s = wgActIdx(s, actor, { type: 'wall', side: sides[Math.floor(rnd() * sides.length)] });
          continue;
        }
        const options: { from: number; to: number }[] = [];
        s.cells.forEach((v, i) => {
          if (v === actor + 1) for (const to of validDests(s, i)) options.push({ from: i, to });
        });
        if (!options.length) break;
        const pick = options[Math.floor(rnd() * options.length)];
        s = wgActIdx(s, actor, { type: 'move', from: pick.from, to: pick.to });
      }
      expect(s.stage).toBe('over');
      expect(s.result).not.toBeNull();
      expect(s.result!.scores[0] + s.result!.scores[1]).toBeLessThanOrEqual(49);
    }
  });

  it('online: rematch only by host and only after the game', () => {
    const created = wgOnline.create('ROOM', { clientId: 'a', name: 'Ana' }, 0);
    const joined = wgOnline.join(created, { clientId: 'b', name: 'Bo' }, 0);
    expect(joined.state.started).toBe(true);
    expect(wgOnline.join(joined.state, { clientId: 'z', name: 'Zed' }, 0).admit).toBe(false);
    expect(wgOnline.act(joined.state, 'a', { type: 'again' }, 0)).toBe(joined.state);
  });
});

describe('Bagh Chal', () => {
  it('opens with one goat move, then alternates tiger and goat steps', () => {
    const first = bcLocal.create('Ana', 'Bo', 0);
    expect(first.step).toBe('goat');
    expect(first.opening).toBe(true);
    expect(first.turn).toBe(first.first);
    expect(goatMoves(first.boards[1 - first.first]).length).toBe(21); // 25 - 4 tiger corners
    const me = first.turn;
    const s1 = bcActIdx(first, me, { type: 'goat', to: 12 });
    expect(s1.opening).toBe(false);
    expect(s1.turn).toBe(1 - me);
    expect(s1.step).toBe('tiger');
    expect(s1.boards[1 - me].goatsLeft).toBe(19);
    // other player's tiger move on their board first, then goat on the other
    const tiger = tigerMoves(s1.boards[1 - me])[0];
    const s2 = bcActIdx(s1, s1.turn, { type: 'tiger', from: tiger.from, to: tiger.to });
    expect(s2.step).toBe('goat');
    expect(s2.turn).toBe(1 - me);
    const s3 = bcActIdx(s2, s2.turn, { type: 'goat', to: 7 });
    expect(s3.step).toBe('tiger');
    expect(s3.turn).toBe(me);
    // wrong step type rejected
    expect(bcActIdx(s3, me, { type: 'goat', to: 3 })).toBe(s3);
  });

  it('tigers capture by jumping and five captures win that board', () => {
    let s = bcLocal.create('Ana', 'Bo', 0);
    const tOwner = s.turn; // tiger owner of board tOwner is player tOwner
    const board = s.boards[tOwner];
    board.tigers = new Array(25).fill(0);
    board.goats = new Array(25).fill(0);
    board.tigers[0] = 1;
    board.goats[6] = 1; // (1,1) diagonal from (0,0) on the long diagonal
    board.captured = 4;
    board.goatsLeft = 15;
    s.opening = false;
    s.step = 'tiger';
    const moves = tigerMoves(board);
    const jump = moves.find((m) => m.from === 0 && m.to === 12 && m.jump);
    expect(jump).toBeTruthy();
    const after = bcActIdx(s, tOwner, { type: 'tiger', from: 0, to: 12 });
    expect(after.winner).toBe(tOwner);
    expect(after.boards[tOwner].captured).toBe(5);
    expect(after.boards[tOwner].goats[6]).toBe(0);
  });

  it('goats win by leaving the tigers without a legal move', () => {
    let s = bcLocal.create('Ana', 'Bo', 0);
    const tigerP = s.turn;
    const board = s.boards[tigerP];
    board.tigers = new Array(25).fill(0);
    board.goats = new Array(25).fill(0);
    board.tigers[0] = 1; // corner (0,0), neighbours 1 and 5
    board.goats[1] = 1;
    board.goats[5] = 1;
    board.goats[2] = 1; // landing squares of the jumps are covered too
    board.goats[10] = 1;
    board.goats[6] = 1; // the diagonal neighbour is covered as well
    board.goats[12] = 1;
    board.goatsLeft = 8;
    s.opening = false;
    s.step = 'tiger';
    expect(tigerMoves(board).length).toBe(0);
    // a goat placement elsewhere resolves the board: tigers are stuck
    const after = bcActIdx(s, tigerP, { type: 'tiger', from: 0, to: 6 } as never);
    expect(after).toBe(s);
    // simulate a goat move by the same player on their goat board: the stuck board is already at the check in afterMove of tiger... test boardWinner via a fresh goat action instead
    s.step = 'goat';
    const placed = bcActIdx(s, tigerP, { type: 'goat', to: 12 });
    // after a goat move the stuck board (tigerP's tiger board) is checked only if it is the board moved on; boardWinner is checked for the moved board.
    // Direct check: tigers stuck on board tigerP means tigerP loses that board whenever it is evaluated.
    expect(board.goatsLeft).toBe(8);
    // Build a state where the goats move on the board where the *other* player owns tigers and those tigers are stuck:
    const s2 = bcLocal.create('Ana', 'Bo', 0);
    const gooseP = s2.turn; // this player is goats on board 1 - gooseP
    const gBoardIdx = (1 - gooseP) as 0 | 1;
    const gb = s2.boards[gBoardIdx];
    gb.tigers = new Array(25).fill(0);
    gb.goats = new Array(25).fill(0);
    gb.tigers[24] = 1; // corner (4,4): neighbours (3,4)=19, (4,3)=23 and diagonal (3,3)=18
    gb.goats[19] = 1;
    gb.goats[23] = 1;
    gb.goats[18] = 1;
    gb.goats[14] = 1; // jump landing squares covered
    gb.goats[22] = 1;
    gb.goats[12] = 1;
    gb.goatsLeft = 8;
    s2.opening = false;
    s2.step = 'goat';
    const res = bcActIdx(s2, gooseP, { type: 'goat', to: 0 });
    expect(res.winner).toBe(gooseP);
    expect(res.winReason).toMatch(/Tigers have no move/);
    void placed;
  });

  it('random games always end with a winner or a draw', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rnd = mulberry32(seed * 131 + 7);
      let s = bcLocal.create('Ana', 'Bo', 0);
      let guard = 0;
      while (s.winner === null && !s.draw && guard++ < 900) {
        if (s.step === 'tiger') {
          const moves = tigerMoves(s.boards[s.turn]);
          if (!moves.length) break;
          const m = moves[Math.floor(rnd() * moves.length)];
          s = bcActIdx(s, s.turn, { type: 'tiger', from: m.from, to: m.to });
        } else {
          const bIdx = (1 - s.turn) as 0 | 1;
          const moves = goatMoves(s.boards[bIdx]);
          if (!moves.length) break;
          const m = moves[Math.floor(rnd() * moves.length)];
          s = bcActIdx(s, s.turn, m.from === undefined ? { type: 'goat', to: m.to } : { type: 'goat', from: m.from, to: m.to });
        }
      }
      expect(s.winner !== null || s.draw, `seed ${seed} did not end`).toBe(true);
    }
  });

  it('online starts on join and denies a third player', () => {
    const created = bcOnline.create('ROOM', { clientId: 'a', name: 'Ana' }, 0);
    const j = bcOnline.join(created, { clientId: 'b', name: 'Bo' }, 0);
    expect(j.admit).toBe(true);
    expect(j.state.started).toBe(true);
    expect(bcOnline.join(j.state, { clientId: 'c', name: 'Cy' }, 0).admit).toBe(false);
  });
});

describe('Wall Go II', () => {
  it('uses round fixed pieces, square placed pieces, and different move shapes', () => {
    const s = wg2Local.create('Ana', 'Bo', 0);
    expect(s.variant).toBe('two');
    expect(s.isRound[8]).toBe(true);
    expect(s.isRound[12]).toBe(true);
    expect(s.stage).toBe('placing');
    // complete the placement phase: all free pieces are square
    let t = s;
    for (const cell of [24, 26, 28, 30]) t = wgActIdx(t, t.turn, { type: 'place', cell });
    expect(t.stage).toBe('moving');
    expect(t.isRound[24]).toBe(false);
    // round piece at (1,1)=8: can step 1 and then turn 1, never straight on, never stay
    const dests = validDests(t, 8);
    expect(dests).not.toContain(8); // must move
    expect(dests).not.toContain(10); // (1,3) two squares straight is not allowed for round pieces
    expect(dests).toContain(16); // (2,2): one down then one right
    expect(dests).toContain(14); // (2,0): one down then one left
    expect(dests).toContain(7); // one step to (1,0)
    // square piece at (0,0)=0: one or two squares straight, never diagonal
    const sq = validDests(t, 0);
    expect(sq).toContain(1);
    expect(sq).toContain(2);
    expect(sq).not.toContain(8);
    expect(sq).not.toContain(0);
  });
});
