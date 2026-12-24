import { useState } from 'react';
import { MFrame, MIntro, MResult, Picks, ScoreLines, rng, pick, shuffle, sum, type MProps } from './kit';
import { useBest } from '../kit';
import { cn } from '../../lib/util';

/* ------------------------------------------------------------------ */
/* Halloween Monster — weapons, last blows and hidden victory points    */
/* ------------------------------------------------------------------ */

interface Monster { name: string; hp: number; max: number; vp: number; alive: boolean; color: string }
const HM_POOL = [3, 3, 4, 4, 5, 5, 6, 8];
const HM_ROUNDS = 6;

export function HalloweenMonsterGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [monsters, setMonsters] = useState<Monster[]>([]);
  const [hand, setHand] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [round, setRound] = useState(1);
  const [vp, setVp] = useState<[number, number]>([0, 0]);
  const [log, setLog] = useState<string[]>([]);

  const dealHand = (r: () => number) => Array.from({ length: 3 }, () => pick(HM_POOL, r));
  const begin = () => {
    const r = rng();
    const make = (name: string, hp: number, color: string): Monster => ({ name, hp, max: hp, vp: 4 + Math.floor(r() * 6), alive: true, color });
    setMonsters([make('Pumpkin', 12, '#E2B04A'), make('Ghost', 16, '#7FA8D9'), make('Witch', 20, '#B58BC9')]);
    setHand(dealHand(r));
    setPicked(null);
    setRound(1);
    setVp([0, 0]);
    setLog(['Six rounds. The house hunts the same monsters — the final blow takes the hidden victory points.']);
    setStage('play');
  };

  const finish = (ms: Monster[], v: [number, number], l: string[]) => {
    setMonsters(ms);
    setVp(v);
    setLog(l.slice(0, 6));
    setStage('done');
  };

  const attack = (mi: number) => {
    if (picked === null) return;
    const r = rng();
    const ms = monsters.map((m) => ({ ...m }));
    const v: [number, number] = [vp[0], vp[1]];
    const logs: string[] = [];
    const target = ms[mi];
    if (!target.alive) return;
    target.hp -= picked;
    logs.unshift(`You hit the ${target.name} for ${picked}.`);
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      v[0] += target.vp;
      logs.unshift(`The ${target.name} falls to you — ${target.vp} victory points!`);
    }
    // the house answers
    const alive = ms.filter((m) => m.alive);
    if (alive.length) {
      const dmg = 3 + Math.floor(r() * 4);
      const pickM = alive.slice().sort((a, b) => a.hp - b.hp + (r() - 0.5))[0];
      pickM.hp -= dmg;
      logs.unshift(`The house hits the ${pickM.name} for ${dmg}.`);
      if (pickM.hp <= 0) {
        pickM.hp = 0;
        pickM.alive = false;
        v[1] += pickM.vp;
        logs.unshift(`The house takes the ${pickM.name} — ${pickM.vp} victory points.`);
      }
    }
    if (ms.every((m) => !m.alive) || round >= HM_ROUNDS) {
      finish(ms, v, logs);
      return;
    }
    setMonsters(ms);
    setVp(v);
    setRound(round + 1);
    setHand(dealHand(r));
    setPicked(null);
    setLog([...logs, ...log].slice(0, 6));
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Enter the field"
          steps={['Three monsters share one battlefield (12, 16 and 20 health), each carrying hidden victory points worth 4 to 9.', 'Six rounds. Each round you are dealt three weapon cards (damage 3 to 8); pick one, then pick the monster to hit.', 'The house strikes back each round with a weapon of its own, and it also likes to finish wounded monsters.', 'The blow that drops a monster to zero takes its victory points. Most points after six rounds wins.']}>
          <p className="card-note">At this table Halloween Monster is you against one house hunter; alliances and card battles are folded into plain damage.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const win = vp[0] > vp[1];
    const tie = vp[0] === vp[1];
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="The field is quiet" tone={win ? 'cure' : tie ? 'b' : 'v'} title={win ? 'The monsters fell your way.' : tie ? 'Dead even.' : 'The house took the points.'}
          reason={`You collected ${vp[0]} victory points; the house collected ${vp[1]}.`}
          stats={[{ label: 'Your points', value: String(vp[0]) }, { label: 'House', value: String(vp[1]) }]}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round} of {HM_ROUNDS}</span>
          <span className="solo-strip-sub">{picked === null ? 'Pick one weapon card.' : 'Now pick the monster to hit.'}</span>
        </div>
        <span className="chip chip-felt">You {vp[0]} · House {vp[1]}</span>
      </div>
      <div className="hm-monsters">
        {monsters.map((m, i) => (
          <button key={m.name} type="button" className={cn('paper hm-mon', picked !== null && m.alive && 'target', !m.alive && 'dead')} onClick={() => attack(i)} disabled={picked === null || !m.alive}>
            <span className="hm-name">{m.name}</span>
            <span className="hm-bar"><i style={{ width: `${(m.hp / m.max) * 100}%`, background: m.color }} /></span>
            <span className="hm-num num">{m.alive ? `${m.hp} / ${m.max} health` : `down · +${m.vp} VP`}</span>
            <span className="hm-vp">{m.alive ? 'VP hidden' : `${m.vp} victory points taken`}</span>
          </button>
        ))}
      </div>
      <section className="paper">
        <h3 className="card-title">Your weapons</h3>
        <Picks options={hand.map((d, k) => ({ v: k, l: `${d} damage` }))} value={picked} onPick={(v) => setPicked(picked === v ? null : (v as number))} />
        <p className="eq-feedback muted">{picked === null ? 'Three cards: pick the damage you want to swing.' : `Swinging for ${hand[picked]} — tap a living monster.`}</p>
      </section>
      <section className="paper rr-log" aria-live="polite">
        {log.slice(0, 4).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Sniper Hold'em — numbers poker with one shot at a hand              */
/* ------------------------------------------------------------------ */

export type PokerKey = number[];
export function pokerKey(cards: number[]): PokerKey {
  const cnt = new Map<number, number>();
  for (const c of cards) cnt.set(c, (cnt.get(c) || 0) + 1);
  const groups = [...cnt.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const ranks = [...new Set(cards)].sort((a, b) => a - b);
  const straightTop = (): number => {
    for (let s = 10; s >= 5; s--) {
      let ok = true;
      for (let k = 0; k < 5; k++) if (!cnt.has(s - k)) { ok = false; break; }
      if (ok) return s;
    }
    return 0;
  };
  if (groups[0][1] === 4) return [7, groups[0][0], groups[1]?.[0] ?? 0];
  if (groups[0][1] === 3 && groups[1]?.[1] >= 2) return [6, groups[0][0], groups[1][0]];
  const st = straightTop();
  if (st) return [5, st, 0];
  if (groups[0][1] === 3) return [4, groups[0][0], groups[1][0], groups[2]?.[0] ?? 0];
  const pairs = groups.filter((g) => g[1] === 2).map((g) => g[0]).sort((a, b) => b - a);
  if (pairs.length >= 2) return [3, pairs[0], pairs[1], groups.find((g) => g[1] === 1)?.[0] ?? 0];
  if (pairs.length === 1) {
    const kick = ranks.filter((r) => r !== pairs[0]).sort((a, b) => b - a).slice(0, 3);
    return [2, pairs[0], ...kick];
  }
  return [1, ...ranks.sort((a, b) => b - a).slice(0, 5)];
}
export function cmpKey(a: PokerKey, b: PokerKey): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x - y;
  }
  return 0;
}
export function bestKey(cards: number[]): PokerKey {
  // every card counts: for 6 cards, drop each card once and keep the best 5
  let best: PokerKey = pokerKey(cards.slice(0, 5));
  for (let skip = 0; skip < cards.length; skip++) {
    const k = pokerKey(cards.filter((_, i) => i !== skip));
    if (cmpKey(k, best) > 0) best = k;
  }
  return best;
}
export function keyName(k: PokerKey): string {
  const names = ['', 'high card', 'pair', 'two pair', 'triple', 'straight', 'full house', 'four of a kind'];
  return `${names[k[0]]} ${k[1]}`;
}
const SH_NAMES = ['You', 'House 1', 'House 2', 'House 3'];
const SH_HANDS = 6;
function shDeck(r: () => number): number[] {
  const d: number[] = [];
  for (let n = 1; n <= 10; n++) for (let k = 0; k < 4; k++) d.push(n);
  return shuffle(d, r);
}
interface SHState {
  chips: number[];
  handNo: number;
  deck: number[];
  priv: number[][];
  shared: number[];
  pot: number;
  folded: boolean[];
  step: 'bet' | 'show' | 'snipe' | 'result';
  line: string;
  result?: { lines: string[]; winner: number | null };
}
function shStartHand(s: SHState): SHState {
  const r = rng();
  const deck = shDeck(r);
  const priv: number[][] = [[], [], [], []];
  for (let k = 0; k < 2; k++) for (let p = 0; p < 4; p++) priv[p].push(deck.pop()!);
  const shared = [deck.pop()!, deck.pop()!, deck.pop()!, deck.pop()!];
  const chips = s.chips.slice();
  for (let p = 0; p < 4; p++) chips[p] -= 1;
  return { chips, handNo: s.handNo, deck, priv, shared, pot: 4, folded: [false, false, false, false], step: 'bet', line: `Hand ${s.handNo + 1} of ${SH_HANDS}: everyone antes 1. Two private cards each, four shared.` };
}

export function SniperHoldemGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [s, setS] = useState<SHState | null>(null);
  const [snipe, setSnipe] = useState<number>(0);

  const begin = () => {
    const base: SHState = { chips: [30, 30, 30, 30], handNo: 0, deck: [], priv: [[], [], [], []], shared: [], pot: 0, folded: [false, false, false, false], step: 'bet', line: '' };
    setS(shStartHand(base));
    setStage('play');
  };

  const bet = (amount: 0 | 2) => {
    if (!s || s.step !== 'bet') return;
    const r = rng();
    const chips = s.chips.slice();
    const folded = s.folded.slice();
    let pot = s.pot;
    const logs: string[] = [];
    const pay = (p: number, amt: number) => {
      const real = Math.min(amt, chips[p]);
      chips[p] -= real;
      pot += real;
      return real;
    };
    if (amount > 0) {
      pay(0, amount);
      logs.push(`You bet ${amount}.`);
      for (let p = 1; p < 4; p++) {
        const own = [...s.priv[p], ...s.shared];
        const k = bestKey(own);
        const calls = k[0] >= 2 || r() < 0.45;
        if (calls) { pay(p, amount); logs.push(`${SH_NAMES[p]} calls.`); }
        else { folded[p] = true; logs.push(`${SH_NAMES[p]} folds.`); }
      }
    } else {
      let raiser = -1;
      for (let p = 1; p < 4; p++) {
        const k = bestKey([...s.priv[p], ...s.shared]);
        if (k[0] >= 2 && r() < 0.4) { pay(p, 2); logs.push(`${SH_NAMES[p]} bets 2.`); raiser = p; }
      }
      if (raiser >= 0) {
        const canCall = chips[0] >= 2;
        if (canCall && r() < 0.7) { pay(0, 2); logs.push('You call 2.'); }
        else { folded[0] = true; logs.push('You fold.'); }
      } else logs.push('Everyone checks. No more chips.');
    }
    setS({ ...s, chips, folded, pot, step: 'show', line: logs.join(' ') });
  };

  const goSnipe = () => {
    if (!s || s.step !== 'show') return;
    setSnipe(0);
    setS({ ...s, step: 'snipe', line: 'Showdown. Name one number: any live rival whose hand is built on that number is shot down.' });
  };

  const resolve = () => {
    if (!s || s.step !== 'snipe') return;
    const r = rng();
    const live = [0, 1, 2, 3].filter((p) => !s.folded[p]);
    const keys = s.priv.map((pr, p) => bestKey([...pr, ...s.shared]));
    const snipes = [snipe];
    for (let p = 1; p < 4; p++) snipes.push(r() < 0.55 ? pick([...new Set(s.priv[p]), pick(s.shared, r)], r) : 0);
    const shot = [false, false, false, false];
    for (const p of live) {
      if (!snipes[p]) continue;
      // player's snipe hits any rival whose key number matches; house snipes only target you or each other at random
      for (const q of live) {
        if (q === p) continue;
        if (p === 0 && keys[q][1] === snipes[0]) shot[q] = true;
        if (p !== 0 && q === 0 && keys[0][1] === snipes[p] && r() < 0.8) shot[0] = true;
      }
    }
    const ranked = live.slice().sort((a, b) => cmpKey(keys[b], keys[a]));
    const winnerPool = ranked.filter((p) => !shot[p]);
    const winner = (winnerPool.length ? winnerPool : ranked)[0] ?? null;
    const chips = s.chips.slice();
    if (winner !== null) chips[winner] += s.pot;
    const lines = [
      `Your hand: ${s.priv[0].join(' ')} + ${s.shared.join(' ')} → ${keyName(keys[0])}`,
      `Shared: ${s.shared.join(' · ')}`,
      `Snipes: ${live.map((p) => `${SH_NAMES[p]} named ${snipes[p] || '—'}`).join('; ')}`,
      ...live.map((p) => `${SH_NAMES[p]}${snipe === keys[p][1] && p !== 0 ? ' (shot)' : ''}: ${keyName(keys[p])}`),
      winner === null ? 'No one left to take the pot.' : `${SH_NAMES[winner]} takes the pot of ${s.pot}.`,
    ];
    setS({ ...s, chips, step: 'result', result: { lines, winner }, line: '' });
    if (chips[0] <= 0 || s.handNo + 1 >= SH_HANDS) setStage('done');
  };

  const nextHand = () => {
    if (!s) return;
    if (s.chips[0] <= 0 || s.handNo + 1 >= SH_HANDS) { setStage('done'); return; }
    setS(shStartHand({ ...s, handNo: s.handNo + 1 }));
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Ante up"
          steps={['Four players, 40 cards: four copies of each number 1 to 10. Everyone starts with 30 chips and antes 1 per hand. Six hands.', 'You get two private cards, four shared cards. One betting round: check, or bet 2 chips. House players call or fold based on their own hands.', 'Showdown: best five of your six numbers, ranked four of a kind, full house, straight, triple, two pair, pair, high card.', 'Then sniping: name one number (or pass). Any rival whose hand is built on that number (for example a pair of 7s, a straight to 7) drops below every other hand. Best hand left takes the pot.']}>
          <p className="card-note">At this table Sniper Hold’em is one device against three house players, with a single betting round and number-only snipes.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done' && s) {
    const best = Math.max(...s.chips);
    const win = s.chips[0] === best;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={s.chips[0] <= 0 ? 'Cleaned out' : 'Six hands'} tone={win ? 'cure' : 'v'} title={win ? 'You leave with the biggest stack.' : s.chips[0] <= 0 ? 'Out of chips.' : 'Short of the house.'}
          reason={`You finish with ${s.chips[0]} chips after ${s.handNo + 1} hand${s.handNo === 0 ? '' : 's'}.`}
          stats={SH_NAMES.map((n, p) => ({ label: n, value: String(s.chips[p]) })).slice(0, 3)}
          onAgain={() => setStage('intro')} onBack={onBack}>
          <ScoreLines rows={SH_NAMES.map((n, p) => ({ name: n, value: `${s.chips[p]} chips`, me: p === 0 }))} />
        </MResult>
      </MFrame>
    );
  }
  if (!s) return null;
  const live = [0, 1, 2, 3].filter((p) => !s.folded[p]);
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Hand {s.handNo + 1} of {SH_HANDS}</span>
          <span className="solo-strip-sub">Your chips: {s.chips[0]} · pot {s.pot}</span>
        </div>
      </div>
      <section className="paper sh-table">
        <div className="sh-row"><span className="sh-tag">Shared</span>{s.shared.map((c, i) => <span key={i} className="ro-card static">{c}</span>)}</div>
        <div className="sh-row"><span className="sh-tag">Your hand</span>{s.priv[0].map((c, i) => <span key={i} className="ro-card static">{c}</span>)}<em className="sh-note">{keyName(bestKey([...s.priv[0], ...s.shared]))}</em></div>
        <p className="eq-feedback muted" aria-live="polite">{s.line}</p>
        {s.step === 'bet' && (
          <div className="btn-row">
            <button className="btn btn-line" onClick={() => bet(0)}>Check</button>
            <button className="btn btn-ink" onClick={() => bet(2)} disabled={s.chips[0] < 2}>Bet 2 chips</button>
          </div>
        )}
        {s.step === 'show' && <button className="btn btn-ink btn-block" onClick={goSnipe}>Go to the showdown</button>}
        {s.step === 'snipe' && (
          <>
            <h3 className="card-title">Your snipe</h3>
            <Picks options={[{ v: 0, l: 'pass' }, ...Array.from({ length: 10 }, (_, i) => ({ v: i + 1, l: String(i + 1) }))]} value={snipe} onPick={(v) => setSnipe(v as number)} />
            <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} onClick={resolve}>Lock the snipe</button>
          </>
        )}
        {s.step === 'result' && s.result && (
          <>
            <ul className="sh-lines">{s.result.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
            <p className={cn('eq-feedback', s.result.winner === 0 ? 'ok' : 'muted')}>{s.result.winner === 0 ? 'You take the pot.' : s.result.winner === null ? 'No winner.' : `${SH_NAMES[s.result.winner]} takes the pot.`}</p>
            <button className="btn btn-ink btn-block" onClick={nextHand}>{s.handNo + 1 >= SH_HANDS ? 'See the final stacks' : 'Next hand'}</button>
          </>
        )}
      </section>
      <section className="paper">
        <ScoreLines rows={SH_NAMES.map((n, p) => ({ name: `${n}${s.folded[p] ? ' (folded)' : ''}`, value: `${s.chips[p]} chips`, me: p === 0 }))} />
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Treasure Island — scout an island for clue boxes and the hoard       */
/* ------------------------------------------------------------------ */

const TI_N = 9;
const TI_CELLS = TI_N * TI_N;
const TI_TURNS = 26;
function tiNbrs(i: number): number[] {
  const r = Math.floor(i / TI_N);
  const c = i % TI_N;
  return [r > 0 ? i - TI_N : -1, r < TI_N - 1 ? i + TI_N : -1, c > 0 ? i - 1 : -1, c < TI_N - 1 ? i + 1 : -1].filter((x) => x >= 0);
}
interface TIState {
  map: number[]; // 0 empty, 1 rock, 2 clue, 3 treasure
  revealed: boolean[];
  pos: number;
  turns: number;
  clues: number;
  found: boolean;
  points: number;
  hints: string[];
}
function tiStart(r: () => number): TIState {
  const map = new Array<number>(TI_CELLS).fill(0);
  const forbidden = new Set<number>([40]);
  let placed = 0;
  while (placed < 13) {
    const i = Math.floor(r() * TI_CELLS);
    if (forbidden.has(i)) continue;
    map[i] = 1;
    forbidden.add(i);
    placed++;
  }
  const specials: number[] = [];
  while (specials.length < 5) {
    const i = Math.floor(r() * TI_CELLS);
    if (forbidden.has(i) || specials.some((s) => Math.abs(Math.floor(s / TI_N) - Math.floor(i / TI_N)) + Math.abs((s % TI_N) - (i % TI_N)) < 3)) continue;
    specials.push(i);
  }
  for (let k = 0; k < 4; k++) map[specials[k]] = 2;
  map[specials[4]] = 3;
  const treasure = specials[4];
  const revealed = new Array<boolean>(TI_CELLS).fill(false);
  revealed[40] = true;
  for (const nb of tiNbrs(40)) revealed[nb] = true;
  return { map, revealed, pos: 40, turns: TI_TURNS, clues: 0, found: false, points: 0, hints: [`The hoard lies somewhere on the 9×9 island. Clue boxes are worth 1 point each; the hoard is worth 3.`] };
}

export function TreasureIslandGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [s, setS] = useState<TIState | null>(null);
  const [best, submitBest] = useBest('treasure-island', false);

  const begin = () => {
    setS(tiStart(rng()));
    setStage('play');
  };

  const move = (i: number) => {
    if (!s || s.found || s.turns <= 0) return;
    if (!tiNbrs(s.pos).includes(i) || s.map[i] === 1) return;
    const ns: TIState = { ...s, revealed: s.revealed.slice(), hints: s.hints.slice(), pos: i, turns: s.turns - 1 };
    for (const nb of [i, ...tiNbrs(i)]) ns.revealed[nb] = true;
    const cell = ns.map[i];
    if (cell === 2) {
      ns.clues += 1;
      ns.points += 1;
      const treasure = ns.map.indexOf(3);
      const tr = Math.floor(treasure / TI_N) + 1;
      const tc = (treasure % TI_N) + 1;
      const roll = Math.floor(rng()() * 3);
      ns.hints.unshift(roll === 0 ? `Clue ${ns.clues}: the hoard is in row ${tr}.` : roll === 1 ? `Clue ${ns.clues}: the hoard is in column ${tc}.` : `Clue ${ns.clues}: the hoard is ${Math.abs(tr - 1 - Math.floor(i / TI_N)) + Math.abs(tc - 1 - (i % TI_N))} steps from this box.`);
      ns.map = ns.map.slice();
      ns.map[i] = 0;
    } else if (cell === 3) {
      ns.found = true;
      ns.points += 3;
      ns.hints.unshift('You found the hoard! Three points.');
    }
    if (ns.found || ns.turns <= 0) {
      submitBest(ns.points);
      setS({ ...ns, hints: ns.hints.slice(0, 6) });
      setStage('done');
      return;
    }
    setS({ ...ns, hints: ns.hints.slice(0, 6) });
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Land on the island"
          steps={['A 9×9 island of rocks, four clue boxes and one hidden hoard. You start in the middle with 26 steps.', 'Tap a neighbouring square to scout it. Each new square shows its neighbours too.', 'Clue boxes are worth 1 point and tell you the hoard’s row, its column, or its distance from the box.', 'The hoard is worth 3 points. When you find it — or the steps run out — the best score on this device is saved.']}>
          <p className="card-note">At this table Treasure Island is a solo scouting game: the arrows and auctions are replaced by step-by-step exploring.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done' && s) {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={s.found ? 'Hoard found' : 'Out of steps'} tone={s.found ? 'cure' : 'v'} title={s.found ? 'X marks the spot.' : 'The island keeps its secret.'}
          reason={`You scored ${s.points} point${s.points === 1 ? '' : 's'} from ${s.clues} clue box${s.clues === 1 ? '' : 'es'}${s.found ? ' and the hoard' : ''}.`}
          stats={[{ label: 'Points', value: String(s.points) }, { label: 'Clue boxes', value: `${s.clues} / 4` }, { label: 'Best here', value: String(Math.max(best ?? 0, s.points)) }]}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  if (!s) return null;
  const canMove = new Set(tiNbrs(s.pos).filter((i) => s.map[i] !== 1));
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Steps left: {s.turns}</span>
          <span className="solo-strip-sub">Clue boxes {s.clues} of 4 · points {s.points}</span>
        </div>
      </div>
      <section className="paper ti-card">
        <div className="ti-grid">
          {s.map.map((c, i) => {
            const rev = s.revealed[i];
            const me = i === s.pos;
            const label = me ? 'O' : !rev ? '?' : c === 1 ? '▲' : c === 2 ? '✦' : c === 3 ? '★' : '·';
            return (
              <button key={i} type="button" className={cn('ti-cell', rev && 'rev', me && 'me', canMove.has(i) && 'reach', rev && c === 1 && 'rock', rev && c === 2 && 'clue', rev && c === 3 && 'hoard')} onClick={() => move(i)} disabled={!canMove.has(i)} aria-label={!rev ? 'Unscouted' : c === 1 ? 'Rock' : c === 2 ? 'Clue box' : c === 3 ? 'Hoard' : 'Open ground'}>
              {label}
            </button>
            );
          })}
        </div>
        <p className="eq-feedback muted">O you · ▲ rock · ✦ clue box · ★ hoard</p>
      </section>
      <section className="paper rr-log" aria-live="polite">
        {s.hints.slice(0, 4).map((h, i) => <p key={i} className={i === 0 ? 'last' : ''}>{h}</p>)}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Triple Dice — three sets of three from eleven dice                  */
/* ------------------------------------------------------------------ */

export function diceKey(d: number[]): number[] {
  const s = d.slice().sort((a, b) => a - b);
  if (s[0] === s[2]) return [4, s[0], 0];
  if (s[0] + 1 === s[1] && s[1] + 1 === s[2]) return [3, s[2], 0];
  if (s[0] === s[1] || s[1] === s[2]) return [2, s[0] === s[1] ? s[0] : s[1], s[0] === s[1] ? s[2] : s[0]];
  return [1, s[2], s[1]];
}
export function rankKey(keys: number[][]): number[] {
  const base = [6, 3, 1, 0];
  const cmp = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  return keys.map((k) => {
    const greater = keys.filter((o) => cmp(o, k) > 0).length;
    const equal = keys.filter((o) => cmp(o, k) === 0).length;
    let total = 0;
    for (let pos = greater; pos < greater + equal; pos++) total += base[pos];
    return total / equal;
  });
}
const TD_PREDS = ['ZERO', 'MIN', 'MORE', 'MAX'] as const;
function tdPredFor(pts: number): number {
  if (pts === 0) return 0;
  if (pts < 7) return 1;
  if (pts <= 10) return 2;
  return 3;
}
export function tdApplyPrediction(pts: number, pred: number): number {
  if (pred === 0) return pts === 0 ? 40 : pts;
  if (tdPredFor(pts) === pred) return pts * 2;
  return pts;
}
const TD_ROUNDS = 3;

export function TripleDiceGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [round, setRound] = useState(1);
  const [myDice, setMyDice] = useState<number[]>([]);
  const [used, setUsed] = useState<boolean[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [mySets, setMySets] = useState<number[][]>([]);
  const [botSets, setBotSets] = useState<number[][][]>([]); // 3 bots x 3 sets
  const [pred, setPred] = useState<number | null>(null);
  const [totals, setTotals] = useState<number[]>([0, 0, 0, 0]);
  const [subIdx, setSubIdx] = useState(0);
  const [roundEnd, setRoundEnd] = useState<{ lines: string[]; myPts: number } | null>(null);

  const newRound = (rd: number, tot: number[]) => {
    const r = rng();
    setRound(rd);
    setMyDice(Array.from({ length: 11 }, () => 1 + Math.floor(r() * 6)));
    setUsed(new Array(11).fill(false));
    setPicked([]);
    setMySets([]);
    setBotSets([0, 1, 2].map(() => [0, 1, 2].map(() => [1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6)])));
    setPred(null);
    setTotals(tot);
    setSubIdx(0);
    setRoundEnd(null);
  };
  const begin = () => { newRound(1, [0, 0, 0, 0]); setStage('play'); };

  const playSet = () => {
    if (picked.length !== 3 || pred === null) return;
    const mine = picked.map((i) => myDice[i]);
    const ms = [...mySets, mine];
    const k = subIdx;
    const keys = [diceKey(mine), diceKey(botSets[0][k]), diceKey(botSets[1][k]), diceKey(botSets[2][k])];
    const pts = rankKey(keys);
    const nt = totals.map((t, i) => t + pts[i]);
    const nu = used.slice();
    const np = picked.slice();
    // the red and blue private dice are revealed only after everyone has committed
    setUsed(nu);
    setMySets(ms);
    setPicked([]);
    setTotals(nt);
    if (k + 1 >= 3) {
      const roundPts = Math.round(nt[0] - totals[0]);
      const boosted = tdApplyPrediction(roundPts, pred);
      const finalTot = nt.slice();
      finalTot[0] += boosted - roundPts;
      const lines = [
        `Your sets: ${ms.map((d) => d.join('-')).join(' · ')}`,
        `This round you scored ${roundPts} → ${pred === 0 && roundPts === 0 ? 40 : boosted} with your ${TD_PREDS[pred]} card.`,
        `House totals: ${finalTot.slice(1).map((x) => Math.round(x * 10) / 10).join(' / ')}.`,
      ];
      setRoundEnd({ lines, myPts: boosted });
      setTotals(finalTot);
    } else {
      setSubIdx(k + 1);
    }
  };

  const nextRound = () => {
    if (round >= TD_ROUNDS) { setStage('done'); return; }
    newRound(round + 1, totals.slice());
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Roll the first round"
          steps={['Three rounds against three house players. Each round you get eleven dice: nine white plus your own red and blue die.', 'Before playing, predict your trick points: ZERO (exactly 0), MIN (1–6), MORE (7–10) or MAX (11 or more).', 'Three submissions of three dice each. Triple beats straight (three in a row; 6-1 does not join) beats double beats single. Best set scores 6, then 3, 1, 0 — ties share.', 'A correct prediction doubles your round points; a correct ZERO scores 40 instead. Highest total after three rounds wins.']}>
          <p className="card-note">At this table Triple Dice is a solo game against three house players, and your private red and blue dice are simply part of your eleven.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const my = totals[0];
    const win = totals.every((t) => my >= t);
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Three rounds" tone={win ? 'cure' : 'v'} title={win ? 'The dice loved you.' : 'The house rolled better.'} reason={`You finish with ${Math.round(my * 10) / 10} points.`}
          stats={[{ label: 'Your points', value: String(Math.round(my * 10) / 10) }, { label: 'House 1', value: String(Math.round(totals[1] * 10) / 10) }, { label: 'House 2', value: String(Math.round(totals[2] * 10) / 10) }]}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  if (roundEnd) {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <section className="paper verdict">
          <span className="stamp stamp-big stamp-b">Round {round} done</span>
          <h1 className="display verdict-title">{Math.round(roundEnd.myPts)} points this round.</h1>
          <ul className="sh-lines">{roundEnd.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          <button className="btn btn-ink btn-block" style={{ marginTop: 12 }} onClick={nextRound}>{round >= TD_ROUNDS ? 'See the final table' : `Next round (${round + 1} of ${TD_ROUNDS})`}</button>
        </section>
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round} of {TD_ROUNDS} · submission {subIdx + 1} of 3</span>
          <span className="solo-strip-sub">Your points: {Math.round(totals[0] * 10) / 10} · pick 3 dice for this set</span>
        </div>
      </div>
      <section className="paper">
        <h3 className="card-title">Your prediction card</h3>
        <Picks options={TD_PREDS.map((p, i) => ({ v: i, l: p }))} value={pred} onPick={(v) => setPred(v as number)} disabled={mySets.length > 0} />
        <p className="card-note">{pred === null ? 'Lay a prediction card before your first submission.' : pred === 0 ? 'ZERO: exactly 0 trick points scores 40.' : pred === 1 ? 'MIN: 1 to 6 trick points doubles.' : pred === 2 ? 'MORE: 7 to 10 doubles.' : 'MAX: 11 or more doubles.'}</p>
      </section>
      <section className="paper">
        <h3 className="card-title">Your eleven dice</h3>
        <div className="td-dice">
          {myDice.map((d, i) => {
            const dead = used[i] || mySets.some((_, k) => false);
            return (
              <button key={i} type="button" className={cn('ro-card', picked.includes(i) && 'on', dead && 'gone')} onClick={() => !dead && setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : picked.length < 3 ? [...picked, i] : picked)} aria-label={`Die ${d}`}>{d}</button>
            );
          })}
        </div>
        <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} disabled={picked.length !== 3 || pred === null} onClick={playSet}>Play this set ({picked.length} of 3 dice)</button>
        <p className="eq-feedback muted">House sets so far: {botSets.map((bs, bi) => `H${bi + 1} ${bs.slice(0, subIdx).map((d) => d.join('-')).join(' ')}`).join(' · ') || '—'}</p>
      </section>
    </MFrame>
  );
}

export { sum };
