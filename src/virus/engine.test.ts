import { describe, expect, it } from 'vitest';
import {
  actVirus,
  createVirusState,
  joinVirus,
  leaveVirus,
  fanaticPay,
  makeVirusView,
  researcherPay,
  resolveRound,
  rosterFor,
  type Player,
  type Role,
  type VState,
} from './engine';

const NOW = 1_700_000_000_000;

function setup(roles: Role[], immuneIndex: number | null, numbers?: number[]): VState {
  const s = createVirusState('TEST', { clientId: 'p0', name: 'P0' }, NOW);
  s.hostId = 'p0';
  s.players = roles.map((role, i) => ({
    id: 'p' + i,
    name: 'P' + i,
    isHost: i === 0,
    connected: true,
    ready: false,
    joinedAt: NOW,
    number: numbers ? numbers[i] : i + 1,
    role,
    alive: true,
    immune: i === immuneIndex,
    infectedSince: null,
    everInfected: false,
    tested: false,
    tests: [],
    notebook: [],
    pending: { kind: 'none', targetId: null },
    virusLeft: role === 'terrorist',
    bulletLeft: role === 'terrorist',
    antidoteLeft: role === 'terrorist',
  }));
  s.phase = 'round';
  s.round = 1;
  s.roundStartedAt = NOW;
  s.roundEndsAt = NOW + 10 * 60000;
  s.reports = [{ round: 1, deaths: [], infectedCount: 0, cureProgress: 0, cureJustAdvanced: false, launched: false }];
  return s;
}

/** 9-seat table: p0,p1 terrorists; p2 fanatic; p3 investigator; p4 journalist; p5,p6 researchers; p7,p8 citizens (p8 immune) */
function table9(immuneIndex: number | null = 8): VState {
  return setup(
    ['terrorist', 'terrorist', 'fanatic', 'investigator', 'journalist', 'researcher', 'researcher', 'citizen', 'citizen'],
    immuneIndex,
  );
}

function P(s: VState, id: string): Player {
  return s.players.find((p) => p.id === id)!;
}

function pending(s: VState, id: string, kind: any, targetId: string | null): VState {
  const next = actVirus(s, id, { type: 'pending', kind, targetId }, NOW);
  if (next === s) throw new Error(`pending ${kind} by ${id} rejected`);
  return next;
}

describe('roster', () => {
  it('builds valid tables from 9 to 12 (and rejects out of range)', () => {
    for (let n = 8; n <= 12; n++) {
      const r = rosterFor(n);
      expect(r.length).toBe(n);
      expect(r.filter((x) => x === 'terrorist').length).toBe(2);
      expect(r.filter((x) => x === 'fanatic').length).toBe(1);
      expect(r.filter((x) => x === 'investigator').length).toBe(1);
      expect(r.filter((x) => x === 'journalist').length).toBe(1);
      expect(r.filter((x) => x === 'researcher').length).toBe(n >= 9 ? 2 : 1);
      expect(r.filter((x) => x === 'citizen').length).toBe(n >= 12 ? 5 : n >= 11 ? 4 : n >= 10 ? 3 : 2);
    }
    expect(() => rosterFor(7)).toThrow();
    expect(() => rosterFor(13)).toThrow();
  });
});

describe('outbreak, spread and death timing', () => {
  it('launches only when both terrorists choose the same target', () => {
    let s = table9();
    s = pending(s, 'p0', 'virus', 'p4');
    s = pending(s, 'p1', 'virus', 'p5');
    s = resolveRound(s, NOW + 1000, false);
    expect(s.infection.launched).toBe(false);
    expect(P(s, 'p0').virusLeft).toBe(true);
    expect(s.round).toBe(2);

    s = pending(s, 'p0', 'virus', 'p4');
    s = pending(s, 'p1', 'virus', 'p4');
    s = resolveRound(s, NOW + 2000, false);
    expect(s.infection.launched).toBe(true);
    expect(P(s, 'p4').infectedSince).toBe(2);
    expect(P(s, 'p0').virusLeft).toBe(false);
    expect(s.reports[s.reports.length - 1].infectedCount).toBe(1);
  });

  it('spreads one living seat each way per round, and infected players die at the start of round +2', () => {
    let s = table9();
    // round 1: launch on p4 (number 5)
    s = pending(s, 'p0', 'virus', 'p4');
    s = pending(s, 'p1', 'virus', 'p4');
    s = resolveRound(s, NOW + 1000, false);
    expect(s.round).toBe(2);
    expect(P(s, 'p4').infectedSince).toBe(1);
    expect(P(s, 'p4').alive).toBe(true);

    // round 2: no actions -> spreads to p3 (num 4) and p5 (num 6); p4 dies at the start of round 3
    s = resolveRound(s, NOW + 2000, false);
    expect(s.round).toBe(3);
    expect(P(s, 'p4').alive).toBe(false);
    expect(P(s, 'p3').infectedSince).toBe(2);
    expect(P(s, 'p5').infectedSince).toBe(2);
    expect(P(s, 'p2').infectedSince).toBe(null);
    const rep3 = s.reports[s.reports.length - 1];
    expect(rep3.round).toBe(3);
    expect(rep3.deaths.map((d) => d.id)).toEqual(['p4']);
    expect(rep3.deaths[0].deathRound).toBe(3);
    expect(rep3.infectedCount).toBe(2);

    // round 3: p3 and p5 spread to p2 and p6, then die as round 4 begins
    s = resolveRound(s, NOW + 3000, false);
    expect(s.round).toBe(4);
    expect(P(s, 'p3').alive).toBe(false);
    expect(P(s, 'p5').alive).toBe(false);
    expect(P(s, 'p2').infectedSince).toBe(3);
    expect(P(s, 'p6').infectedSince).toBe(3);
  });

  it('skips dead seats when spreading', () => {
    let s = table9();
    s = pending(s, 'p0', 'virus', 'p4');
    s = pending(s, 'p1', 'virus', 'p4');
    s = resolveRound(s, NOW + 1000, false);
    // shoot p5 (num 6, healthy) during round 2; the wave should skip to p6 (num 7)
    s = pending(s, 'p3', 'shoot', 'p5');
    s = resolveRound(s, NOW + 2000, false);
    expect(P(s, 'p5').alive).toBe(false);
    expect(P(s, 'p3').infectedSince).toBe(2); // num 4 side
    expect(P(s, 'p6').infectedSince).toBe(2); // skipped the dead p5
  });

  it('stops a side for good when the frontier is cured before spreading', () => {
    let s = table9();
    s = pending(s, 'p0', 'virus', 'p4');
    s = pending(s, 'p1', 'virus', 'p4');
    s = resolveRound(s, NOW + 1000, false);
    s = pending(s, 'p0', 'cure', 'p4');
    s = resolveRound(s, NOW + 2000, false);
    expect(P(s, 'p4').alive).toBe(true);
    expect(P(s, 'p4').infectedSince).toBe(null);
    expect(P(s, 'p3').infectedSince).toBe(null);
    expect(P(s, 'p5').infectedSince).toBe(null);
    expect(P(s, 'p0').antidoteLeft).toBe(false);
    // and it stays stopped
    s = resolveRound(s, NOW + 3000, false);
    expect(P(s, 'p3').infectedSince).toBe(null);
    expect(P(s, 'p5').infectedSince).toBe(null);
    expect(P(s, 'p2').infectedSince).toBe(null);
  });

  it('stops a side when the frontier is shot before it can spread', () => {
    let s = table9();
    s = pending(s, 'p0', 'virus', 'p4');
    s = pending(s, 'p1', 'virus', 'p4');
    s = resolveRound(s, NOW + 1000, false);
    s = pending(s, 'p3', 'shoot', 'p4');
    s = resolveRound(s, NOW + 2000, false);
    expect(P(s, 'p4').alive).toBe(false);
    expect(P(s, 'p3').infectedSince).toBe(null);
    expect(P(s, 'p5').infectedSince).toBe(null);
  });

  it('antibody carrier spreads once, then recovers and never dies of the virus', () => {
    let s = table9(5); // p5 (num 6) is the carrier
    s = pending(s, 'p0', 'virus', 'p4');
    s = pending(s, 'p1', 'virus', 'p4');
    s = resolveRound(s, NOW + 1000, false);
    s = resolveRound(s, NOW + 2000, false); // p5 infected at end of round 2
    expect(P(s, 'p5').infectedSince).toBe(2);
    s = resolveRound(s, NOW + 3000, false); // round 3 resolution: p5 spreads to p6, then recovers
    expect(P(s, 'p6').infectedSince).toBe(3);
    expect(P(s, 'p5').infectedSince).toBe(null);
    expect(P(s, 'p5').alive).toBe(true);
    for (let i = 0; i < 6; i++) s = resolveRound(s, NOW + 4000 + i * 1000, false);
    expect(P(s, 'p5').alive).toBe(true);
  });

  it('launching on the carrier works and the carrier can be shot', () => {
    let s = table9(5);
    s = pending(s, 'p0', 'virus', 'p5');
    s = pending(s, 'p1', 'virus', 'p5');
    s = resolveRound(s, NOW + 1000, false);
    expect(P(s, 'p5').infectedSince).toBe(1);
    s = pending(s, 'p3', 'shoot', 'p5');
    s = resolveRound(s, NOW + 2000, false);
    expect(P(s, 'p5').alive).toBe(false);
    expect(P(s, 'p6').infectedSince).toBe(null); // died before spreading
  });
});

describe('cure', () => {
  it('needs both researchers on the carrier, twice, and is announced the round after', () => {
    let s = table9(7); // p7 (num 8) carries antibodies
    s = pending(s, 'p5', 'research', 'p7');
    s = pending(s, 'p6', 'research', 'p8'); // split picks -> nothing
    s = resolveRound(s, NOW + 1000, false);
    expect(s.infection.cureProgress).toBe(0);

    s = pending(s, 'p5', 'research', 'p7');
    s = pending(s, 'p6', 'research', 'p7');
    s = resolveRound(s, NOW + 2000, false);
    expect(s.infection.cureProgress).toBe(1);
    const rep = s.reports[s.reports.length - 1];
    expect(rep.cureJustAdvanced).toBe(true);
    expect(rep.cureProgress).toBe(1);
    expect(s.phase).toBe('round');

    s = pending(s, 'p5', 'research', 'p7');
    s = pending(s, 'p6', 'research', 'p7');
    s = resolveRound(s, NOW + 3000, false);
    expect(s.phase).toBe('ended');
    expect(s.ended?.winner).toBe('citizens');
    expect(s.ended?.cureComplete).toBe(true);
    const pieces = Object.fromEntries(s.ended!.rows.map((r) => [r.id, r.pieces]));
    expect(pieces.p5).toBe(3); // 1 + alive + cure
    expect(pieces.p6).toBe(3);
    expect(pieces.p7).toBe(2); // citizen, alive
    expect(pieces.p4).toBe(2); // journalist, alive
    expect(pieces.p0).toBe(0);
  });

  it('does not allow researchers to be trial targets', () => {
    const s = table9(7);
    const next = actVirus(s, 'p5', { type: 'pending', kind: 'research', targetId: 'p6' }, NOW);
    expect(next).toBe(s);
  });

  it('a lone surviving researcher can still run trials alone', () => {
    let s = table9(7);
    s = pending(s, 'p3', 'shoot', 'p6'); // kill one researcher
    s = resolveRound(s, NOW + 1000, false);
    expect(P(s, 'p6').alive).toBe(false);
    s = pending(s, 'p5', 'research', 'p7');
    s = resolveRound(s, NOW + 2000, false);
    expect(s.infection.cureProgress).toBe(1);
  });
});

describe('bullets, wins and pieces', () => {
  it('shooting both terrorists wins for the citizens and pays the investigator', () => {
    let s = table9();
    s = pending(s, 'p3', 'shoot', 'p0');
    s = resolveRound(s, NOW + 1000, false);
    expect(P(s, 'p0').alive).toBe(false);
    expect(s.phase).toBe('round');
    s = pending(s, 'p3', 'shoot', 'p1');
    s = resolveRound(s, NOW + 2000, false);
    expect(s.phase).toBe('ended');
    expect(s.ended?.winner).toBe('citizens');
    const pieces = Object.fromEntries(s.ended!.rows.map((r) => [r.id, r.pieces]));
    expect(pieces.p3).toBe(4); // both dead by round 2
    expect(pieces.p2).toBe(0); // fanatic survived
    expect(pieces.p4).toBe(2);
    expect(pieces.p7).toBe(2);
  });

  it('pays the investigator less when the terrorists fall late, and the fanatic for dying early', () => {
    expect(researcherPay(1)).toBe(4);
    expect(researcherPay(2)).toBe(4);
    expect(researcherPay(3)).toBe(3);
    expect(researcherPay(4)).toBe(2);
    expect(researcherPay(5)).toBe(1);
    expect(researcherPay(6)).toBe(0);
    expect(fanaticPay(1)).toBe(3);
    expect(fanaticPay(2)).toBe(2);
    expect(fanaticPay(3)).toBe(2);
    expect(fanaticPay(4)).toBe(1);
    expect(fanaticPay(5)).toBe(0);

    // investigator shoots the fanatic in round 1, one terrorist in round 4 and the other in round 5
    let s = table9();
    s = pending(s, 'p3', 'shoot', 'p2'); // fanatic dies in round 1
    s = resolveRound(s, NOW + 1000, false); // -> round 2
    s = resolveRound(s, NOW + 2000, false); // -> round 3
    s = resolveRound(s, NOW + 3000, false); // -> round 4
    expect(P(s, 'p2').alive).toBe(false);
    expect(P(s, 'p0').alive).toBe(true);
    s = pending(s, 'p3', 'shoot', 'p0'); // round 4
    s = resolveRound(s, NOW + 4000, false); // -> round 5
    s = pending(s, 'p3', 'shoot', 'p1'); // round 5
    s = resolveRound(s, NOW + 5000, false);
    expect(s.phase).toBe('ended');
    const pieces = Object.fromEntries(s.ended!.rows.map((r) => [r.id, r.pieces]));
    expect(pieces.p2).toBe(3);
    expect(pieces.p3).toBe(1); // both terrorists dead by round 5
    expect(pieces.p4).toBe(2);
  });

  it('terrorists win when only they and the antibody carrier remain', () => {
    let s = table9(8);
    // kill everyone except terrorists and the carrier (p8) by direct state surgery
    const next = structuredClone(s);
    for (const p of next.players) {
      if (['p2', 'p3', 'p4', 'p5', 'p6', 'p7'].includes(p.id)) {
        p.alive = false;
        next.deaths.push({ id: p.id, name: p.name, role: p.role!, cause: 'shot', deathRound: 1 });
      }
    }
    next.round = 2;
    next.deaths = next.deaths.map((d) => ({ ...d, deathRound: 1 }));
    s = resolveRound(next, NOW + 5000, false);
    expect(s.phase).toBe('ended');
    expect(s.ended?.winner).toBe('terrorists');
    const pieces = Object.fromEntries(s.ended!.rows.map((r) => [r.id, r.pieces]));
    expect(pieces.p0).toBe(4);
    expect(pieces.p1).toBe(4);
    expect(pieces.p8).toBe(0);
  });

  it('does not allow shooting yourself, and one action per round replaces the last', () => {
    let s = table9();
    const self = actVirus(s, 'p3', { type: 'pending', kind: 'shoot', targetId: 'p3' }, NOW);
    expect(self).toBe(s);
    s = pending(s, 'p3', 'shoot', 'p0');
    s = pending(s, 'p3', 'shoot', 'p1');
    expect(P(s, 'p3').pending.targetId).toBe('p1');
  });

  it('terrorists see each other’s pick; citizens do not see roles', () => {
    let s = table9();
    s = pending(s, 'p0', 'virus', 'p4');
    let v = makeVirusView(s, 'p1', { code: 'TEST', game: 'virus' }, NOW);
    expect(v.me?.partners[0].pending?.targetId).toBe('p4');
    expect(v.players.map((p) => p.role).every((r) => r === null)).toBe(true);
    v = makeVirusView(s, 'p7', { code: 'TEST', game: 'virus' }, NOW);
    expect(v.me?.partners.length).toBe(0);
    expect(v.me?.role).toBe('citizen');
  });

  it('supports the one-time infection test', () => {
    let s = table9();
    s = pending(s, 'p0', 'virus', 'p4');
    s = pending(s, 'p1', 'virus', 'p4');
    s = resolveRound(s, NOW + 1000, false); // round 2: p4 infected
    expect(actVirus(s, 'p0', { type: 'pending', kind: 'virus', targetId: 'p4' }, NOW)).toBe(s); // virus already used
    const before = actVirus(s, 'p4', { type: 'test' }, NOW + 1500);
    expect(P(before, 'p4').tests).toEqual([{ round: 2, result: true }]);
    const again = actVirus(before, 'p4', { type: 'test' }, NOW + 1600);
    expect(again).toBe(before);
    const clean = actVirus(s, 'p2', { type: 'test' }, NOW + 1500);
    expect(P(clean, 'p2').tests).toEqual([{ round: 2, result: false }]);
  });

  it('round timer resolves the round automatically', () => {
    let s = table9();
    s = pending(s, 'p0', 'virus', 'p4');
    s = pending(s, 'p1', 'virus', 'p4');
    const s2 = resolveRound(s, s.roundEndsAt, false);
    expect(s2.round).toBe(2);
  });
});

describe('lobby and room hygiene', () => {
  it('fills up to 12, denies extra guests, and de-duplicates names', () => {
    let s = createVirusState('ROOM', { clientId: 'h', name: 'Host' }, NOW);
    const first = joinVirus(s, { clientId: 'g1', name: 'Mina' }, NOW);
    expect(first.admit).toBe(true);
    const dup = joinVirus(first.state, { clientId: 'g2', name: 'mina' }, NOW);
    expect(dup.admit).toBe(true);
    expect(dup.state.players[2].name).toBe('mina 2');
    s = dup.state;
    for (let i = 3; i <= 11; i++) {
      const r = joinVirus(s, { clientId: 'g' + i, name: 'P' + i }, NOW);
      expect(r.admit).toBe(true);
      s = r.state;
    }
    expect(s.players.length).toBe(12);
    const extra = joinVirus(s, { clientId: 'g99', name: 'Late' }, NOW);
    expect(extra.admit).toBe(false);
    expect(extra.reason).toMatch(/full/i);
  });

  it('turns away newcomers once the deal has happened, but lets seated players reconnect', () => {
    let s = createVirusState('ROOM', { clientId: 'h', name: 'Host' }, NOW);
    for (let i = 2; i <= 8; i++) s = joinVirus(s, { clientId: 'g' + i, name: 'P' + i }, NOW).state;
    // host renames the room in lobby via the engine, then starts
    s = actVirus(s, 'h', { type: 'rename', name: 'Host' }, NOW + 1);
    s = actVirus(s, 'h', { type: 'start' }, NOW + 2);
    expect(s.phase).toBe('reveal');
    const late = joinVirus(s, { clientId: 'x', name: 'Late' }, NOW + 3);
    expect(late.admit).toBe(false);
    s = leaveVirus(s, 'g3', NOW + 4);
    expect(s.players.find((p) => p.id === 'g3')!.connected).toBe(false);
    const back = joinVirus(s, { clientId: 'g3', name: 'P3' }, NOW + 5);
    expect(back.admit).toBe(true);
    expect(back.state.players.length).toBe(8);
    expect(back.state.players.find((p) => p.id === 'g3')!.connected).toBe(true);
  });

  it('kicks seats in the lobby only, and only by the host', () => {
    let s = createVirusState('ROOM', { clientId: 'h', name: 'Host' }, NOW);
    s = joinVirus(s, { clientId: 'g1', name: 'Mina' }, NOW).state;
    expect(actVirus(s, 'g1', { type: 'kick', id: 'h' }, NOW)).toBe(s);
    expect(actVirus(s, 'h', { type: 'kick', id: 'h' }, NOW)).toBe(s);
    const kicked = actVirus(s, 'h', { type: 'kick', id: 'g1' }, NOW);
    expect(kicked.players.length).toBe(1);
  });

  it('deals again with the same seated players and drops the ones who left', () => {
    let s = table9();
    s.hostId = 'p0';
    s.phase = 'ended';
    s.ended = { winner: 'aborted', reason: 'test', cureComplete: false, rows: [] };
    s = leaveVirus(s, 'p4', NOW);
    const again = actVirus(s, 'p0', { type: 'again' }, NOW + 10);
    expect(again.phase).toBe('lobby');
    expect(again.players.length).toBe(8);
    expect(again.players.some((p) => p.id === 'p4')).toBe(false);
    expect(again.players.every((p) => p.alive && p.role === null)).toBe(true);
    expect(actVirus(again, 'p1', { type: 'again' }, NOW + 11)).toBe(again);
  });
});
