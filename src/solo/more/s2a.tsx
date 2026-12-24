import { useEffect, useState } from 'react';
import { MFrame, MIntro, MResult, Picks, ScoreLines, rng, pick, shuffle, type MProps } from './kit';
import { useNow } from '../../components/ui';
import { cn, fmtClock } from '../../lib/util';
import { useBest } from '../kit';
import type { Rnd } from '../../lib/rng';

/* ------------------------------------------------------------------ */
/* Crooked Cops — a solo pursuit on a small precinct                    */
/* ------------------------------------------------------------------ */

const CC_W = 6;
const CC_H = 4;
const CC_N = CC_W * CC_H;
function ccNbrs(i: number): number[] {
  const r = Math.floor(i / CC_W);
  const c = i % CC_W;
  return [r > 0 ? i - CC_W : -1, r < CC_H - 1 ? i + CC_W : -1, c > 0 ? i - 1 : -1, c < CC_W - 1 ? i + 1 : -1].filter((x) => x >= 0);
}
export function ccDist(from: number, to: number): number {
  const dist = new Array<number>(CC_N).fill(-1);
  dist[from] = 0;
  const q = [from];
  while (q.length) {
    const cur = q.shift()!;
    if (cur === to) return dist[cur];
    for (const nb of ccNbrs(cur)) if (dist[nb] < 0) { dist[nb] = dist[cur] + 1; q.push(nb); }
  }
  return 99;
}
interface CCState {
  officer: number;
  thief: number;
  pieces: number[];
  collected: number;
  visits: number[];
  round: number;
  moved: boolean;
  dist: number;
  msg: string;
  over: 'won' | 'pieces' | 'time' | null;
}
function ccStart(r: Rnd): CCState {
  let thief = Math.floor(r() * CC_N);
  while (ccDist(0, thief) < 6) thief = Math.floor(r() * CC_N);
  const pieces: number[] = [];
  while (pieces.length < 4) {
    const p = Math.floor(r() * CC_N);
    if (p === 0 || p === thief || pieces.includes(p) || ccDist(p, thief) < 2) continue;
    pieces.push(p);
  }
  return { officer: 0, thief, pieces, collected: 0, visits: [thief], round: 1, moved: false, dist: ccDist(0, thief), msg: 'A thief is loose with four pieces to collect. Radar gives you the distance after every thief move.', over: null };
}
function ccThiefStep(s: CCState, r: Rnd): CCState {
  let thief = s.thief;
  const remaining = s.pieces.filter((p) => !s.visits.includes(-p - 1) && !s.visits.includes(p - 1));
  // pieces still on the table are tracked with negative markers (-p-1); visits holds positive stations
  let target: number | null = null;
  let bestD = 99;
  for (const p of s.pieces) {
    if (s.visits.includes(-p - 1)) continue;
    const d = ccDist(thief, p);
    if (d < bestD) { bestD = d; target = p; }
  }
  const next = { ...s, visits: s.visits.slice() };
  if (target !== null) {
    for (let step = 0; step < 2; step++) {
      if (thief === target) break;
      const nbrs = shuffle(ccNbrs(thief), r);
      let best = thief;
      let bd = ccDist(thief, target);
      for (const nb of nbrs) {
        const d = ccDist(nb, target);
        if (d < bd) { bd = d; best = nb; }
      }
      thief = best;
    }
    if (thief === target) {
      next.collected = s.collected + 1;
      next.visits.push(-target - 1);
      next.msg = 'A piece was lifted from a stash — the thief has taken another.';
    }
  }
  next.thief = thief;
  next.visits.push(thief);
  if (next.collected >= 4) { next.over = 'pieces'; return next; }
  next.dist = ccDist(next.officer, thief);
  next.moved = false;
  return next;
}

export function CrookedCopsGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [s, setS] = useState<CCState | null>(null);

  const begin = () => {
    setS(ccStart(rng()));
    setStage('play');
  };
  const advance = (st: CCState) => {
    if (st.over) { setS(st); setStage('done'); return; }
    if (st.round >= 10) { setS({ ...st, over: 'time', msg: 'Ten rounds passed. The thief is gone.' }); setStage('done'); return; }
    const r = rng();
    const ns = ccThiefStep({ ...st, round: st.round + 1, msg: '' }, r);
    setS(ns);
    if (ns.over) setStage('done');
  };
  const move = (cell: number) => {
    if (!s || s.over || s.moved) return;
    if (ccDist(s.officer, cell) > 2) return;
    setS({ ...s, officer: cell, dist: ccDist(cell, s.thief), moved: true, msg: cell === s.thief ? 'You are standing on the thief. Arrest now!' : 'In position. Arrest here, or probe for a trace.' });
  };
  const arrest = () => {
    if (!s || s.over) return;
    if (s.officer === s.thief) {
      setS({ ...s, over: 'won' });
      setStage('done');
    } else setS({ ...s, msg: 'Nothing here. The thief slips on.' });
  };
  const probe = () => {
    if (!s || s.over) return;
    const hit = s.visits.includes(s.officer);
    setS({ ...s, msg: hit ? 'Probe: the thief has passed through this station.' : 'Probe: no trace of the thief here.' });
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Start the night shift"
          steps={['A thief is loose on a 6×4 precinct grid with four hidden stashes to collect, two steps per round.', 'After each thief move, radar tells you the precinct distance between you and the thief.', 'Move up to two steps, then either Arrest on your square or Probe it for a trace. Arrest on the wrong square wastes the round.', 'Catch the thief before four stashes are taken or ten rounds pass.']}>
          <p className="card-note">At this table Crooked Cops is a solo pursuit: one officer, one thief, radar instead of police teams and radios.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done' && s) {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={s.over === 'won' ? 'Arrest made' : s.over === 'pieces' ? 'Stashes cleaned out' : 'Out of time'} tone={s.over === 'won' ? 'cure' : 'v'} title={s.over === 'won' ? 'Caught on the precinct floor.' : s.over === 'pieces' ? 'The thief got away with the pieces.' : 'The trail went cold.'}
          reason={s.over === 'won' ? `Arrested in round ${s.round}, with ${4 - s.collected} stash${4 - s.collected === 1 ? '' : 'es'} still safe.` : `The thief collected ${s.collected} of 4 stashes by round ${s.round}.`}
          stats={[{ label: 'Stashes safe', value: `${4 - s.collected} / 4` }, { label: 'Rounds', value: String(s.round) }]}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  if (!s) return null;
  const reach = new Set<number>();
  for (let i = 0; i < CC_N; i++) if (ccDist(s.officer, i) <= 2) reach.add(i);
  const collected = s.pieces.filter((p) => s.visits.includes(-p - 1)).length;
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {s.round} of 10 · {collected} of 4 stashes taken</span>
          <span className="solo-strip-sub">{s.moved ? 'Now arrest on your square, probe it, or hold position.' : 'Tap a glowing station within two steps.'}</span>
        </div>
        <span className="chip chip-felt">Radar: {s.dist === 0 ? 'here!' : `${s.dist} steps`}</span>
      </div>
      <section className="paper cc-grid-card">
        <div className="cc-grid">
          {Array.from({ length: CC_N }, (_, i) => (
            <button key={i} type="button" className={cn('cc-cell', reach.has(i) && !s.moved && 'reach', i === s.officer && 'me', s.visits.filter((v) => v === i).length > 0 && 'traced')} onClick={() => move(i)} disabled={s.moved} aria-label={`Station ${i + 1}`}>
              {i === s.officer ? 'O' : s.visits.includes(i) ? '·' : ''}
            </button>
          ))}
        </div>
        <p className={cn('eq-feedback', s.msg.includes('standing on') ? 'ok' : 'muted')} aria-live="polite">{s.msg || 'Stations you stand on are probed for traces.'}</p>
        {s.moved && (
          <div className="btn-row">
            <button className="btn btn-ink" onClick={arrest}>Arrest on this station</button>
            <button className="btn btn-line" onClick={probe}>Probe for a trace</button>
            <button className="btn btn-line-felt btn-sm" onClick={() => advance({ ...s, msg: '' })}>End the round</button>
          </div>
        )}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Remove One — six players, lowest unique number wins                 */
/* ------------------------------------------------------------------ */

const RO_NAMES = ['You', 'House 1', 'House 2', 'House 3', 'House 4', 'House 5'];
const RO_ROUNDS = 12;
interface ROState {
  hands: number[][];
  out: number[][];
  points: number[];
  tokens: number[];
  round: number;
  step: 'pick2' | 'keep' | 'reveal';
  pairs: (number[] | null)[];
  kept: (number | null)[];
  myPick: number[];
  myKeep: number | null;
  winner: number | null;
  line: string;
}
function roFresh(): ROState {
  return { hands: Array.from({ length: 6 }, () => [1, 2, 3, 4, 5, 6, 7, 8]), out: Array.from({ length: 6 }, () => []), points: [0, 0, 0, 0, 0, 0], tokens: [0, 0, 0, 0, 0, 0], round: 0, step: 'pick2', pairs: [null, null, null, null, null, null], kept: [null, null, null, null, null, null], myPick: [], myKeep: null, winner: null, line: '' };
}
export function roResolve(kept: (number | null)[]): { winner: number | null; value: number } {
  const counts = new Map<number, number>();
  for (const k of kept) if (k !== null) counts.set(k, (counts.get(k) || 0) + 1);
  let best: number | null = null;
  let winner: number | null = null;
  kept.forEach((k, i) => {
    if (k === null || counts.get(k)! > 1) return;
    if (best === null || k < best) { best = k; winner = i; }
  });
  return { winner, value: best ?? 0 };
}

export function RemoveOneGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [s, setS] = useState<ROState>(() => roFresh());

  const submitPick2 = () => {
    if (s.myPick.length !== 2) return;
    const r = rng();
    const pairs: number[][] = [s.myPick.slice()];
    for (let p = 1; p < 6; p++) pairs.push(shuffle(s.hands[p], r).slice(0, 2));
    setS({ ...s, pairs, step: 'keep', line: `Round ${s.round + 1}: all pairs are on the table. Now keep one of your two, in secret.` });
  };
  const submitKeep = (k: number) => {
    const r = rng();
    const kept: number[] = [k];
    for (let p = 1; p < 6; p++) {
      const pk = s.pairs[p]!;
      kept.push(r() < 0.6 ? Math.min(...pk) : pick(pk, r));
    }
    const res = roResolve(kept);
    const hands = s.hands.map((h, p) => {
      const pair = s.pairs[p]!;
      return h.filter((c) => c !== pair[0] && c !== pair[1]);
    });
    const out = s.out.map((o, p) => {
      const pair = s.pairs[p]!;
      const unkept = pair[0] === kept[p] ? pair[1] : pair[0];
      return [...o, unkept];
    });
    const points = s.points.slice();
    const tokens = s.tokens.slice();
    if (res.winner !== null) {
      points[res.winner] += res.value;
      tokens[res.winner] += 1;
    }
    const line = res.winner === null ? `Round ${s.round + 1}: every kept number collided or cancelled — no winner.` : `Round ${s.round + 1}: ${RO_NAMES[res.winner]} kept ${res.value}, the lowest unique number, and scores ${res.value} point${res.value === 1 ? '' : 's'}.`;
    setS({ ...s, step: 'reveal', kept, winner: res.winner, points, tokens, line, hands, out });
  };

  const nextRound = () => {
    const round = s.round + 1;
    const hands = s.hands.map((h, p) => {
      const back = [...h, ...s.out[p]];
      return s.round + 1 === 6 ? [1, 2, 3, 4, 5, 6, 7, 8] : back.sort((a, b) => a - b);
    });
    const out = s.out.map(() => []);
    if (round >= RO_ROUNDS) { setStage('done'); return; }
    setS({ ...s, round, hands, out, pairs: [null, null, null, null, null, null], kept: [null, null, null, null, null, null], myPick: [], step: 'pick2', winner: null, line: s.round + 1 === 6 ? 'Fresh decks: everyone gets cards 1 to 8 back.' : '' });
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={() => { setS(roFresh()); setStage('play'); }} startLabel="Take your eight cards"
          steps={['Six players (you and five house players) each hold cards 1 to 8. Twelve rounds; decks return at round 7.', 'Each round: choose two cards and lay them face up. Everyone’s pairs are revealed.', 'Then secretly keep one of your two. Numbers kept by more than one player cancel; the lowest number left wins its value in points and a token.', 'The card you kept is gone; the one you take back sits out the next round. Most points after 12 rounds wins (tokens break ties).']}>
          <p className="card-note">At this table house players pick their two cards and their keep with simple heuristics.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const order = [0, 1, 2, 3, 4, 5].sort((a, b) => s.points[b] - s.points[a] || s.tokens[b] - s.tokens[a]);
    const pos = order.indexOf(0) + 1;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={`Place ${pos}`} tone={pos === 1 ? 'cure' : pos <= 3 ? 'b' : 'v'} title={pos === 1 ? 'Lowest unique, highest total.' : `You finish ${pos}${pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'}.`}
          reason={`You scored ${s.points[0]} points with ${s.tokens[0]} round win${s.tokens[0] === 1 ? '' : 's'}.`}
          stats={[{ label: 'Your points', value: String(s.points[0]) }, { label: 'Round wins', value: String(s.tokens[0]) }]}
          onAgain={() => setStage('intro')} onBack={onBack}>
          <ScoreLines rows={order.map((p) => ({ name: RO_NAMES[p], value: `${s.points[p]} pts · ${s.tokens[p]} wins`, me: p === 0 }))} />
        </MResult>
      </MFrame>
    );
  }
  const hand = s.hands[0];
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {s.round + 1} of {RO_ROUNDS}</span>
          <span className="solo-strip-sub">Your points: {s.points[0]} · wins: {s.tokens[0]} · {s.points[0] === 0 ? 'cards reset after round 6' : ''}</span>
        </div>
      </div>
      <section className="paper">
        <h3 className="card-title">{s.step === 'pick2' ? 'Lay two cards face up' : s.step === 'keep' ? 'Keep one of your two' : 'The reveal'}</h3>
        {s.step === 'pick2' && (
          <>
            <div className="ro-hand">
              {hand.map((c) => (
                <button key={c} type="button" className={cn('ro-card', s.myPick.includes(c) && 'on')} onClick={() => setS({ ...s, myPick: s.myPick.includes(c) ? s.myPick.filter((x) => x !== c) : s.myPick.length < 2 ? [...s.myPick, c] : s.myPick })} aria-label={`Card ${c}`}>{c}</button>
              ))}
            </div>
            <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} disabled={s.myPick.length !== 2} onClick={submitPick2}>Lay cards {s.myPick.join(' and ')}</button>
          </>
        )}
        {s.step === 'keep' && s.pairs[0] && (
          <>
            <p className="card-note">House pairs: {s.pairs.slice(1).map((p, i) => `${RO_NAMES[i + 1]} ${p!.join('/')}`).join(' · ')}. Your pair: {s.pairs[0].join(' / ')}.</p>
            <div className="ro-hand">
              {s.pairs[0].map((c) => (
                <button key={c} type="button" className="ro-card keep" onClick={() => submitKeep(c)} aria-label={`Keep ${c}`}>{c}<em>keep</em></button>
              ))}
            </div>
          </>
        )}
        {s.step === 'reveal' && (
          <>
            <ScoreLines rows={RO_NAMES.map((n, p) => ({ name: `${n} · kept ${s.kept[p] ?? '—'}`, value: `${s.points[p]} pts`, me: p === 0 }))} />
            <p className={cn('eq-feedback', s.winner === 0 ? 'ok' : 'muted')} aria-live="polite">{s.line}</p>
            <button className="btn btn-ink btn-block" onClick={nextRound}>{s.round + 1 >= RO_ROUNDS ? 'See the final table' : 'Next round'}</button>
          </>
        )}
      </section>
      {s.round > 0 && s.step !== 'reveal' && s.line && <p className="eq-feedback muted">{s.line}</p>}
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Unknown — discover the rules as you race to the centre              */
/* ------------------------------------------------------------------ */

const UN_COLORS = ['#EA5A36', '#E2B04A', '#3F9488', '#7FA8D9', '#B58BC9'];
const UN_CN = ['Coral', 'Amber', 'Sea', 'Sky', 'Lilac'];
const UN_RULES = [
  'Move to a square next to you (up, down, left or right) that matches the rolled colour.',
  'Rule 2 — diagonals count as next to you too.',
  'Rule 3 — if you have no legal match, you may move to any neighbouring square.',
  'Rule 4 — the centre square counts as every colour.',
];
export function unknownMoves(cells: number[], pos: number, colour: number, round: number): number[] {
  const r = Math.floor(pos / 5);
  const c = pos % 5;
  const out: number[] = [];
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]].concat(round >= 3 ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : []);
  for (const [dr, dc] of dirs) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr < 0 || rr > 4 || cc < 0 || cc > 4) continue;
    const i = rr * 5 + cc;
    const match = cells[i] === colour || (round >= 7 && i === 12);
    if (match) out.push(i);
  }
  if (out.length === 0 && round >= 5) for (const [dr, dc] of dirs.slice(0, 4)) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr >= 0 && rr <= 4 && cc >= 0 && cc <= 4) out.push(rr * 5 + cc);
  }
  return out;
}

export function UnknownGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [cells, setCells] = useState<number[]>([]);
  const [pos, setPos] = useState<number[]>([0, 0, 0]);
  const [round, setRound] = useState(1);
  const [colour, setColour] = useState(0);
  const [winner, setWinner] = useState<number | 'none' | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const begin = () => {
    const r = rng();
    let c: number[] = [];
    for (let k = 0; k < 40; k++) {
      c = Array.from({ length: 25 }, () => Math.floor(r() * 5));
      if (c[0] !== c[24] && c[0] !== c[12] && c[24] !== c[12]) break;
    }
    c[12] = -1; // centre
    setCells(c);
    setPos([0, 24, 4]);
    setRound(1);
    setColour(Math.floor(r() * 5));
    setWinner(null);
    setLog(['A new rule is discovered at the start of rounds 3, 5 and 7.', 'You go first each round: tap a glowing square or stay.']);
    setStage('play');
  };

  const botStep = (p: number[], who: number, col: number, rd: number): number[] => {
    const moves = unknownMoves(cells, p[who], col, rd);
    const opts = [...moves, p[who]];
    const r = rng();
    const scored = opts.map((i) => ({ i, v: Math.abs(Math.floor(i / 5) - 2) + Math.abs((i % 5) - 2) + r() * 0.8 }));
    scored.sort((a, b) => a.v - b.v);
    return p.map((x, k) => (k === who ? scored[0].i : x));
  };

  const roundMoves = (i: number) => {
    const np = pos.map((x, k) => (k === 0 ? i : x));
    const r = rng();
    const logs: string[] = [];
    let p = np;
    for (let k = 1; k <= 2; k++) p = botStep(p, k, colour, round);
    setPos(p);
    if (p[0] === 12) { setWinner(0); setStage('done'); return; }
    for (const k of [1, 2]) if (p[k] === 12) { setWinner(k); setStage('done'); return; }
    if (round >= 12) {
      const ds = p.map((x) => Math.abs(Math.floor(x / 5) - 2) + Math.abs((x % 5) - 2));
      const best = Math.min(...ds);
      setWinner(ds[0] === best ? 0 : ds.indexOf(best) as 1 | 2);
      setStage('done');
      return;
    }
    setRound(round + 1);
    setColour(Math.floor(r() * 5));
    setLog([`Round ${round + 1}: ${UN_CN[colour]} is rolled.`, ...logs, ...log].slice(0, 5));
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Step onto the board"
          steps={['A 5×5 grid of five colours. You and two house cubes race to the centre square.', 'A colour is rolled each round: move to a neighbouring square of that colour (or stay).', 'Nobody is told the rules at first — a new one is discovered at rounds 3, 5 and 7 and switches on from then on.', 'First cube on the centre wins. After 12 rounds, the closest cube wins.']}>
          <p className="card-note">At this table Unknown is a solo race against two simple house cubes: the hidden rules are revealed as they switch on.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const youWin = winner === 0;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={youWin ? 'Centre reached' : 'Beaten to the centre'} tone={youWin ? 'cure' : 'v'} title={youWin ? 'You worked it out first.' : winner === 'none' ? 'No one reached the centre.' : 'A house cube found the way.'}
          reason={youWin ? 'Your cube sits on the centre square.' : `Round ${round} of 12. The rules you discovered: ${UN_RULES.length} of 4 were in play.`}
          stats={[{ label: 'Rounds played', value: String(round) }]}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  const moves = new Set(unknownMoves(cells, pos[0], colour, round));
  const pColors = ['#F3E7CE', '#EA5A36', '#E2B04A'];
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round} of 12 · rolled colour</span>
          <span className="solo-strip-sub">Tap a glowing square to move there, or stay.</span>
        </div>
        <span className="chip chip-felt"><i className="dot" style={{ background: UN_COLORS[colour] }} /> {UN_CN[colour]}</span>
      </div>
      <section className="paper lg-card">
        <div className="un-grid">
          {cells.map((c, i) => {
            const here = pos.map((p, k) => (p === i ? k : -1)).filter((k) => k >= 0);
            return (
              <button key={i} type="button" className={cn('un-cell', moves.has(i) && 'reach', i === 12 && 'centre')} style={{ background: i === 12 ? '#15201B' : UN_COLORS[c] }} onClick={() => moves.has(i) && roundMoves(i)} disabled={!moves.has(i)} aria-label={i === 12 ? 'Centre' : `${UN_CN[c]} square`}>
                {i === 12 && <span className="un-star">★</span>}
                <span className="un-here">{here.map((k) => <i key={k} style={{ background: pColors[k] }} />)}</span>
              </button>
            );
          })}
        </div>
        <div className="un-rules">
          {UN_RULES.map((rule, i) => (
            <p key={i} className={cn((i === 0 || round >= [0, 3, 5, 7][i]) && 'on')}>{i === 0 || round >= [0, 3, 5, 7][i] ? rule : `Rule ${i + 1} — not discovered yet (round ${[0, 3, 5, 7][i]})`}</p>
          ))}
        </div>
      </section>
      <button className="btn btn-line-felt btn-sm" onClick={() => roundMoves(pos[0])}>Stay put this round</button>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Time Auction — sealed seconds from a private bank                   */
/* ------------------------------------------------------------------ */

const TA_NAMES = ['You', 'House 1', 'House 2', 'House 3', 'House 4'];
const TA_BIDS = [0, 10, 20, 30, 50, 80, 120]; // tenths of a second
const TA_ROUNDS = 12;
const TA_BANK = 600;
export function taResolve(bids: number[]): { winner: number | null; voided: boolean; top: number } {
  let top = 0;
  bids.forEach((b) => { if (b > top) top = b; });
  if (top === 0) return { winner: null, voided: false, top: 0 };
  const holders = bids.map((b, i) => (b === top ? i : -1)).filter((i) => i >= 0);
  if (holders.length > 1) return { winner: null, voided: true, top };
  return { winner: holders[0], voided: false, top };
}

export function TimeAuctionGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [banks, setBanks] = useState<number[]>([TA_BANK, TA_BANK, TA_BANK, TA_BANK, TA_BANK]);
  const [tokens, setTokens] = useState<number[]>([0, 0, 0, 0, 0]);
  const [round, setRound] = useState(1);
  const [bid, setBid] = useState(0);
  const [last, setLast] = useState<{ bids: number[]; line: string } | null>(null);
  const styleRef = useState(() => Array.from({ length: 5 }, () => ({ aggro: Math.random() })))[0];

  const submit = () => {
    const r = rng();
    const bids: number[] = [bid];
    for (let p = 1; p < 5; p++) {
      const opts = TA_BIDS.filter((b) => b <= banks[p]);
      const a = styleRef[p].aggro;
      let b: number;
      if (r() < 0.12) b = 0;
      else {
        const weights = opts.map((x) => Math.exp((x / 600) * (a * 6 - 2)) + (x === 0 ? 0.5 : 0));
        const total = weights.reduce((x, y) => x + y, 0);
        let t = r() * total;
        b = 0;
        for (let k = 0; k < opts.length; k++) { t -= weights[k]; if (t <= 0) { b = opts[k]; break; } }
      }
      bids.push(b);
    }
    const res = taResolve(bids);
    const nb = banks.map((x, i) => x - bids[i]);
    const nt = tokens.slice();
    if (res.winner !== null) nt[res.winner] += 1;
    const line = res.voided ? `Round ${round}: tie at ${(res.top / 10).toFixed(1)}s — the auction is void.` : res.winner === null ? `Round ${round}: nobody held past the countdown.` : `Round ${round}: ${TA_NAMES[res.winner]} wins the token at ${(res.top / 10).toFixed(1)}s.`;
    setBanks(nb);
    setTokens(nt);
    setLast({ bids, line });
    setBid(0);
    if (round >= TA_ROUNDS) setStage('done');
    else setRound(round + 1);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={() => setStage('play')} startLabel="Open the first auction"
          steps={['You and four house bidders each hold a private bank of 60 seconds, spent across twelve auctions.', 'Each auction everyone secretly bids a slice of time: 0, 1, 2, 3, 5, 8 or 12 seconds. You may never bid more than your bank.', 'The highest bid wins the token; a tie for highest voids the auction. Everyone’s time is spent either way.', 'After twelve auctions, most tokens wins (ties broken by more time left in the bank).']}>
          <p className="card-note">At this table the hold-to-bid button becomes a sealed bid from the same ladder of times.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const order = [0, 1, 2, 3, 4].sort((a, b) => tokens[b] - tokens[a] || banks[b] - banks[a]);
    const pos = order.indexOf(0) + 1;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={`Place ${pos}`} tone={pos === 1 ? 'cure' : pos <= 2 ? 'b' : 'v'} title={pos === 1 ? 'Most tokens at the end.' : `You finish ${pos}${pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'}.`}
          reason={`${tokens[0]} token${tokens[0] === 1 ? '' : 's'} with ${(banks[0] / 10).toFixed(1)} seconds left in your bank.`}
          stats={[{ label: 'Tokens', value: String(tokens[0]) }, { label: 'Time left', value: `${(banks[0] / 10).toFixed(1)}s` }]}
          onAgain={() => { setBanks([TA_BANK, TA_BANK, TA_BANK, TA_BANK, TA_BANK]); setTokens([0, 0, 0, 0, 0]); setRound(1); setLast(null); setStage('intro'); }} onBack={onBack}>
          <ScoreLines rows={order.map((p) => ({ name: TA_NAMES[p], value: `${tokens[p]} tokens · ${(banks[p] / 10).toFixed(1)}s left`, me: p === 0 }))} />
        </MResult>
      </MFrame>
    );
  }
  const myOpts = TA_BIDS.filter((b) => b <= banks[0]);
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Auction {round} of {TA_ROUNDS}</span>
          <span className="solo-strip-sub">Your bank: {(banks[0] / 10).toFixed(1)}s · tokens: {tokens[0]}</span>
        </div>
        <span className="chip chip-felt">Sealed bids</span>
      </div>
      <section className="paper">
        <h3 className="card-title">How much time will you bid?</h3>
        <Picks options={myOpts.map((b) => ({ v: b, l: b === 0 ? 'sit out' : `${(b / 10).toFixed(1)}s` }))} value={bid} onPick={(v) => setBid(v as number)} />
        <button className="btn btn-ink btn-block" style={{ marginTop: 12 }} onClick={submit}>Hold for {(bid / 10).toFixed(1)}s</button>
        {last && (
          <div className="ta-last">
            <p className={cn('eq-feedback', last.line.includes('You') ? 'ok' : 'muted')} aria-live="polite">{last.line}</p>
            <ScoreLines rows={TA_NAMES.map((n, p) => ({ name: `${n} bid`, value: `${(last.bids[p] / 10).toFixed(1)}s`, me: p === 0 }))} />
          </div>
        )}
      </section>
      <section className="paper">
        <h3 className="card-title">The table</h3>
        <ScoreLines rows={TA_NAMES.map((n, p) => ({ name: n, value: `${tokens[p]} tokens · ${(banks[p] / 10).toFixed(1)}s`, me: p === 0 }))} />
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* The Well — press the bricks that spell FIND THE KEY                  */
/* ------------------------------------------------------------------ */

const WELL_PHRASE = 'FINDTHEKEY';
const WELL_WORDS: Record<string, string[]> = {
  F: ['Fox', 'Flame', 'Feather', 'Fork'], I: ['Ink', 'Island', 'Ivory', 'Ivy'], N: ['Nest', 'Nail', 'Noble', 'Net'], D: ['Door', 'Drum', 'Dew', 'Dice'],
  T: ['Tent', 'Table', 'Tide', 'Thorn'], H: ['Hat', 'Honey', 'Harbour', 'Harp'], E: ['Egg', 'Elm', 'Echo', 'Ember'], K: ['Kite', 'Key', 'Kettle', 'King'], Y: ['Yarn', 'Yacht', 'Yolk', 'Yew'],
  A: ['Anchor', 'Ash', 'Antler'], B: ['Bell', 'Bark'], C: ['Candle', 'Coin'], G: ['Gate', 'Grain'], L: ['Lamp', 'Leaf'], M: ['Mask', 'Moon'], O: ['Owl', 'Orchard'], P: ['Pear', 'Pearl'], R: ['Rain', 'Rope'], S: ['Star', 'Salt'], W: ['Well', 'Wind'],
};
const WELL_LIMIT = 60000;

export function TheWellGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [bricks, setBricks] = useState<string[]>([]);
  const [found, setFound] = useState<boolean[]>([]);
  const [pos, setPos] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const [solved, setSolved] = useState(false);
  const now = useNow(200);

  const begin = () => {
    const r = rng();
    const need: string[] = [];
    for (const ch of WELL_PHRASE) {
      const opts = WELL_WORDS[ch];
      need.push(pick(opts, r));
      if (r() < 0.4) need.push(pick(opts, r));
    }
    const pool = new Set(need);
    const others = 'ABCGLMOPRSW'.split('').flatMap((k) => WELL_WORDS[k]);
    while (pool.size < 26) pool.add(pick(others, r));
    const list = shuffle([...pool], r).slice(0, 26);
    setBricks(list);
    setFound(new Array(list.length).fill(false));
    setPos(0);
    setFlash(null);
    setSolved(false);
    setDeadline(Date.now() + WELL_LIMIT);
    setStage('play');
  };
  useEffect(() => {
    if (stage === 'play' && !solved && now >= deadline) {
      setSolved(false);
      setStage('done');
    }
  }, [now, deadline, stage, solved]);

  const tap = (i: number) => {
    if (stage !== 'play' || solved) return;
    if (found[i]) return;
    const need = WELL_PHRASE[pos];
    if (bricks[i].toUpperCase().startsWith(need)) {
      const nf = found.slice();
      nf[i] = true;
      setFound(nf);
      setFlash({ ok: true, text: `${bricks[i]} — ${need} for the phrase.` });
      if (pos + 1 >= WELL_PHRASE.length) {
        setSolved(true);
        setStage('done');
      } else setPos(pos + 1);
    } else {
      setDeadline((d) => d - 4000);
      setFlash({ ok: false, text: `${bricks[i]} is wrong — the water rises. 4 seconds lost.` });
    }
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Enter the chamber"
          steps={['A wall of 26 picture bricks, each named on its face, and one phrase hidden in the bricks: FIND THE KEY.', 'Tap a brick whose name starts with the next letter of the phrase. The phrase fills in letter by letter.', 'A wrong brick costs 4 seconds as the well fills. 60 seconds in all.']}>
          <p className="card-note">At this table the picture bricks are word bricks, and the safe opens when the ten letters of FIND THE KEY are spelled.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const remain = Math.max(0, deadline - now);
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={solved ? 'Safe open' : 'Well filled'} tone={solved ? 'cure' : 'v'} title={solved ? 'FIND THE KEY.' : 'The water won.'}
          reason={solved ? `The word bricks spelled the phrase with ${fmtClock(remain)} to spare.` : `You reached ${pos} of ${WELL_PHRASE.length} letters before the water rose.`}
          stats={[{ label: 'Letters found', value: `${pos + (solved ? 1 : 0)} / ${WELL_PHRASE.length}` }, { label: 'Time left', value: fmtClock(remain) }]}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  const remain = Math.max(0, deadline - now);
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Spell FIND THE KEY</span>
          <span className="solo-strip-sub">Next letter: <b>{WELL_PHRASE[pos]}</b> · wrong bricks cost 4 seconds</span>
        </div>
        <span className={cn('solo-clock display num', remain <= 10000 && 'urgent')}>{fmtClock(remain)}</span>
      </div>
      <section className="paper well-phrase" aria-label="Phrase progress">
        {WELL_PHRASE.split('').map((ch, i) => (
          <span key={i} className={cn('well-letter', i < pos && 'on', i === pos && 'now')}>{i < pos ? ch : i === pos ? '?' : '·'}</span>
        ))}
      </section>
      {flash && <p className={cn('eq-feedback', flash.ok ? 'ok' : 'bad')} aria-live="polite">{flash.text}</p>}
      <section className="paper well-bricks">
        {bricks.map((b, i) => (
          <button key={i} type="button" className={cn('well-brick', found[i] && 'on')} onClick={() => tap(i)} disabled={found[i]}>{b}</button>
        ))}
      </section>
    </MFrame>
  );
}

export { pick };
