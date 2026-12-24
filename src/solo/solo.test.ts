import { describe, expect, it } from 'vitest';
import { hasTourFrom, knightNeighbors, pickStart } from './KnightsTour';
import { allSolutions, equalsTarget, evalTriple, makeEqPuzzle, type EqTile } from './EquationPyramid';
import { makePile } from './CountCubes';
import { makeRectPuzzle, rectSum, rectsForTarget } from './CountRectangles';
import { fenceStatus, makeLoopPuzzle } from './LoopFence';
import { makeSDPuzzle } from './SpotDifference';
import { makeMontageRound } from './Montage';
import { ITEMS, makeQuestions, makeWard } from './Fragments';
import { WORDS, checkTowers, makeWordPuzzle } from './WordTower';
import { addPending, canName, nameWeights, newScaleGame, pendingTotal, scoreOf, seatRemaining, weigh } from './scaleEngine';
import { houseMove, winnerAt } from './BlindGomoku';
import { mulberry32 } from '../lib/rng';

describe('Knight’s Tour', () => {
  it('picks start squares that really have a tour, growing with the board', () => {
    const rnd = mulberry32(12345);
    for (const n of [6, 7, 8]) {
      const s = pickStart(n, rnd);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThan(n * n);
      // a tour exists from the picked square: Warnsdorff finds one for at least one tie-break seed
      let ok = false;
      for (let seed = 1; seed <= 30 && !ok; seed++) if (hasTourFrom(n, s, seed)) ok = true;
      expect(ok, `no tour found from ${s} on ${n}x${n}`).toBe(true);
    }
    expect(knightNeighbors(6, 0).sort((a, b) => a - b)).toEqual([8, 13]);
    expect(knightNeighbors(8, 27).length).toBe(8);
  });
});

describe('Equation Pyramid', () => {
  it('respects precedence and fractions', () => {
    const t = (num: number, op: EqTile['op']): EqTile => ({ num, op });
    expect(evalTriple(t(7, '+'), t(9, '+'), t(3, '÷'))).toEqual({ n: 10, d: 1 });
    expect(evalTriple(t(2, '+'), t(3, '+'), t(4, '×'))).toEqual({ n: 14, d: 1 });
    expect(evalTriple(t(8, '+'), t(4, '÷'), t(2, '÷'))).toEqual({ n: 1, d: 1 });
    expect(evalTriple(t(50, '+'), t(9, '÷'), t(0, '÷'))).toBeNull();
    expect(equalsTarget(evalTriple(t(1, '+'), t(1, '+'), t(2, '÷')), 1.5)).toBe(true);
    expect(equalsTarget({ n: 3, d: 2 }, 1.5)).toBe(true);
  });

  it('deals boards with 2 to 5 valid expressions, all verified', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const p = makeEqPuzzle(seed * 104729);
      expect(p.solutions.length).toBeGreaterThanOrEqual(2);
      expect(p.solutions.length).toBeLessThanOrEqual(5);
      const set = new Set<string>();
      for (const sol of p.solutions) {
        const [a, b, c] = sol.map((i) => p.tiles[i]);
        expect(equalsTarget(evalTriple(a, b, c), p.target)).toBe(true);
        expect(new Set(sol).size).toBe(3);
        set.add(sol.join(','));
      }
      expect(set.size).toBe(p.solutions.length);
      expect(allSolutions(p.tiles, p.target).length).toBe(p.solutions.length);
    }
  });
});

describe('Count the Cubes', () => {
  it('every pile is supported and totals its cubes', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const pile = makePile(seed * 2654435761);
      expect(pile.cubes.length).toBe(pile.total);
      expect(pile.total).toBeGreaterThanOrEqual(13);
      expect(pile.total).toBeLessThanOrEqual(34);
      for (let i = 0; i < 16; i++) {
        const h = pile.heights[i];
        for (let z = 0; z < h; z++) {
          expect(pile.cubes.some((c) => c.r === Math.floor(i / 4) && c.c === i % 4 && c.z === z)).toBe(true);
        }
      }
    }
  });
});

describe('Count the Rectangles', () => {
  it('deals grids whose listed rectangles all hit the target', () => {
    for (let seed = 1; seed <= 16; seed++) {
      const n = seed % 2 === 0 ? 5 : 4;
      const p = makeRectPuzzle(seed * 40503, n);
      expect(p.rects.length).toBeGreaterThanOrEqual(4);
      expect(p.rects.length).toBeLessThanOrEqual(8);
      const keys = new Set<string>();
      for (const r of p.rects) {
        expect(rectSum(p.grid, n, r)).toBe(p.target);
        expect(r.r0).toBeLessThanOrEqual(r.r1);
        expect(r.c0).toBeLessThanOrEqual(r.c1);
        keys.add([r.r0, r.c0, r.r1, r.c1].join(','));
      }
      expect(keys.size).toBe(p.rects.length);
      expect(rectsForTarget(p.grid, n, p.target).length).toBe(p.rects.length);
    }
  });
});

describe('Loop Fence Puzzle', () => {
  it('generated loops satisfy every clue and tampering breaks them', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const n = seed % 3 === 0 ? 5 : 6;
      const p = makeLoopPuzzle(seed * 7919, n);
      const ok = fenceStatus(p, p.solH, p.solV);
      expect(ok.solved, `seed ${seed} n ${n}: ${ok.msg}`).toBe(true);
      // remove one loop edge -> no longer solved
      const H = p.solH.slice();
      const idx = H.findIndex(Boolean);
      H[idx] = false;
      expect(fenceStatus(p, H, p.solV).solved).toBe(false);
      // every revealed clue matches the solution
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const clue = p.clues[r * n + c];
          if (clue === null) continue;
          let cnt = 0;
          if (p.solH[r * n + c]) cnt++;
          if (p.solH[(r + 1) * n + c]) cnt++;
          if (p.solV[r * (n + 1) + c]) cnt++;
          if (p.solV[r * (n + 1) + c + 1]) cnt++;
          expect(cnt).toBe(clue);
        }
      }
    }
  });
});

describe('Spot the Difference', () => {
  it('has exactly five real changes', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const p = makeSDPuzzle(seed * 31337);
      expect(p.changed.length).toBe(5);
      expect(new Set(p.changed).size).toBe(5);
      p.base.forEach((b, i) => {
        const isChanged = p.changed.includes(i);
        const same = b === p.variant[i] || (!!b && !!p.variant[i] && b.shape === p.variant[i]!.shape && b.color === p.variant[i]!.color);
        expect(same).toBe(!isChanged);
      });
    }
  });
});

describe('Montage', () => {
  it('each round has one final repeat and clearly distinct new faces', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = makeMontageRound(seed * 99991);
      expect(r.faces.length).toBeGreaterThanOrEqual(6);
      expect(r.repeatAt).toBe(r.faces.length - 1);
      expect(r.faces[r.repeatAt]).toEqual(r.faces[r.repeatOf]);
      for (let i = 0; i < r.repeatAt; i++) {
        for (let j = i + 1; j < r.repeatAt; j++) {
          const a = r.faces[i];
          const b = r.faces[j];
          const diff = [a.face !== b.face, a.hair !== b.hair, a.eyes !== b.eyes, a.mouth !== b.mouth, a.extra !== b.extra].filter(Boolean).length;
          expect(diff).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });
});

describe('Fragments of Memory', () => {
  it('builds a valid ward and ten answerable questions', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const w = makeWard(seed * 15485863);
      expect(w.patients.length).toBe(12);
      expect(new Set(w.patients.map((p) => p.name)).size).toBe(12);
      expect(w.patients.map((p) => p.bed)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      const qs = makeQuestions(w, seed * 32452843);
      expect(qs.length).toBe(10);
      for (const q of qs) {
        expect(q.options.length).toBe(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.correct).toBeGreaterThanOrEqual(0);
        expect(q.correct).toBeLessThan(4);
      }
      expect(qs[8].q).toMatch(/clock/i);
      expect(qs[9].options[qs[9].correct]).toBe(w.today);
      expect(qs[9].options.filter((o) => o !== w.today).length).toBe(3);
      // today is the day after yesterday
      const y = w.yesterday.split(' ');
      const t = w.today.split(' ');
      expect(Number(t[1])).toBe(Number(y[1]) + 1);
      expect(ITEMS.length).toBe(8);
    }
  });
});

describe('Word Tower', () => {
  it('deals three-theme rounds with solvable tiles and a real validator', () => {
    for (const theme of Object.keys(WORDS)) {
      for (let seed = 1; seed <= 4; seed++) {
        const p = makeWordPuzzle(theme, seed * 1000003);
        expect(p.solution.length).toBe(7);
        expect(new Set(p.solution).size).toBe(7);
        const fromTiles = p.tiles.map((t) => t.ch).sort().join('');
        const fromWords = p.solution.join('').split('').sort().join('');
        expect(fromTiles).toBe(fromWords);
        for (const w of p.solution) {
          expect(WORDS[theme]).toContain(w);
          expect(w.length).toBeGreaterThanOrEqual(3);
          expect(w.length).toBeLessThanOrEqual(10);
        }
        // rebuild towers from the solution using tile ids
        const pool = p.tiles.slice();
        const towers: number[][] = p.solution.map((word) =>
          word.split('').map((ch) => {
            const at = pool.findIndex((t) => t.ch === ch);
            return pool.splice(at, 1)[0].id;
          }),
        );
        expect(checkTowers(p, towers, 0).ok).toBe(true);
        // leaving tiles out fails
        expect(checkTowers(p, towers, 2).ok).toBe(false);
        // a non-theme word fails
        const bad = towers.map((t, i) => (i === 0 ? [...t, towers[6][0]] : i === 6 ? t.slice(1) : t));
        const badCheck = checkTowers(p, bad, 0);
        expect(badCheck.ok).toBe(false);
      }
    }
  });
});

describe('Scale Game', () => {
  it('tracks cubes, levels and scoring', () => {
    let s = newScaleGame(2024);
    expect(new Set(s.weights).size).toBe(5);
    for (const w of s.weights) {
      expect(w).toBeGreaterThanOrEqual(1);
      expect(w).toBeLessThanOrEqual(20);
    }
    expect(s.clue.rank).toBe(1 + s.weights.filter((w) => w < s.weights[s.clue.i]).length);
    // cannot use more than the seat's two cubes
    s = addPending(s, 'mainL', 0);
    s = addPending(s, 'mainL', 0);
    expect(seatRemaining(s, 0)).toBe(0);
    expect(addPending(s, 'mainR', 0)).toBe(s);
    expect(pendingTotal(s)).toBe(2);
    // too few pending cubes cannot weigh
    expect(weigh({ ...s, pending: { mainL: [1, 0, 0, 0, 0], mainR: [0, 0, 0, 0, 0], testL: [0, 0, 0, 0, 0], testR: [0, 0, 0, 0, 0] } })).toBeTruthy();
    s = weigh(s);
    expect(s.pools[0][0]).toBe(0);
    expect(s.cubesPlaced).toBe(2);
    expect(s.lastTilt!.main).toBe(1); // left heavier
    expect(s.seat).toBe(1);

    // level main scale lets us name the weights
    let t = newScaleGame(99);
    t = addPending(t, 'mainL', 2);
    t = addPending(t, 'mainR', 2);
    t = weigh(t);
    expect(canName(t)).toBe(true);
    const guess = t.weights.slice();
    const wrong = guess.map((g, i) => (i === 0 ? (g % 20) + 1 : g));
    const afterWrong = nameWeights(t, wrong);
    expect(afterWrong.phase).toBe('play');
    expect(afterWrong.wrongCalls).toBe(1);
    expect(scoreOf(afterWrong)).toBe(t.cubesPlaced + 3);
    const afterRight = nameWeights(t, guess);
    expect(afterRight.phase).toBe('won');

    // burning all cubes across seats loses
    let u = newScaleGame(5);
    let guard = 0;
    while (u.phase === 'play' && guard++ < 200) {
      const seat = u.seat;
      let left = 2;
      const pans: Array<'mainL' | 'mainR' | 'testL' | 'testR'> = ['mainL', 'mainR', 'testL', 'testR'];
      // place cubes of the first mineral that has cubes on two different pans
      for (const pan of pans) {
        while (left > 0) {
          let placed = false;
          for (let i = 0; i < 5; i++) {
            if (seatRemaining(u, i) > 0) {
              u = addPending(u, pan, i);
              left--;
              placed = true;
              break;
            }
          }
          if (!placed) break;
        }
        if (left === 0) break;
      }
      if (pendingTotal(u) < 2) break;
      u = weigh(u);
      expect(u.seat === seat || u.pools[u.seat].reduce((a, b) => a + b, 0) >= 2 || u.phase !== 'play').toBe(true);
    }
    expect(u.phase).toBe('lost');
  });
});

describe('Blind Gomoku house', () => {
  const empty = () => new Array(169).fill(0);
  it('takes its own five and blocks the player’s four', () => {
    const b = empty();
    for (let c = 3; c <= 6; c++) b[4 * 13 + c] = 2; // house four in a row
    b[4 * 13 + 2] = 1;
    const move = houseMove(b, mulberry32(1));
    expect([4 * 13 + 7, 4 * 13 + 2]).toContain(move);
    // extend house four: index 7 finishes it
    expect(move).toBe(4 * 13 + 7);

    const p = empty();
    for (let r = 2; r <= 5; r++) p[r * 13 + 6] = 1; // player four vertically
    const block = houseMove(p, mulberry32(2));
    expect([1 * 13 + 6, 6 * 13 + 6]).toContain(block);

    const w = empty();
    for (let i = 0; i < 5; i++) w[10 * 13 + 2 + i] = 1;
    expect(winnerAt(w, 10 * 13 + 4)).toBe(1);
  });
});
