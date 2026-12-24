import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/rng';
import { contactValue, countSecretSolutions, makeSecretCase } from './s1a';
import { HEX_CELLS, HEX_LINES, makeHexRound } from './s1a';
import { zooScore } from './s1a';
import { largestSquare } from './s1b';
import { evalHL } from './s1b';
import { fourWinner } from './s1b';
import { ccDist } from './s2a';
import { roResolve } from './s2a';
import { unknownMoves } from './s2a';
import { taResolve } from './s2a';
import { pokerKey, bestKey, cmpKey, keyName } from './s2b';
import { diceKey, rankKey, tdApplyPrediction } from './s2b';
import { bmSow, bmScoreFor, bmFinal } from './s2c';
import { qtGenRow, qtValidRow, qtAsk } from './s2c';
import { heavy13Place } from './s3a';
import { makeSecretCodeRound } from './s3b';
import { gradationValid, randomGradationCups, pgRunFive, cjDests, tlFeedback, makeTrafficFormula } from './s3d';
import { makeTowerPuzzle, teValue } from './s3c';
import { gemBaseScore } from './s3b';
import { abBingos } from './s3c';
import { flagKey } from './s3c';
import { generatePuzzle, verifyPuzzle } from '../../puzzle/generator';

describe('Season 1 helpers', () => {
  it('Secret Number contacts and unique cases', () => {
    expect(contactValue(0, 17, 28)).toBe(45);
    expect(contactValue(1, 7, 8)).toBe(6);
    expect(contactValue(2, 12, 37)).toBe(3);
    expect(contactValue(3, 8, 12)).toBe(1); // 9,10,11 → one zero
    for (let seed = 1; seed <= 6; seed++) {
      const c = makeSecretCase(seed * 7919);
      expect(new Set(c.numbers).size).toBe(4);
      expect(countSecretSolutions(c.contacts, 2)).toBe(1);
    }
  });
  it('Hexagon board has 19 cells and 27 straight lines of three', () => {
    expect(HEX_CELLS.length).toBe(19);
    expect(HEX_LINES.length).toBe(27);
    for (const l of HEX_LINES) expect(new Set(l).size).toBe(3);
    const r = mulberry32(5);
    const round = makeHexRound(r);
    const hits = HEX_LINES.filter((l) => l.reduce((s, i) => s + round.nums[i], 0) === round.target);
    expect(hits.length).toBeGreaterThanOrEqual(2);
  });
  it('Zoo scoring counts wish matches and the condition', () => {
    const grid = [0, 0, 1, -1, -1, 2, 2, -1, -1, -1, 3, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1];
    // two lions, one monkey, two zebra, one panda
    const pat = { wish: [0, 0, 1], x: 0, y: 1 };
    expect(zooScore(grid, pat)).toBe(2 * 2 + 2 * 1 + 4); // wish 2 lions + 1 monkey, lions(2) > monkeys(1)
    expect(zooScore(grid, { wish: [4, 4, 4], x: 1, y: 0 })).toBe(0);
  });
  it('Laying Grass largest square', () => {
    const o = new Array(49).fill(-1);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 7 + c] = 0;
    expect(largestSquare(o, 0)).toBe(3);
    expect(largestSquare(o, 1)).toBe(0);
  });
  it('Equation High-Low evaluation', () => {
    expect(evalHL(6, false, 0, 4, false)).toBe(10);
    expect(evalHL(9, true, 2, 2, false)).toBe(6);
    expect(evalHL(5, false, 3, 0, false)).toBeNull();
    expect(evalHL(4, true, 3, 2, false)).toBe(1);
  });
  it('Four in a row sees three on top in a line', () => {
    const st: number[][] = Array.from({ length: 16 }, () => []);
    st[0] = [1, 0];
    st[1] = [2, 0];
    st[2] = [0];
    expect(fourWinner(st)).toBe(0);
    st[2] = [1];
    expect(fourWinner(st)).toBeNull();
    st[2] = [2];
    expect(fourWinner(st)).toBeNull();
  });
});

describe('Season 2 helpers', () => {
  it('Crooked Cops grid distances', () => {
    expect(ccDist(0, 0)).toBe(0);
    expect(ccDist(0, 5)).toBe(5);
    expect(ccDist(0, 18)).toBe(3); // (3,0) is three steps down
  });
  it('Remove One cancellation', () => {
    expect(roResolve([3, 3, 2, 5, 2, 7])).toEqual({ winner: 3, value: 5 });
    expect(roResolve([1, 1, 2, 2, 3, 3])).toEqual({ winner: null, value: 0 });
    expect(roResolve([4, 2, 2, 5, 6, 7])).toEqual({ winner: 0, value: 4 });
  });
  it('Unknown movement rules switch on by round', () => {
    const cells = [0, 1, 2, 3, 4, 1, 0, 1, 2, 3, 2, 1, -1, 1, 2, 3, 2, 1, 0, 1, 4, 3, 2, 1, 0];
    // from centre (12) colour 1 in round 1: orthogonal neighbours 7 and 11, 13 and 17 are colours 1/1/1/1? (1,2)=7=1,(2,1)=11=1,(3,2)=17=1,(2,3)=13=1
    expect(unknownMoves(cells, 12, 1, 1).length).toBe(4);
    // from corner (0) colour 1 round 1: (1,0)=5=1, (0,1)=1=1 → 2; round 3 adds diagonal (1,1)=6=0 → no; colour 0 adds diagonal (1,1)=6=0 in round 3
    expect(unknownMoves(cells, 0, 1, 1).sort()).toEqual([1, 5]);
    expect(unknownMoves(cells, 0, 0, 3)).toContain(6);
    // no legal match: round 5 lets you step anywhere adjacent
    const lonely = new Array(25).fill(4);
    lonely[0] = 0;
    lonely[1] = 1;
    lonely[5] = 2;
    expect(unknownMoves(lonely, 0, 3, 1)).toEqual([]);
    expect(unknownMoves(lonely, 0, 3, 5).sort()).toEqual([1, 5]);
    // the centre counts as any colour from round 7 (as a destination)
    const c2 = new Array(25).fill(4);
    c2[12] = 0;
    expect(unknownMoves(c2, 7, 1, 7)).toContain(12);
    expect(unknownMoves(c2, 7, 1, 4)).not.toContain(12);
  });
  it('Time Auction ties void the auction', () => {
    expect(taResolve([10, 20, 20, 0, 30])).toEqual({ winner: 4, voided: false, top: 30 });
    expect(taResolve([10, 20, 20, 0, 0])).toEqual({ winner: null, voided: true, top: 20 });
    expect(taResolve([0, 0, 0, 0, 0])).toEqual({ winner: null, voided: false, top: 0 });
  });
  it('Poker keys rank hands correctly', () => {
    const quad = bestKey([7, 7, 7, 7, 2, 3]);
    expect(quad[0]).toBe(7);
    const full = bestKey([9, 9, 9, 4, 4, 2]);
    expect(full[0]).toBe(6);
    const straight = bestKey([6, 5, 4, 3, 2, 10]);
    expect(straight[0]).toBe(5);
    const pair = bestKey([6, 6, 9, 4, 2, 1]);
    expect(pair[0]).toBe(2);
    expect(cmpKey(quad, full)).toBeGreaterThan(0);
    expect(cmpKey(full, straight)).toBeGreaterThan(0);
    expect(keyName(quad)).toContain('four of a kind');
    expect(pokerKey([1, 2, 3, 4, 5])[0]).toBe(5);
  });
  it('Triple Dice ranking and predictions', () => {
    expect(diceKey([4, 4, 4])[0]).toBe(4);
    expect(diceKey([5, 6, 1])[0]).toBe(1); // 6-1 does not join
    expect(diceKey([3, 4, 5])[0]).toBe(3);
    expect(diceKey([6, 6, 2])[0]).toBe(2);
    const pts = rankKey([diceKey([4, 4, 4]), diceKey([3, 4, 5]), diceKey([6, 6, 2]), diceKey([6, 5, 2])]);
    expect(pts).toEqual([6, 3, 1, 0]);
    const tied = rankKey([diceKey([5, 5, 5]), diceKey([5, 5, 5]), diceKey([1, 2, 3]), diceKey([2, 2, 2])].map((k, i) => (i === 2 ? diceKey([2, 1, 3]) : k)));
    expect(tied[0]).toBeCloseTo(4.5);
    expect(tied[1]).toBeCloseTo(4.5);
    expect(tdApplyPrediction(0, 0)).toBe(40);
    expect(tdApplyPrediction(8, 2)).toBe(16);
    expect(tdApplyPrediction(8, 1)).toBe(8);
    expect(tdApplyPrediction(12, 3)).toBe(24);
  });
  it('Balance Mancala sowing and scoring', () => {
    const pieces = Array.from({ length: 14 }, () => [0, 0, 0]);
    pieces[0] = [1, 1, 0];
    const res = bmSow(pieces, 0, 0);
    // lifted pieces: [1 own, 1 from House 1]; others first then own → own lands last on space 2
    expect(res.lastPos).toBe(2);
    expect(res.gained).toBe(1);
    expect(res.pieces[1][1]).toBe(1);
    expect(res.pieces[2][0]).toBe(1);
    const sc = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    bmScoreFor(sc, 0, 2, 2); // plate 2 = Blue
    expect(sc[0]).toEqual([0, 2, 0]);
    bmScoreFor(sc, 0, 0, 3); // Devil adds to the highest
    expect(sc[0]).toEqual([0, 5, 0]);
    bmScoreFor(sc, 0, 7, 4); // Angel adds to the lowest
    expect(sc[0]).toEqual([4, 5, 0]);
    expect(bmFinal([4, 5, 0])).toBe(-5);
    expect(bmFinal([6, 7, 6])).toBe(5);
  });
  it('Questions and Truth rows are valid and answerable', () => {
    const r = mulberry32(42);
    for (let k = 0; k < 10; k++) {
      const row = qtGenRow(r);
      expect(row.length).toBe(8);
      expect(qtValidRow(row)).toBe(true);
      for (let q = 0; q < 6; q++) expect(qtAsk(row, q).length).toBeGreaterThan(0);
    }
  });
});

describe('Season 3 helpers', () => {
  it('Heavy 13 penalties on tipping', () => {
    const scales = [10, 0, 0];
    const rocks = [[{ p: 1, v: 5 }, { p: 2, v: 5 }], [], []];
    const pen = [0, 0, 0, 0];
    const line = heavy13Place(scales, rocks, pen, 3, 0, 4);
    expect(pen[3]).toBe(2); // two rocks already there
    expect(scales[0]).toBe(4); // only the newest stays
    expect(rocks[0].length).toBe(1);
    expect(line).toContain('over 12');
    heavy13Place(scales, rocks, pen, 0, 0, 3); // 4 + 3 = 7, safe
    expect(pen[0]).toBe(0);
    expect(scales[0]).toBe(7);
  });
  it('Secret Code rounds have five rules and a satisfying set', () => {
    const r = mulberry32(9);
    for (let k = 0; k < 5; k++) {
      const round = makeSecretCodeRound(r);
      expect(round.rules.length).toBe(5);
      expect(new Set(round.rules).size).toBe(5);
      expect(round.deck.length).toBe(26);
    }
  });
  it('Gradation validity', () => {
    expect(gradationValid([1, 2, 3, 6, 5, 4, 2])).toBe(true);
    expect(gradationValid([3, 2, 1, 6, 5, 4, 2])).toBe(false); // falls before white
    expect(gradationValid([1, 2, 3, 6, 5, 7, 2])).toBe(false); // rises after white
    expect(gradationValid([5, 6, 7, 9, 8, 7, 6])).toBe(false); // sum > 30
    expect(gradationValid([1, 2, 3, 3, 2, 1, 1])).toBe(false); // three 3s
    const r = mulberry32(3);
    for (let k = 0; k < 20; k++) expect(gradationValid(randomGradationCups(r))).toBe(true);
  });
  it('Point Gomoku: exactly five wins', () => {
    const b = new Array(49).fill(0);
    for (let c = 0; c < 5; c++) b[1 * 7 + c] = 1;
    expect(pgRunFive(b, 1)).toBe(true);
    b[1 * 7 + 5] = 1; // six in a row spoils it
    expect(pgRunFive(b, 1)).toBe(false);
    // five with a gap is not a run
    const c2 = new Array(49).fill(0);
    for (const c of [0, 1, 2, 4, 5]) c2[c] = 1;
    expect(pgRunFive(c2, 1)).toBe(false);
  });
  it('Card Janggi moves', () => {
    const cells = new Array(25).fill(0);
    cells[12] = 1; // centre
    const d = cjDests(cells, 12, 0);
    expect(d).toEqual(expect.arrayContaining([7, 17, 11, 13, 6, 8, 16, 18]));
    expect(d).toEqual(expect.arrayContaining([2, 22])); // two straight
    cells[7] = 2; // blocked one step up: two-step jump disallowed, but capture allowed
    const d2 = cjDests(cells, 12, 0);
    expect(d2).toContain(7);
    expect(d2).not.toContain(2);
  });
  it('Traffic light feedback and formula generation', () => {
    const fb = tlFeedback('3+12-5=10', '3+12-5=10');
    expect(fb.every((x) => x === 'g')).toBe(true);
    const f2 = tlFeedback('123456789', '111111111');
    expect(f2[0]).toBe('g');
    expect(f2[1]).toBe('r'); // 1 appears once in the secret and is already matched
    const f3 = tlFeedback('112233445', '221133445');
    expect(f3.filter((x) => x === 'g').length).toBe(5); // cells 5–9 all match
    const r = mulberry32(11);
    for (let k = 0; k < 30; k++) {
      const f = makeTrafficFormula(r);
      expect(f.length).toBe(9);
      const [lhs, rhs] = f.split('=');
      expect(Number(rhs)).toBeGreaterThanOrEqual(10);
      const parts = lhs.match(/^(\d)([+−×])(\d{2})([+−×])(\d)$/);
      expect(parts).toBeTruthy();
      const a = Number(parts![1]);
      const b = Number(parts![3]);
      const c = Number(parts![5]);
      const o1 = parts![2];
      const o2 = parts![4];
      let fin: number;
      if (o1 === '×' && o2 === '×') fin = a * b * c;
      else if (o1 === '×') fin = o2 === '+' ? a * b + c : a * b - c;
      else if (o2 === '×') fin = o1 === '+' ? a + b * c : a - b * c;
      else fin = o1 === '+' ? (o2 === '+' ? a + b + c : a + b - c) : o2 === '+' ? a - b + c : a - b - c;
      expect(fin).toBe(Number(rhs));
    }
  });
  it('Tower of Equations puzzles are solvable within par', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const p = makeTowerPuzzle(seed * 104729);
      expect(p.par).toBeGreaterThanOrEqual(1);
      expect(p.par).toBeLessThanOrEqual(3);
      // brute-force: some permutation within par swaps hits the target
      const seen = new Map<string, number>();
      let frontier = [p.start];
      seen.set(p.start.join(''), 0);
      let hit = teValue(p.blocks, p.start) === p.target;
      for (let d = 1; d <= p.par && !hit; d++) {
        const next: number[][] = [];
        for (const cur of frontier) {
          for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
            const q = cur.slice();
            [q[i], q[j]] = [q[j], q[i]];
            const k = q.join('');
            if (seen.has(k)) continue;
            seen.set(k, d);
            if (teValue(p.blocks, q) === p.target) hit = true;
            next.push(q);
          }
        }
        frontier = next;
      }
      expect(hit).toBe(true);
    }
  });
  it('Gem score and Auction Bingo lines', () => {
    const buyers = [{ sym: 'Diamond', v: 7 }, { sym: 'Diamond', v: 5 }, { sym: 'Gold', v: 6 }];
    expect(gemBaseScore({ sym: 'Diamond', v: 4 }, buyers)).toBe(8);
    expect(gemBaseScore({ sym: 'Gold', v: 4 }, buyers)).toBe(4);
    expect(gemBaseScore({ sym: 'Silver', v: 5 }, buyers)).toBe(0);
    expect(gemBaseScore({ sym: 'Bomb', v: -6 }, buyers)).toBe(-6);
    const placed = new Array(16).fill(false);
    for (let i = 0; i < 4; i++) placed[i] = true;
    expect(abBingos(new Array(16).fill(0), placed)).toBe(1);
    for (let r = 0; r < 4; r++) placed[r * 4] = true;
    expect(abBingos(new Array(16).fill(0), placed)).toBe(2);
    expect(flagKey({ c: [1, 2, 3], dir: 0, sym: 2 })).not.toBe(flagKey({ c: [1, 2, 3], dir: 1, sym: 2 }));
  });
  it('Piece Puzzle always deals a solvable eight-piece puzzle', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const p = generatePuzzle(0, seed * 7919, [2, 2, 2, 2, 3, 3, 3, 4]);
      expect(p.pieces.length).toBe(8);
      expect(verifyPuzzle(p)).toBe(true);
    }
  });
});
