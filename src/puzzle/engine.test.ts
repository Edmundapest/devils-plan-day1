import { describe, expect, it } from 'vitest';
import { BOARD, BOARD_CELLS, cellsAt, orientationsOf } from './polyomino';
import { SHOW_SPECS, buildPuzzles, generatePuzzle, verifyPuzzle, QUICK_INDICES } from './generator';
import {
  actPuzzle,
  createLocalPuzzle,
  createPuzzleState,
  joinPuzzle,
  leavePuzzle,
  lockMsFor,
  makePuzzleView,
  tickPuzzle,
  type PState,
} from './engine';

const T0 = 1_700_000_000_000;

function isConnected(cells: boolean[]): boolean {
  const start = cells.findIndex(Boolean);
  if (start < 0) return false;
  const seen = new Set<number>([start]);
  const stack = [start];
  let total = 0;
  for (const c of cells) if (c) total++;
  while (stack.length) {
    const cur = stack.pop()!;
    const r = Math.floor(cur / BOARD);
    const c = cur % BOARD;
    const nbrs = [
      r > 0 ? cur - BOARD : -1,
      r < BOARD - 1 ? cur + BOARD : -1,
      c > 0 ? cur - 1 : -1,
      c < BOARD - 1 ? cur + 1 : -1,
    ];
    for (const n of nbrs) {
      if (n >= 0 && cells[n] && !seen.has(n)) {
        seen.add(n);
        stack.push(n);
      }
    }
  }
  return seen.size === total;
}

function solvePuzzle(s: PState, at: number): PState {
  const puz = s.puzzles[s.puzzleIndex];
  let cur = s;
  for (const sol of puz.solution) {
    const next = actPuzzle(cur, cur.hostId, { type: 'place', piece: sol.piece, orient: sol.orient, anchor: sol.anchor }, at);
    expect(next, `place piece ${sol.piece}`).not.toBe(cur);
    cur = next;
  }
  return cur;
}

describe('puzzle generator', () => {
  it('generates solvable, connected silhouettes for the ten show puzzles across seeds', () => {
    const t0 = Date.now();
    for (let seed = 1; seed <= 12; seed++) {
      const puzzles = buildPuzzles(10, seed * 7919);
      expect(puzzles.length).toBe(10);
      puzzles.forEach((p, i) => {
        expect(verifyPuzzle(p), `seed ${seed} puzzle ${i + 1}`).toBe(true);
        expect(p.pieces.length).toBe(SHOW_SPECS[i].length);
        expect(isConnected(p.cells)).toBe(true);
        const count = p.cells.filter(Boolean).length;
        expect(count).toBe(SHOW_SPECS[i].reduce((a, b) => a + b, 0));
        // every piece size in the tray matches the spec
        const traySizes = p.pieces
          .map((pc) => orientationsOf(pc.shape)[0].cells.length)
          .sort((a, b) => a - b);
        expect(traySizes).toEqual(SHOW_SPECS[i].slice().sort((a, b) => a - b));
      });
    }
    const elapsed = Date.now() - t0;
    expect(elapsed).toBeLessThan(4000);
  });

  it('generates five-puzzle quick sets', () => {
    const quick = buildPuzzles(5, 424242);
    expect(quick.length).toBe(5);
    quick.forEach((p, i) => {
      expect(verifyPuzzle(p)).toBe(true);
      expect(p.pieces.length).toBe(SHOW_SPECS[QUICK_INDICES[i]].length);
    });
  });

  it('orientation tables contain unique cells within the board', () => {
    for (const shape of ['I3', 'L3', 'T4', 'S4', 'F5', 'X5', 'W5']) {
      for (const o of orientationsOf(shape)) {
        for (const anchor of [0, 5, 7, 14, 35]) {
          const cells = cellsAt(o, anchor);
          if (!cells) continue;
          expect(new Set(cells).size).toBe(cells.length);
          for (const c of cells) {
            expect(c).toBeGreaterThanOrEqual(0);
            expect(c).toBeLessThan(BOARD_CELLS);
          }
        }
      }
    }
  });
});

describe('solo match', () => {
  it('runs ten puzzles, awards pieces and the ₩50,000,000 prize, and tracks the clock', () => {
    let s = createLocalPuzzle('Ana', 'solo', T0);
    s = actPuzzle(s, 'local-host', { type: 'start' }, T0);
    expect(s.phase).toBe('countdown');
    let now = T0 + 3000;
    s = tickPuzzle(s, now);
    expect(s.phase).toBe('solving');
    expect(s.puzzleEndsAt).toBe(now + 180000);

    for (let i = 0; i < 10; i++) {
      expect(s.phase).toBe('solving');
      now += 20000; // 20s per puzzle
      s = solvePuzzle(s, now);
      expect(s.phase).toBe('solved');
      expect(s.solvedInfo?.timeLeftMs).toBe(160000);
      // freeze while solved
      const frozen = tickPuzzle(s, now + 1000);
      expect(frozen.phase).toBe('solved');
      now = s.nextAt;
      s = tickPuzzle(s, now); // -> countdown for next / ended after last
      if (i < 9) {
        expect(s.phase).toBe('countdown');
        now = s.countdownEndsAt;
        s = tickPuzzle(s, now);
      }
    }
    expect(s.phase).toBe('ended');
    expect(s.results?.success).toBe(true);
    expect(s.results?.prize).toBe(50_000_000);
    expect(s.results?.totalTimeLeftMs).toBe(1_600_000);
    expect(s.results?.puzzleTimes.length).toBe(10);
    expect(s.results?.seats[0].solved).toBe(10);
    expect(s.results?.seats[0].pieces).toBe(9);
  });

  it('rejects overlapping, off-shape and out-of-board placements', () => {
    let s = createLocalPuzzle('Ana', 'solo', T0);
    s = actPuzzle(s, 'local-host', { type: 'start' }, T0);
    let now = T0 + 3000;
    s = tickPuzzle(s, now);
    const puz = s.puzzles[0];
    const first = puz.solution[0];
    const second = puz.solution[1];
    // valid first placement
    const a = actPuzzle(s, 'local-host', { type: 'place', piece: first.piece, orient: first.orient, anchor: first.anchor }, now);
    expect(a).not.toBe(s);
    // another piece dropped on the same anchor cell must overlap and be rejected
    const otherPiece = (first.piece + 1) % puz.pieces.length;
    const overlap = actPuzzle(a, 'local-host', { type: 'place', piece: otherPiece, orient: 0, anchor: first.anchor }, now);
    expect(overlap).toBe(a);
    // lifting the placed piece works, and the same placement twice is a no-op
    const same = actPuzzle(a, 'local-host', { type: 'place', piece: first.piece, orient: first.orient, anchor: first.anchor }, now);
    expect(same).toBe(a);
    const lifted = actPuzzle(a, 'local-host', { type: 'lift', piece: first.piece }, now);
    expect(lifted.placements[first.piece]).toBe(null);
    // an anchor in empty space outside the silhouette is rejected
    const bad = actPuzzle(lifted, 'local-host', { type: 'place', piece: first.piece, orient: 0, anchor: 0 }, now);
    if (!puz.cells[0]) expect(bad).toBe(lifted);
    // the shape is empty again and the puzzle is still running
    expect(lifted.phase).toBe('solving');
    expect(lifted.placements.every((p) => p === null)).toBe(true);
  });

  it('fails the match when the three minutes run out', () => {
    let s = createLocalPuzzle('Ana', 'solo', T0);
    s = actPuzzle(s, 'local-host', { type: 'start' }, T0);
    s = tickPuzzle(s, T0 + 3000);
    // solve one puzzle, then let the second time out
    s = solvePuzzle(s, T0 + 10000);
    let now = s.nextAt;
    s = tickPuzzle(s, now);
    now = s.countdownEndsAt;
    s = tickPuzzle(s, now);
    expect(s.phase).toBe('solving');
    s = tickPuzzle(s, s.puzzleEndsAt);
    expect(s.phase).toBe('failed');
    expect(s.results?.success).toBe(false);
    expect(s.results?.failedAt).toBe(2);
    expect(s.results?.totalTimeLeftMs).toBe(173000);
    s = tickPuzzle(s, s.nextAt);
    expect(s.phase).toBe('ended');
  });

  it('quick match has no prize', () => {
    let s = createLocalPuzzle('Ana', 'solo', T0);
    s = actPuzzle(s, 'local-host', { type: 'setTotal', total: 5 }, T0);
    s = actPuzzle(s, 'local-host', { type: 'start' }, T0);
    let now = T0 + 3000;
    s = tickPuzzle(s, now);
    for (let i = 0; i < 5; i++) {
      now += 1000;
      s = solvePuzzle(s, now);
      now = s.nextAt;
      s = tickPuzzle(s, now);
      if (i < 4) s = tickPuzzle(s, s.countdownEndsAt);
    }
    expect(s.phase).toBe('ended');
    expect(s.results?.success).toBe(true);
    expect(s.results?.prize).toBe(0);
  });
});

describe('turn rotation', () => {
  it('local pass-around: expires into a paused handoff, then resumes', () => {
    let s = createLocalPuzzle('Ana', 'local', T0);
    // add second local player
    s = actPuzzle(s, 'local-host', { type: 'addLocal', name: 'Bo' }, T0);
    s = actPuzzle(s, 'local-host', { type: 'setTurnMs', turnMs: 6000 }, T0);
    s = actPuzzle(s, 'local-host', { type: 'start' }, T0 + 100);
    const start = s.countdownEndsAt;
    s = tickPuzzle(s, start);
    expect(s.phase).toBe('solving');
    expect(s.activeSeat).toBe(0);
    expect(s.turnEndsAt).toBe(start + 6000);
    const lock = lockMsFor(6000);
    expect(lock).toBe(1500);

    const sol = s.puzzles[0].solution[0];
    // not the active player's seat id
    const bo = s.players[1].id;
    expect(actPuzzle(s, bo, { type: 'place', piece: sol.piece, orient: sol.orient, anchor: sol.anchor }, start + 500)).toBe(s);
    // in the lock window the active player is frozen out
    expect(actPuzzle(s, 'local-host', { type: 'place', piece: sol.piece, orient: sol.orient, anchor: sol.anchor }, start + 5000)).toBe(s);
    // before the lock window it works
    const ok = actPuzzle(s, 'local-host', { type: 'place', piece: sol.piece, orient: sol.orient, anchor: sol.anchor }, start + 2000);
    expect(ok.placements[sol.piece]).not.toBe(null);

    // turn expires -> handoff, clock paused
    const beforeRemaining = s.puzzleEndsAt - (start + 6000);
    const h = tickPuzzle(ok, start + 6000);
    expect(h.phase).toBe('handoff');
    expect(h.activeSeat).toBe(1);
    expect(h.puzzleEndsAt).toBe(0);
    expect(h.pausedRemainingMs).toBe(beforeRemaining);
    // stays paused
    expect(tickPuzzle(h, start + 9000)).toBe(h);
    // non-host cannot resume; host can
    expect(actPuzzle(h, bo, { type: 'resumeTurn' }, start + 9500)).toBe(h);
    const r = actPuzzle(h, 'local-host', { type: 'resumeTurn' }, start + 10000);
    expect(r.phase).toBe('solving');
    expect(r.turnEndsAt).toBe(start + 16000);
    expect(r.puzzleEndsAt).toBe(start + 10000 + beforeRemaining);
  });

  it('online: turns rotate automatically, skip disconnected seats, and reject out-of-turn moves', () => {
    let s = createPuzzleState('ROOM', { clientId: 'a', name: 'Ana' }, 'online', T0);
    s = joinPuzzle(s, { clientId: 'b', name: 'Bo' }, T0).state;
    s = joinPuzzle(s, { clientId: 'c', name: 'Cy' }, T0).state;
    s = actPuzzle(s, 'a', { type: 'setTurnMs', turnMs: 6000 }, T0);
    s = actPuzzle(s, 'a', { type: 'start' }, T0);
    let now = s.countdownEndsAt + 0;
    s = tickPuzzle(s, now);
    expect(s.activeSeat).toBe(0);
    // turn 1 expires
    now = s.turnEndsAt;
    s = tickPuzzle(s, now);
    expect(s.activeSeat).toBe(1);
    expect(s.turnEndsAt).toBe(now + 6000);
    // Bo disconnects: next expiry skips Bo
    s = leavePuzzle(s, 'b', now + 10);
    now = s.turnEndsAt;
    s = tickPuzzle(s, now);
    expect(s.activeSeat).toBe(2);
    // Cy's turn works; then wraps to Ana
    const sol = s.puzzles[0].solution[0];
    const placed = actPuzzle(s, 'c', { type: 'place', piece: sol.piece, orient: sol.orient, anchor: sol.anchor }, now + 1000);
    expect(placed).not.toBe(s);
    // wrong player is rejected
    expect(actPuzzle(s, 'a', { type: 'place', piece: sol.piece, orient: sol.orient, anchor: sol.anchor }, now + 1000)).toBe(s);
    now = s.turnEndsAt;
    s = tickPuzzle(s, now);
    expect(s.activeSeat).toBe(0);
    // Bo reconnects -> back in the rotation
    s = joinPuzzle(s, { clientId: 'b', name: 'Bo' }, now).state;
    now = s.turnEndsAt;
    s = tickPuzzle(s, now);
    expect(s.activeSeat).toBe(1);
  });

  it('disconnecting the active player moves the turn on at the next tick', () => {
    let s = createPuzzleState('ROOM', { clientId: 'a', name: 'Ana' }, 'online', T0);
    s = joinPuzzle(s, { clientId: 'b', name: 'Bo' }, T0).state;
    s = actPuzzle(s, 'a', { type: 'start' }, T0);
    s = tickPuzzle(s, s.countdownEndsAt);
    s = leavePuzzle(s, 'a', s.countdownEndsAt + 10);
    const t = tickPuzzle(s, s.countdownEndsAt + 200);
    expect(t.activeSeat).toBe(1);
    expect(t.turnEndsAt).toBe(s.countdownEndsAt + 200 + s.settings.turnMs);
  });

  it('online rooms need two players to start', () => {
    let s = createPuzzleState('ROOM', { clientId: 'a', name: 'Ana' }, 'online', T0);
    expect(actPuzzle(s, 'a', { type: 'start' }, T0)).toBe(s);
    s = joinPuzzle(s, { clientId: 'b', name: 'Bo' }, T0).state;
    expect(actPuzzle(s, 'a', { type: 'start' }, T0).phase).toBe('countdown');
    // non-host cannot start or change settings
    expect(actPuzzle(s, 'b', { type: 'setTotal', total: 5 }, T0)).toBe(s);
  });

  it('builds a view with a running fill count', () => {
    let s = createLocalPuzzle('Ana', 'solo', T0);
    s = actPuzzle(s, 'local-host', { type: 'start' }, T0);
    s = tickPuzzle(s, s.countdownEndsAt);
    const sol = s.puzzles[0].solution[0];
    const v0 = makePuzzleView(s, 'local-host', { code: 'LOCAL', game: 'puzzle' }, T0);
    s = actPuzzle(s, 'local-host', { type: 'place', piece: sol.piece, orient: sol.orient, anchor: sol.anchor }, T0 + 100);
    const v1 = makePuzzleView(s, 'local-host', { code: 'LOCAL', game: 'puzzle' }, T0 + 100);
    expect(v1.filledCount).toBeGreaterThan(v0.filledCount);
    expect(v1.puzzle?.cellCount).toBe(s.puzzles[0].cells.filter(Boolean).length);
    expect(v1.turnsOn).toBe(false);
  });
});

describe('puzzle room hygiene', () => {
  it('de-duplicates names, kicks in the lobby, reseats, and deals again', () => {
    let s = createPuzzleState('ROOM', { clientId: 'a', name: 'Ana' }, 'online', T0);
    const j1 = joinPuzzle(s, { clientId: 'b', name: 'bo' }, T0);
    expect(j1.state.players[1].name).toBe('bo');
    s = joinPuzzle(j1.state, { clientId: 'c', name: 'Bo' }, T0).state;
    expect(s.players[2].name).toBe('Bo 2');
    s = actPuzzle(s, 'a', { type: 'kick', id: 'c' }, T0);
    expect(s).not.toBe(j1.state);
    expect(s.players.map((p) => p.id)).toEqual(['a', 'b']);
    expect(s.players.map((p) => p.seat)).toEqual([0, 1]);
    // non-host kick is ignored
    expect(actPuzzle(s, 'c', { type: 'kick', id: 'b' }, T0)).toBe(s);

    s = actPuzzle(s, 'a', { type: 'start' }, T0 + 10);
    s = tickPuzzle(s, s.countdownEndsAt);
    const sol = s.puzzles[0].solution[0];
    s = actPuzzle(s, 'a', { type: 'place', piece: sol.piece, orient: sol.orient, anchor: sol.anchor }, s.countdownEndsAt + 100);
    // solve the rest to end the match quickly
    let now = s.countdownEndsAt + 200;
    for (const step of s.puzzles[0].solution.slice(1)) {
      s = actPuzzle(s, 'a', { type: 'place', piece: step.piece, orient: step.orient, anchor: step.anchor }, now += 50);
    }
    expect(s.phase).toBe('solved');
    // jump to the end of the whole match by timeout on the next puzzle
    s = tickPuzzle(s, s.nextAt);
    s = tickPuzzle(s, s.countdownEndsAt);
    expect(s.phase).toBe('solving');
    s = tickPuzzle(s, s.puzzleEndsAt);
    expect(s.phase).toBe('failed');
    s = tickPuzzle(s, s.nextAt);
    expect(s.phase).toBe('ended');
    const again = actPuzzle(s, 'a', { type: 'again' }, now + 99999);
    expect(again.phase).toBe('lobby');
    expect(again.players.every((p) => p.solved === 0)).toBe(true);
    expect(again.results).toBe(null);
    expect(again.puzzles.length).toBe(0);
  });
});
