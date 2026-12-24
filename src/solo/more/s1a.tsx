import { useEffect, useRef, useState } from 'react';
import { MFrame, MIntro, MResult, Picks, ScoreLines, rng, pick, shuffle, type MProps } from './kit';
import { useNow } from '../../components/ui';
import { cn, fmtClock, fmtTotal } from '../../lib/util';
import { useBest } from '../kit';
import type { Rnd } from '../../lib/rng';

/* ------------------------------------------------------------------ */
/* Rules Race — you and three house racers                             */
/* ------------------------------------------------------------------ */

const RR_DIE = ['1', '1', '2', '3', 'P', 'E'] as const;
const RR_RULES = [
  { name: 'Steady', desc: 'Your 1s count as 2.' },
  { name: 'Lucky', desc: 'Your first prison is ignored.' },
  { name: 'Sprinter', desc: '+1 to every number you roll, but offices give nothing.' },
];
interface Racer {
  name: string;
  pos: number;
  prison: boolean;
  escapes: number;
  rule: number;
  luckyUsed: boolean;
  place: number | null;
  me: boolean;
}
const RR_COLORS = ['#F3E7CE', '#EA5A36', '#E2B04A', '#7FA8D9'];
const RR_GOAL = 20;
const RR_OFFICES = [5, 10, 15];
const RR_PAY = [3, 2, 1, -1];

function rrRoll(rc: Racer, r: Rnd, logs: string[]) {
  const die = RR_DIE[Math.floor(r() * 6)];
  if (rc.prison) {
    if (die === 'E') {
      rc.prison = false;
      logs.push(`${rc.name} rolls Escape and walks out of prison.`);
    } else logs.push(`${rc.name} is in prison and rolls ${die === 'P' ? 'Prison' : die}.`);
    return;
  }
  if (die === 'P') {
    if (rc.rule === 1 && !rc.luckyUsed) {
      rc.luckyUsed = true;
      logs.push(`${rc.name} rolls Prison — Lucky rule ignores it.`);
    } else {
      rc.prison = true;
      logs.push(`${rc.name} rolls Prison and is locked up.`);
    }
    return;
  }
  if (die === 'E') {
    rc.escapes += 1;
    logs.push(`${rc.name} rolls Escape and pockets a card.`);
    return;
  }
  let n = Number(die);
  if (rc.rule === 0 && n === 1) n = 2;
  if (rc.rule === 2) n += 1;
  rc.pos = Math.min(RR_GOAL, rc.pos + n);
  let extra = '';
  if (rc.rule !== 2 && RR_OFFICES.includes(rc.pos)) {
    rc.escapes += 1;
    extra = ' Lands on an office and takes an escape card.';
  }
  logs.push(`${rc.name} rolls ${die}, moves to ${rc.pos}.${extra}`);
}

export function RulesRaceGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'pick' | 'play' | 'done'>('intro');
  const [rule, setRule] = useState(0);
  const [racers, setRacers] = useState<Racer[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const placeRef = useRef(1);

  const begin = () => {
    const r = rng();
    placeRef.current = 1;
    setRacers([
      { name: 'You', pos: 0, prison: false, escapes: 0, rule, luckyUsed: false, place: null, me: true },
      { name: 'House 1', pos: 0, prison: false, escapes: 0, rule: Math.floor(r() * 3), luckyUsed: false, place: null, me: false },
      { name: 'House 2', pos: 0, prison: false, escapes: 0, rule: Math.floor(r() * 3), luckyUsed: false, place: null, me: false },
      { name: 'House 3', pos: 0, prison: false, escapes: 0, rule: Math.floor(r() * 3), luckyUsed: false, place: null, me: false },
    ]);
    setLogs(['The race is on. First to 20 takes first place.']);
    setStage('play');
  };

  const roll = () => {
    const r = rng();
    const next = racers.map((x) => ({ ...x }));
    const out: string[] = [];
    for (const rc of next) {
      if (rc.place !== null) continue;
      rrRoll(rc, r, out);
      if (rc.pos >= RR_GOAL) {
        rc.place = placeRef.current++;
        out.push(`${rc.name} finishes in place ${rc.place}!`);
      }
    }
    setRacers(next);
    setLogs((l) => [...out, ...l].slice(0, 8));
    if (next.every((x) => x.place !== null)) setStage('done');
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={() => setStage('pick')} startLabel="Write your rule"
          steps={['Four racers, 20 spaces, four offices. Roll the die: 1, 1, 2, 3, Prison, Escape.', 'Prison costs your turns until you roll Escape. Offices hand out escape cards.', 'Pick one personal rule before the start. First home earns 3 pieces, then 2, 1, and last loses 1.']}>
          <p className="card-note">At this table you race three house racers. Personal rules are chosen from three clear cards rather than free text.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'pick') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <section className="paper setup-slip">
          <span className="stamp stamp-ink">Your personal rule</span>
          <h1 className="display setup-title">Pick the rule only you play by.</h1>
          <div className="stack-sm">
            {RR_RULES.map((r, i) => (
              <button key={i} className={cn('m-opt', rule === i && 'on')} onClick={() => setRule(i)}>
                <b>{r.name}</b>
                <span>{r.desc}</span>
              </button>
            ))}
          </div>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 8 }} onClick={begin}>
            Start the race
          </button>
        </section>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const me = racers[0];
    const pieces = RR_PAY[(me.place ?? 4) - 1] ?? -1;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={`Place ${me.place}`} tone={pieces > 0 ? 'b' : 'v'} title={me.place === 1 ? 'First across the line.' : pieces > 0 ? 'On the podium.' : 'Last home.'}
          reason={`You finish in place ${me.place} and ${pieces > 0 ? `earn ${pieces} pieces` : 'lose 1 piece'}.`}
          stats={[{ label: 'Your place', value: `${me.place} / 4` }, { label: 'Pieces', value: pieces > 0 ? `+${pieces}` : String(pieces) }]}
          onAgain={() => { setStage('intro'); }} onBack={onBack}>
          <ScoreLines rows={[...racers].sort((a, b) => (a.place ?? 9) - (b.place ?? 9)).map((x) => ({ name: x.name, value: `#${x.place}${x.rule >= 0 ? ' · ' + RR_RULES[x.rule].name : ''}`, me: x.me }))} />
        </MResult>
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <section className="paper rr-card">
        <div className="rr-track">
          {Array.from({ length: RR_GOAL }, (_, i) => (
            <div key={i} className={cn('rr-cell', RR_OFFICES.includes(i + 1) && 'office', i + 1 === RR_GOAL && 'goal')}>
              <span className="rr-num num">{i + 1}</span>
              <span className="rr-dots">
                {racers.map((rc, k) => (rc.place === null && rc.pos === i + 1 ? <i key={k} style={{ background: RR_COLORS[k] }} /> : null))}
              </span>
            </div>
          ))}
        </div>
        <div className="rr-legend">
          {racers.map((rc, k) => (
            <span key={k} className={cn('rr-tag', rc.me && 'me')}>
              <i style={{ background: RR_COLORS[k] }} /> {rc.name}: {rc.pos}{rc.prison ? ' (prison)' : ''}{rc.place ? ` · #${rc.place}` : ''}
            </span>
          ))}
        </div>
      </section>
      <div className="cta-dock dock-block" style={{ paddingTop: 4 }}>
        <div>
          <button className="btn btn-v btn-lg btn-block" onClick={roll}>Roll the die</button>
          <p className="dock-note">Your rule: {RR_RULES[rule].name} — {RR_RULES[rule].desc}</p>
        </div>
      </div>
      <section className="paper rr-log" aria-live="polite">
        {logs.slice(0, 6).map((l, i) => (
          <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>
        ))}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Secret Number — one-detective case file                             */
/* ------------------------------------------------------------------ */

type Ticket = 0 | 1 | 2 | 3;
const T_NAME = ['Plus', 'Multiply', 'Divide', 'Zero'];
const T_SYM = ['+', '×', '÷', '○'];
const SN_LABELS = ['A', 'B', 'C', 'D'];

export function contactValue(t: Ticket, x: number, y: number): number {
  const lo = Math.min(x, y);
  const hi = Math.max(x, y);
  if (t === 0) return x + y;
  if (t === 1) return (x * y) % 10;
  if (t === 2) return Math.floor(hi / lo);
  let z = 0;
  for (let k = lo + 1; k < hi; k++) for (const ch of String(k)) if (ch === '0') z++;
  return z;
}
interface Contact {
  a: number;
  b: number;
  t: Ticket;
  res: number;
}
const SN_LO = 10;
const SN_HI = 39;

export function countSecretSolutions(cs: Contact[], cap = 2): number {
  let count = 0;
  const okPair = (a: number, b: number) =>
    cs.every((c) => {
      if (c.a > 1 || c.b > 1) return true;
      return contactValue(c.t, c.a === 0 ? a : b, c.a === 1 ? a : b) === c.res;
    });
  for (let a = SN_LO; a <= SN_HI; a++) {
    for (let b = SN_LO; b <= SN_HI; b++) {
      if (b === a) continue;
      if (!okPair(a, b)) continue;
      for (let c = SN_LO; c <= SN_HI; c++) {
        if (c === a || c === b) continue;
        const cc = cs.every((k) => {
          if (k.a > 2 || k.b > 2) return true;
          const v = [a, b, c];
          return contactValue(k.t, v[k.a], v[k.b]) === k.res;
        });
        if (!cc) continue;
        for (let d = SN_LO; d <= SN_HI; d++) {
          if (d === a || d === b || d === c) continue;
          const v = [a, b, c, d];
          if (cs.every((k) => contactValue(k.t, v[k.a], v[k.b]) === k.res)) {
            count++;
            if (count >= cap) return count;
          }
        }
      }
    }
  }
  return count;
}

export function makeSecretCase(seed: number): { numbers: number[]; contacts: Contact[] } {
  const r = rng(seed);
  const pairs: [number, number][] = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
  for (let attempt = 0; attempt < 400; attempt++) {
    const nums: number[] = [];
    while (nums.length < 4) {
      const n = SN_LO + Math.floor(r() * (SN_HI - SN_LO + 1));
      if (!nums.includes(n)) nums.push(n);
    }
    const count = attempt < 120 ? 5 : 6;
    const chosen = shuffle(pairs, r).slice(0, count);
    const contacts: Contact[] = chosen.map(([a, b]) => {
      const roll = r();
      const t = (roll < 0.45 ? 0 : roll < 0.8 ? 2 : roll < 0.95 ? 1 : 3) as Ticket;
      return { a, b, t, res: contactValue(t, nums[a], nums[b]) };
    });
    if (countSecretSolutions(contacts, 2) === 1) return { numbers: nums, contacts };
  }
  // guaranteed-unique fallback: all six sum contacts plus one last-digit contact
  const nums = [14, 23, 31, 37];
  const contacts: Contact[] = pairs.map(([a, b]) => ({ a, b, t: 0 as Ticket, res: nums[a] + nums[b] }));
  contacts.push({ a: 0, b: 1, t: 1, res: (nums[0] * nums[1]) % 10 });
  return { numbers: nums, contacts };
}

function contactText(c: Contact): string {
  const [x, y] = [SN_LABELS[c.a], SN_LABELS[c.b]];
  if (c.t === 0) return `${x} + ${y} → sum = ${c.res}`;
  if (c.t === 1) return `${x} × ${y} → last digit = ${c.res}`;
  if (c.t === 2) return `${x} ÷ ${y} → larger ÷ smaller, rounded down = ${c.res}`;
  return `${x} ○ ${y} → zero digits strictly between them = ${c.res}`;
}

export function SecretNumberGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [cs, setCs] = useState<Contact[]>([]);
  const [nums, setNums] = useState<number[]>([]);
  const [guess, setGuess] = useState<string[]>(['', '', '', '']);
  const [attempts, setAttempts] = useState(0);
  const [msg, setMsg] = useState('');
  const [solved, setSolved] = useState(false);
  const [best, submitBest] = useBest('secret-number');

  const begin = () => {
    const c = makeSecretCase(Math.floor(Math.random() * 1e9));
    setCs(c.contacts);
    setNums(c.numbers);
    setGuess(['', '', '', '']);
    setAttempts(0);
    setMsg('');
    setSolved(false);
    setStage('play');
  };

  const check = () => {
    const vals = guess.map((g) => Number(g));
    if (vals.some((v) => !Number.isInteger(v) || v < SN_LO || v > SN_HI)) {
      setMsg(`Every number is a whole number from ${SN_LO} to ${SN_HI}.`);
      return;
    }
    if (new Set(vals).size !== 4) {
      setMsg('All four numbers are different.');
      return;
    }
    const right = vals.filter((v, i) => v === nums[i]).length;
    setAttempts((a) => a + 1);
    if (right === 4) {
      submitBest(attempts + 1);
      setSolved(true);
      setStage('done');
    } else {
      setMsg(`${right} of 4 right. Every contact on the case file still holds — check each one again.`);
    }
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Open the case file"
          steps={[`Four players each hold a different secret number from ${SN_LO} to ${SN_HI}. Nobody sees any of them — not even their own.`, 'Contact tickets tell you only about a pair: Plus is the sum, Multiply the last digit, Divide the larger by the smaller (rounded down), Zero counts zero digits strictly between them.', 'Work out all four numbers from the contact results and enter them below. Fewer attempts is better.']}>
          <p className="card-note">At this table the contacts have already happened: you are the detective reading their case file.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Case closed" tone={solved ? 'cure' : 'v'} title={solved ? 'All four numbers, right.' : 'The case file stays open.'}
          reason={solved ? `You cracked it in ${attempts} attempt${attempts === 1 ? '' : 's'}. The numbers were ${nums.join(', ')}.` : `The numbers were ${nums.join(', ')}.`}
          stats={[{ label: 'Attempts', value: String(attempts) }, { label: 'Numbers', value: nums.join(' · ') }]}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Case file · four secret numbers</span>
          <span className="solo-strip-sub">Attempts so far: {attempts}{best !== null ? ` · best ${best}` : ''}</span>
        </div>
      </div>
      <section className="paper sn-file">
        <h3 className="card-title">Contact results</h3>
        <ul className="sn-clues">
          {cs.map((c, i) => (
            <li key={i}><span className="sn-sym">{T_SYM[c.t]}</span>{contactText(c)}<em>{T_NAME[c.t]}</em></li>
          ))}
        </ul>
      </section>
      <section className="paper">
        <div className="sn-inputs">
          {SN_LABELS.map((L, i) => (
            <label key={L} className="sn-input">
              <span>{L}</span>
              <input className="input" inputMode="numeric" value={guess[i]} onChange={(e) => setGuess(guess.map((g, k) => (k === i ? e.target.value.replace(/[^0-9]/g, '').slice(0, 2) : g)))} aria-label={`Number for player ${L}`} />
            </label>
          ))}
        </div>
        {msg && <p className="eq-feedback bad" aria-live="polite">{msg}</p>}
        <div className="btn-row" style={{ marginTop: 8 }}>
          <button className="btn btn-ink" onClick={check}>Check my four numbers</button>
          <button className="btn btn-line btn-sm" onClick={() => { setSolved(false); setStage('done'); }}>Give up</button>
        </div>
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Zoo — auction for a hidden pattern                                  */
/* ------------------------------------------------------------------ */

const Z_ANIMALS = [
  { n: 'Lion', g: 'L', c: '#E2B04A' },
  { n: 'Monkey', g: 'M', c: '#B58BC9' },
  { n: 'Zebra', g: 'Z', c: '#7FA8D9' },
  { n: 'Panda', g: 'P', c: '#3F9488' },
  { n: 'Tiger', g: 'T', c: '#EA5A36' },
];
interface ZPat {
  wish: number[];
  x: number;
  y: number;
}
function zPat(r: Rnd): ZPat {
  const wish = [Math.floor(r() * 5), Math.floor(r() * 5), Math.floor(r() * 5)];
  let x = Math.floor(r() * 5);
  let y = Math.floor(r() * 5);
  while (y === x) y = Math.floor(r() * 5);
  return { wish, x, y };
}
export function zooScore(grid: number[], pat: ZPat): number {
  const cnt = [0, 0, 0, 0, 0];
  for (const a of grid) if (a >= 0) cnt[a]++;
  const wishCnt = [0, 0, 0, 0, 0];
  for (const a of pat.wish) wishCnt[a]++;
  let s = 0;
  for (let i = 0; i < 5; i++) s += 2 * Math.min(cnt[i], wishCnt[i]);
  if (cnt[pat.x] > cnt[pat.y]) s += 4;
  return s;
}
const Z_ROUNDS = 8;

export function ZooGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'bid' | 'place' | 'reveal' | 'done'>('intro');
  const [grid, setGrid] = useState<number[]>(() => new Array(25).fill(-1));
  const [chips, setChips] = useState<number[]>([12, 12, 12]);
  const [pats, setPats] = useState<ZPat[]>([]);
  const [round, setRound] = useState(0);
  const [lots, setLots] = useState<number[][]>([[], []]);
  const [bidA, setBidA] = useState(0);
  const [bidB, setBidB] = useState(0);
  const [pending, setPending] = useState<number[]>([]);
  const [reveal, setReveal] = useState<{ lines: string[]; used: number; winner: number }>({ lines: [], used: 0, winner: 0 });
  const [final, setFinal] = useState<number[]>([]);

  const newLots = (r: Rnd) => [Array.from({ length: 3 }, () => Math.floor(r() * 5)), Array.from({ length: 3 }, () => Math.floor(r() * 5))];

  const begin = () => {
    const r = rng();
    setGrid(new Array(25).fill(-1));
    setChips([12, 12, 12]);
    setPats([zPat(r), zPat(r), zPat(r)]);
    setRound(0);
    setLots(newLots(r));
    setBidA(1);
    setBidB(0);
    setStage('bid');
  };

  const finishRound = (g: number[], ch: number[], nextRound: number, logs: string[]) => {
    if (nextRound >= Z_ROUNDS || g.every((c) => c >= 0)) {
      setFinal(pats.map((p) => zooScore(g, p)));
      setReveal({ lines: logs, used: 0, winner: 0 });
      setStage('done');
      return;
    }
    const r = rng();
    setLots(newLots(r));
    setRound(nextRound);
    setBidA(ch[0] > 0 ? 1 : 0);
    setBidB(0);
    setReveal((rv) => ({ ...rv, lines: logs }));
    setStage('bid');
  };

  const botPlace = (g: number[], botIdx: number, tiles: number[], r: Rnd): number[] => {
    const out = g.slice();
    const pat = pats[botIdx];
    for (const t of tiles) {
      const empties = out.map((c, i) => (c < 0 ? i : -1)).filter((i) => i >= 0);
      if (!empties.length) break;
      let bestC = empties[0];
      let bestV = -Infinity;
      for (const c of empties) {
        out[c] = t;
        const v = zooScore(out.filter((x) => x >= 0), pat) + r() * 0.6 - Math.abs((c % 5) - 2) * 0.1;
        out[c] = -1;
        if (v > bestV) {
          bestV = v;
          bestC = c;
        }
      }
      out[bestC] = t;
    }
    return out;
  };

  const submitBid = () => {
    if (bidA + bidB > chips[0] || bidA + bidB < 1) return;
    const r = rng();
    const b: [number, number][] = [[bidA, bidB]];
    for (let k = 1; k <= 2; k++) {
      const a = Math.min(chips[k], Math.floor(r() * 3));
      const bb = Math.min(chips[k] - a, Math.floor(r() * 3));
      b.push([a, bb]);
    }
    const totA = b[0][0] + b[1][0] + b[2][0];
    const totB = b[0][1] + b[1][1] + b[2][1];
    const used = totA <= totB ? 0 : 1;
    const bidsOnUsed = b.map((x) => x[used]);
    const top = Math.max(...bidsOnUsed);
    const winners = [0, 1, 2].filter((i) => bidsOnUsed[i] === top);
    const winner = pick(winners, r);
    const nch = chips.map((c, i) => c - b[i][0] - b[i][1]);
    setChips(nch);
    const logs = [
      `Round ${round + 1}: bids on lot A ${b[0][0]}/${b[1][0]}/${b[2][0]}, lot B ${b[0][1]}/${b[1][1]}/${b[2][1]}.`,
      `Lot ${used === 0 ? 'A' : 'B'} was used (fewer chips). ${winner === 0 ? 'You' : `House ${winner}`} won it at ${top} chip${top === 1 ? '' : 's'}.`,
    ];
    if (winner === 0) {
      setPending(lots[used]);
      setReveal({ lines: logs, used, winner });
      setStage('place');
    } else {
      const g2 = botPlace(grid, winner, lots[used], r);
      setGrid(g2);
      finishRound(g2, nch, round + 1, logs);
    }
  };

  const tapCell = (i: number) => {
    if (stage !== 'place' || grid[i] >= 0 || pending.length === 0) return;
    const g = grid.slice();
    const [tile, ...rest] = pending;
    g[i] = tile;
    setGrid(g);
    setPending(rest);
    if (rest.length === 0) finishRound(g, chips, round + 1, [...reveal.lines, `You placed ${lots[reveal.used].length} tiles.`]);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Take a bidding card"
          steps={['A 5×5 pen fills with five animals over eight rounds. You and two house bidders start with 12 chips each.', 'Every round two lots of three animals go up. Bid chips on either or both. The lot with the fewer chips across all bidders is the one used.', 'The top bidder on the used lot places its three tiles anywhere empty. When you win, tap squares to place them.', 'Score: 2 points for each animal matching your secret wish list (up to three), plus 4 if your condition holds.']}>
          <p className="card-note">At this table the auction is simplified: sealed bids on both lots at once, and house bidders have their own secret patterns.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done' || final.length) {
    if (stage !== 'done') return null;
    const me = final[0];
    const topScore = Math.max(...final);
    const win = me === topScore;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="The pen is full" tone={win ? 'cure' : 'v'} title={win ? 'Your pattern fits the pen.' : 'Someone else read the pen better.'}
          reason={`You scored ${me} point${me === 1 ? '' : 's'}.`}
          stats={[{ label: 'Your score', value: String(me) }, { label: 'House 1', value: String(final[1]) }, { label: 'House 2', value: String(final[2]) }]}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  const pat = pats[0];
  const wishCounts = [0, 0, 0, 0, 0];
  if (pat) for (const a of pat.wish) wishCounts[a]++;
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round + 1} of {Z_ROUNDS}</span>
          <span className="solo-strip-sub">Your chips: {chips[0]} · House: {chips[1]} / {chips[2]}</span>
        </div>
      </div>
      {pat && (
        <section className="paper z-pat">
          <b>Your secret pattern:</b> {wishCounts.map((c, i) => (c ? `${c}× ${Z_ANIMALS[i].n}` : '')).filter(Boolean).join(', ')} · condition: more {Z_ANIMALS[pat.x].n} than {Z_ANIMALS[pat.y].n}.
        </section>
      )}
      <section className="paper z-grid-wrap">
        <div className="z-grid">
          {grid.map((c, i) => (
            <button key={i} type="button" className={cn('z-cell', c >= 0 && 'filled', stage === 'place' && c < 0 && 'open')} style={c >= 0 ? { background: Z_ANIMALS[c].c } : undefined} onClick={() => tapCell(i)} disabled={stage !== 'place'} aria-label={c >= 0 ? Z_ANIMALS[c].n : 'Empty square'}>
              {c >= 0 ? Z_ANIMALS[c].g : ''}
            </button>
          ))}
        </div>
        {stage === 'place' && <p className="eq-feedback ok">You won the lot: tap a square to place {pending[0] !== undefined ? Z_ANIMALS[pending[0]].n : ''} ({pending.length} left).</p>}
      </section>
      {stage === 'bid' && (
        <section className="paper">
          <h3 className="card-title">This round’s lots</h3>
          <div className="z-lots">
            {[0, 1].map((li) => (
              <div className="z-lot" key={li}>
                <div className="z-lot-title">Lot {li === 0 ? 'A' : 'B'}</div>
                <div className="z-lot-tiles">{lots[li].map((a, k) => <span key={k} className="z-tile" style={{ background: Z_ANIMALS[a].c }}>{Z_ANIMALS[a].g}</span>)}</div>
                <Picks options={[0, 1, 2, 3].map((v) => ({ v, l: `${v} chip${v === 1 ? '' : 's'}`, off: v > chips[0] }))} value={li === 0 ? bidA : bidB} onPick={(v) => { if (v + (li === 0 ? bidB : bidA) <= chips[0]) li === 0 ? setBidA(v) : setBidB(v); }} />
              </div>
            ))}
          </div>
          <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} disabled={bidA + bidB < 1 || bidA + bidB > chips[0]} onClick={submitBid}>
            Seal the bids ({bidA + bidB} chip{bidA + bidB === 1 ? '' : 's'})
          </button>
          {reveal.lines.length > 0 && <p className="card-note">{reveal.lines[reveal.lines.length - 1]}</p>}
        </section>
      )}
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Hexagon — memorise the numbers, find the lines                      */
/* ------------------------------------------------------------------ */

export interface HexCell {
  q: number;
  r: number;
}
export const HEX_CELLS: HexCell[] = (() => {
  const out: HexCell[] = [];
  for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= 2) out.push({ q, r });
  return out;
})();
export const HEX_LINES: number[][] = (() => {
  const idx = new Map(HEX_CELLS.map((c, i) => [`${c.q},${c.r}`, i]));
  const seen = new Map<string, number[]>();
  const dirs = [[1, 0], [0, 1], [1, -1]];
  HEX_CELLS.forEach((c, i) => {
    for (const [dq, dr] of dirs) {
      const ids: number[] = [i];
      for (let k = 1; k <= 2; k++) {
        const j = idx.get(`${c.q + dq * k},${c.r + dr * k}`);
        if (j === undefined) break;
        ids.push(j);
      }
      if (ids.length === 3) seen.set(ids.slice().sort((a, b) => a - b).join(','), ids);
    }
  });
  return [...seen.values()];
})();

const HX_ROUNDS = 4;
const HX_STUDY_MS = 7000;
const HX_FIND_MS = 50000;

export function makeHexRound(r: Rnd): { nums: number[]; target: number } {
  for (let attempt = 0; attempt < 60; attempt++) {
    const nums = Array.from({ length: 19 }, () => 1 + Math.floor(r() * 9));
    const sums = HEX_LINES.map((l) => l.reduce((s, i) => s + nums[i], 0));
    const counts = new Map<number, number>();
    for (const s of sums) counts.set(s, (counts.get(s) || 0) + 1);
    const targets = [...counts.entries()].filter(([, c]) => c >= 2);
    if (targets.length) {
      const [target] = pick(targets, r);
      return { nums, target };
    }
  }
  return { nums: new Array(19).fill(5), target: 15 };
}

export function HexagonGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'study' | 'find' | 'roundEnd' | 'done'>('intro');
  const [round, setRound] = useState(0);
  const [nums, setNums] = useState<number[]>([]);
  const [target, setTarget] = useState(0);
  const [found, setFound] = useState<string[]>([]);
  const [sel, setSel] = useState<number[]>([]);
  const [deadline, setDeadline] = useState(0);
  const [totals, setTotals] = useState({ found: 0, possible: 0 });
  const [summary, setSummary] = useState<{ found: number; possible: number; cleared: boolean } | null>(null);
  const now = useNow(200);
  const finishing = useRef(false);

  const openRound = (idx: number) => {
    const data = makeHexRound(rng());
    const possible = HEX_LINES.filter((l) => l.reduce((s, i) => s + data.nums[i], 0) === data.target).length;
    setNums(data.nums);
    setTarget(data.target);
    setRound(idx);
    setFound([]);
    setSel([]);
    setSummary(null);
    finishing.current = false;
    setDeadline(Date.now() + HX_STUDY_MS);
    setStage('study');
  };
  const begin = () => {
    setTotals({ found: 0, possible: 0 });
    openRound(0);
  };
  const startFind = () => {
    setDeadline(Date.now() + HX_FIND_MS);
    setStage('find');
  };
  const endRound = (cleared: boolean) => {
    if (finishing.current) return;
    finishing.current = true;
    const possible = HEX_LINES.filter((l) => l.reduce((s, i) => s + nums[i], 0) === target).length;
    setSummary({ found: found.length, possible, cleared });
    setTotals((t) => ({ found: t.found + found.length, possible: t.possible + possible }));
    setStage('roundEnd');
  };
  useEffect(() => {
    if (stage === 'study' && now >= deadline) startFind();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, stage, deadline]);
  useEffect(() => {
    if (stage === 'find' && now >= deadline) endRound(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, stage, deadline]);

  const tap = (i: number) => {
    if (stage !== 'find') return;
    let next: number[];
    if (sel.includes(i)) next = sel.filter((x) => x !== i);
    else if (sel.length >= 3) return;
    else next = [...sel, i];
    setSel(next);
    if (next.length === 3) {
      const key = next.slice().sort((a, b) => a - b).join(',');
      const line = HEX_LINES.find((l) => l.slice().sort((a, b) => a - b).join(',') === key);
      const sum = next.reduce((s, x) => s + nums[x], 0);
      window.setTimeout(() => {
        if (!line) setSummary(null);
        setSel([]);
        if (line && sum === target) {
          setFound((f) => {
            const fk = line.slice().sort((a, b) => a - b).join(',');
            if (f.includes(fk)) return f;
            const nf = [...f, fk];
            const possible = HEX_LINES.filter((l) => l.reduce((s, k) => s + nums[k], 0) === target).length;
            if (nf.length === possible) window.setTimeout(() => endRound(true), 300);
            return nf;
          });
        }
      }, 220);
    }
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Show the first board"
          steps={['A hexagonal board of 19 cells flashes a number in each for seven seconds. Memorise them.', 'Then the numbers hide and a target appears. Find three cells in a straight line along the hex grid that add up to the target.', 'Tap three cells to claim a line. Every new line scores; four rounds, four targets.', 'At this table the buzzers are removed: find every line that adds up to the target before the 50-second clock.']}>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Four boards" tone="b" title={`${totals.found} lines found.`} reason={`Out of ${totals.possible} possible across four boards.`}
          stats={[{ label: 'Lines found', value: `${totals.found} / ${totals.possible}` }, { label: 'Boards', value: '4' }]} onAgain={begin} onBack={onBack} />
      </MFrame>
    );
  }
  if (stage === 'roundEnd' && summary) {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={summary.cleared ? 'Board cleared' : 'Time'} tone={summary.cleared ? 'b' : 'v'} title={summary.cleared ? 'Every line found.' : `${summary.found} of ${summary.possible} lines.`}
          reason={`Board ${round + 1} of ${HX_ROUNDS} · target ${target}.`}
          stats={[{ label: 'Found here', value: `${summary.found} / ${summary.possible}` }]}
          againLabel={round + 1 >= HX_ROUNDS ? 'See the tally' : `Next board (${round + 2} of ${HX_ROUNDS})`}
          onAgain={() => (round + 1 >= HX_ROUNDS ? setStage('done') : openRound(round + 1))} onBack={onBack} />
      </MFrame>
    );
  }
  const studying = stage === 'study';
  const remain = Math.max(0, deadline - now);
  const foundCells = new Set<number>();
  for (const fk of found) for (const i of HEX_LINES.find((l) => l.slice().sort((a, b) => a - b).join(',') === fk) || []) foundCells.add(i);
  const rows = [-2, -1, 0, 1, 2];
  const possible = HEX_LINES.filter((l) => l.reduce((s, i) => s + nums[i], 0) === target).length;
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">{studying ? 'Memorise the numbers' : `Make ${target}`}</span>
          <span className="solo-strip-sub">{studying ? 'Board ' + (round + 1) + ' of ' + HX_ROUNDS : `Found ${found.length} of ${possible} · tap three cells in a line`}</span>
        </div>
        <span className={cn('solo-clock display num', !studying && remain <= 10000 && 'urgent')}>{fmtClock(studying ? Math.min(remain, HX_STUDY_MS) : remain)}</span>
      </div>
      <section className="paper hx-card">
        <div className="hx-board" role="group" aria-label="Hexagon board">
          {rows.map((rr) => {
            const cells = HEX_CELLS.map((c, i) => ({ ...c, i })).filter((c) => c.r === rr).sort((a, b) => a.q - b.q);
            return (
              <div className="hx-row" key={rr}>
                {cells.map((c) => {
                  const on = sel.includes(c.i);
                  return (
                    <button key={c.i} type="button" className={cn('hx-cell', on && 'sel', foundCells.has(c.i) && 'found', !studying && 'hidden')} onClick={() => tap(c.i)} disabled={studying} aria-label={on ? 'selected' : 'cell'}>
                      {studying ? nums[c.i] : on ? nums[c.i] : '·'}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
        {studying ? (
          <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} onClick={startFind}>Hide the numbers — I’m ready</button>
        ) : (
          <p className="eq-feedback muted">{possible === 0 ? '' : found.length === possible ? 'Every line found!' : 'Three cells in a straight hex line, adding up to the target. Tap again to take one back.'}</p>
        )}
      </section>
      {!studying && found.length > 0 && (
        <div className="hx-found">
          {found.map((fk) => <span key={fk} className="chip">{fk.split(',').map((i) => nums[Number(i)]).join(' + ')} = {target}</span>)}
        </div>
      )}
      {!studying && (
        <div className="btn-row">
          <button className="btn btn-line-felt btn-sm" onClick={() => setSel([])} disabled={sel.length === 0}>Clear picks</button>
          <button className="btn btn-line-felt btn-sm" onClick={() => endRound(false)}>Finish this board</button>
        </div>
      )}
    </MFrame>
  );
}

export { fmtTotal };
