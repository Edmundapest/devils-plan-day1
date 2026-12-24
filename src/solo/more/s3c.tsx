import { useEffect, useState } from 'react';
import { MFrame, MIntro, MResult, Picks, ScoreLines, rng, pick, shuffle, type MProps } from './kit';
import { useNow } from '../../components/ui';
import { cn, fmtClock, fmtTotal } from '../../lib/util';
import { useBest } from '../kit';
import type { Rnd } from '../../lib/rng';

/* ------------------------------------------------------------------ */
/* Auction Bingo — declare a shape, bid a coin, let the card fill       */
/* ------------------------------------------------------------------ */

const AB_SHAPES = [{ g: '★', n: 'Star', c: '#E2B04A' }, { g: '●', n: 'Circle', c: '#EA5A36' }, { g: '▲', n: 'Triangle', c: '#3F9488' }];
const AB_COINS = [10, 5, 3, 3, 2, 2, 2, 1, 1, 1];
const AB_WHO = ['You', 'House 1', 'House 2', 'House 3', 'House 4'];
const AB_ROUNDS = 8;
function abCard(r: Rnd): number[] {
  const cells = [...Array(6).fill(0), ...Array(5).fill(1), ...Array(5).fill(2)];
  return shuffle(cells, r);
}
export function abBingos(card: number[], placed: boolean[]): number {
  let n = 0;
  for (let r = 0; r < 4; r++) {
    let ok = true;
    for (let c = 0; c < 4; c++) if (!placed[r * 4 + c]) ok = false;
    if (ok) n++;
  }
  for (let c = 0; c < 4; c++) {
    let ok = true;
    for (let r = 0; r < 4; r++) if (!placed[r * 4 + c]) ok = false;
    if (ok) n++;
  }
  return n;
}

function AuctionBingoGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [cards, setCards] = useState<number[][]>([]);
  const [placed, setPlaced] = useState<boolean[][]>([]);
  const [coins, setCoins] = useState<number[][]>([]);
  const [round, setRound] = useState(1);
  const [shape, setShape] = useState(0);
  const [coinIdx, setCoinIdx] = useState<number | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const begin = () => {
    const r = rng();
    setCards([0, 1, 2, 3, 4].map(() => abCard(r)));
    setPlaced([0, 1, 2, 3, 4].map(() => new Array(16).fill(false)));
    setCoins([0, 1, 2, 3, 4].map(() => AB_COINS.slice()));
    setRound(1);
    setShape(0);
    setCoinIdx(null);
    setLog(['Each round: declare one shape, then secretly spend one of your coins as the bid. Everyone who declared a shape gets a copy of it when anyone bids on it.']);
    setStage('play');
  };

  const submit = () => {
    if (coinIdx === null) return;
    const r = rng();
    const picks: { shape: number; coin: number }[] = [{ shape, coin: coins[0][coinIdx] }];
    for (let p = 1; p < 5; p++) {
      const ci = Math.floor(r() * coins[p].length);
      picks.push({ shape: Math.floor(r() * 3), coin: coins[p][ci] });
    }
    const nc = coins.map((c, p) => c.filter((_, k) => k !== (p === 0 ? coinIdx : c.indexOf(picks[p].coin))));
    // remove the exact coin used by bots (index of first matching value)
    picks.forEach((pk, p) => { if (p > 0) { const k = coins[p].indexOf(pk.coin); nc[p] = coins[p].filter((_, i) => i !== k); } });
    const np = placed.map((a) => a.slice());
    const logs: string[] = [];
    for (let s = 0; s < 3; s++) {
      const bidders = picks.map((pk, p) => (pk.shape === s ? p : -1)).filter((p) => p >= 0);
      if (!bidders.length) continue;
      const top = Math.max(...bidders.map((p) => picks[p].coin));
      const winners = bidders.filter((p) => picks[p].coin === top);
      const win = pick(winners, r);
      for (const p of bidders) {
        const slot = cards[p].findIndex((sh, i) => sh === s && !np[p][i]);
        if (slot >= 0) np[p][slot] = true;
      }
      logs.push(`${AB_SHAPES[s].n}: ${bidders.map((p) => AB_WHO[p]).join(', ')} bid; ${AB_WHO[win]}'s ${top}-chip bid topped it. ${bidders.length} cop${bidders.length === 1 ? 'y' : 'ies'} placed.`);
      void top;
    }
    setCoins(nc);
    setPlaced(np);
    setLog([...logs.reverse(), ...log].slice(0, 6));
    setCoinIdx(null);
    if (round >= AB_ROUNDS) setStage('done');
    else { setRound(round + 1); setShape(Math.floor(r() * 3)); }
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Take your card"
          steps={['A 4×4 bingo card of stars, circles and triangles, and the same ten coins as everyone else: 10, 5, 3, 3, 2, 2, 2, 1, 1, 1.', 'Each round you secretly declare a shape and spend one coin as your bid on it. Four house players do the same.', 'For every shape anyone declared: the highest coin bid wins the honour, and every player who declared that shape gets one copy of it placed on their card in the first empty square of that shape.', 'Eight rounds. Rank by bingos (rows and columns), then squares filled.']}>
          <p className="card-note">At this table Auction Bingo compresses the open declaration and hidden coin bid into one secret pick, and fills the card in reading order.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const sc = [0, 1, 2, 3, 4].map((p) => ({ b: abBingos(cards[p], placed[p]), f: placed[p].filter(Boolean).length, left: coins[p].reduce((a, b) => a + b, 0) }));
    const order = [0, 1, 2, 3, 4].sort((a, b) => sc[b].b - sc[a].b || sc[b].f - sc[a].f);
    const pos = order.indexOf(0) + 1;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={`Place ${pos}`} tone={pos === 1 ? 'cure' : pos <= 2 ? 'b' : 'v'} title={pos === 1 ? 'Bingo.' : `You finish ${pos}${pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'}.`} reason={`${sc[0].b} bingo${sc[0].b === 1 ? '' : 's'} and ${sc[0].f} squares filled.`}
          stats={[{ label: 'Bingos', value: String(sc[0].b) }, { label: 'Squares filled', value: `${sc[0].f} / 16` }]}
          onAgain={() => setStage('intro')} onBack={onBack}>
          <ScoreLines rows={order.map((p) => ({ name: AB_WHO[p], value: `${sc[p].b} bingos · ${sc[p].f} filled`, me: p === 0 }))} />
        </MResult>
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round} of {AB_ROUNDS}</span>
          <span className="solo-strip-sub">Bingos: {abBingos(cards[0] || [], placed[0] || [])} · squares {placed[0]?.filter(Boolean).length || 0} of 16</span>
        </div>
      </div>
      <section className="paper ab-cardwrap">
        <div className="ab-grid">
          {(cards[0] || []).map((s, i) => (
            <span key={i} className={cn('ab-cell', placed[0]?.[i] && 'on')} style={{ color: AB_SHAPES[s].c }}>
              {AB_SHAPES[s].g}
              {placed[0]?.[i] && <i>✓</i>}
            </span>
          ))}
        </div>
      </section>
      <section className="paper">
        <h3 className="card-title">Declare a shape</h3>
        <Picks options={AB_SHAPES.map((s, i) => ({ v: i, l: `${s.g} ${s.n}` }))} value={shape} onPick={(v) => setShape(v as number)} />
        <h3 className="card-title" style={{ marginTop: 10 }}>Spend a coin as your bid</h3>
        <div className="m-picks">
          {(coins[0] || []).map((c, i) => (
            <button key={i} type="button" className={cn('m-pick', coinIdx === i && 'on')} onClick={() => setCoinIdx(i)}>{c}</button>
          ))}
        </div>
        <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} disabled={coinIdx === null} onClick={submit}>Bid {coinIdx !== null ? coins[0][coinIdx] : '—'} on {AB_SHAPES[shape].n}</button>
      </section>
      <section className="paper rr-log" aria-live="polite">
        {log.slice(0, 5).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Symmetrical Puzzle — mirror the pattern across the fold              */
/* ------------------------------------------------------------------ */

const SY_W = [4, 6, 6];
function SymmetryPuzzleGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'roundEnd' | 'done'>('intro');
  const [round, setRound] = useState(0);
  const [w, setW] = useState(4);
  const [left, setLeft] = useState<boolean[]>([]);
  const [right, setRight] = useState<boolean[]>([]);
  const [startedAt, setStartedAt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const now = useNow(500);
  const [best, submitBest] = useBest('symmetry');

  const openRound = (idx: number, t0?: number) => {
    const r = rng();
    const width = SY_W[idx];
    const half = width / 2;
    const l = Array.from({ length: width * half }, () => r() < 0.55);
    if (!l.some(Boolean)) l[0] = true;
    setW(width);
    setLeft(l);
    setRight(new Array(width * half).fill(false));
    setRound(idx);
    setStartedAt(t0 ?? Date.now());
    setStage('play');
  };
  const begin = () => { setElapsed(0); setNewBest(false); openRound(0, Date.now()); };
  const mirror = (r: number, c: number) => !!left[r * (w / 2) + (w / 2 - 1 - c)];
  const tap = (r: number, c: number) => {
    if (stage !== 'play') return;
    const nr = right.slice();
    nr[r * (w / 2) + c] = !nr[r * (w / 2) + c];
    setRight(nr);
    let ok = true;
    for (let rr = 0; rr < w && ok; rr++) for (let cc = 0; cc < w / 2; cc++) if (nr[rr * (w / 2) + cc] !== mirror(rr, cc)) { ok = false; break; }
    if (ok) {
      const used = elapsed + (Date.now() - startedAt);
      setElapsed(used);
      setStage(round + 1 >= SY_W.length ? 'done' : 'roundEnd');
      if (round + 1 >= SY_W.length) setNewBest(submitBest(used));
    }
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Fold the first shape"
          steps={['Three sets, each a grid folded down the middle: the left half shows a pattern of gold tiles, the right half starts empty.', 'Tap tiles on the right half to mirror the left side exactly. Tap again to remove one.', 'The round ends the moment the two halves match. Three shapes (4×4, 6×6, 6×6); lowest total time wins.']}>
          <p className="card-note">At this table the tangram sets become mirrored tile patterns: build each symmetrical shape with a tap.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Three shapes" tone="cure" title="All three, symmetrical." reason={`Total time ${fmtTotal(elapsed)}.${newBest ? ' A new best on this device.' : ''}`}
          stats={[{ label: 'Total time', value: fmtTotal(elapsed) }, { label: 'Shapes', value: '3 / 3' }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  if (stage === 'roundEnd') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Shape mirrored" tone="b" title={`Shape ${round + 1} is symmetrical.`} reason={`Running total: ${fmtTotal(elapsed)}.`}
          stats={[{ label: 'Time so far', value: fmtTotal(elapsed) }]} againLabel={`Next shape (${round + 2} of 3)`}
          onAgain={() => openRound(round + 1, Date.now())} onBack={onBack} />
      </MFrame>
    );
  }
  const half = w / 2;
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Shape {round + 1} of 3 · {w}×{w}</span>
          <span className="solo-strip-sub">Mirror the gold tiles across the fold. Tap a blank tile to match the fold; tap it again to clear.</span>
        </div>
        <span className="solo-clock display num">{fmtTotal(elapsed + (now - startedAt))}</span>
      </div>
      <section className="paper sy-card">
        <div className="sy-grid" style={{ gridTemplateColumns: `repeat(${w}, 1fr)` }}>
          {Array.from({ length: w }, (_, r) =>
            Array.from({ length: w }, (_, c) => {
              if (c < half) return <span key={`${r}-${c}`} className={cn('sy-cell', left[r * half + c] && 'on')} aria-hidden="true" />;
              const ri = r * half + (c - half);
              return <button key={`${r}-${c}`} type="button" className={cn('sy-cell', 'tap', right[ri] && 'on')} onClick={() => tap(r, c - half)} aria-label={`Row ${r + 1}, column ${c + 1}`} />;
            }),
          )}
        </div>
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Hidden Word — guess from up to three clues                          */
/* ------------------------------------------------------------------ */

const HW_LIST: { w: string; c: [string, string, string]; o: string[] }[] = [
  { w: 'ELEPHANT', c: ['It never forgets.', 'The largest land animal.', 'It has a trunk.'], o: ['Elephant', 'Rhinoceros', 'Hippopotamus', 'Camel'] },
  { w: 'MIRROR', c: ['It shows you yourself.', 'Found in a bathroom.', 'Break it and seven years go.'], o: ['Mirror', 'Window', 'Camera', 'Painting'] },
  { w: 'VOLCANO', c: ['It has a crater.', 'Lava comes out.', 'Mount Vesuvius is one.'], o: ['Volcano', 'Geyser', 'Canyon', 'Glacier'] },
  { w: 'UMBRELLA', c: ['You open it when it rains.', 'It has a handle and ribs.', 'It keeps you dry.'], o: ['Umbrella', 'Raincoat', 'Tent', 'Parachute'] },
  { w: 'PENGUIN', c: ['It wears a tuxedo.', 'It cannot fly but swims.', 'It lives where it is cold.'], o: ['Penguin', 'Pelican', 'Ostrich', 'Seal'] },
  { w: 'CLOCK', c: ['It has hands but no arms.', 'It has a face but no eyes.', 'It tells you the time.'], o: ['Clock', 'Compass', 'Calendar', 'Barometer'] },
  { w: 'RAINBOW', c: ['It needs rain and sun.', 'It arches across the sky.', 'It has seven colours.'], o: ['Rainbow', 'Lightning', 'Waterfall', 'Sunset'] },
  { w: 'LIBRARY', c: ['It is full of shelves.', 'You must be quiet inside.', 'You borrow books from it.'], o: ['Library', 'Bookshop', 'Museum', 'Classroom'] },
  { w: 'KEYBOARD', c: ['You type on it.', 'It has more than a hundred keys.', 'A piano has one too.'], o: ['Keyboard', 'Typewriter', 'Abacus', 'Calculator'] },
  { w: 'SHADOW', c: ['It follows you in the sun.', 'It is always dark.', 'It copies your shape.'], o: ['Shadow', 'Reflection', 'Footprint', 'Echo'] },
  { w: 'DIAMOND', c: ['It is the hardest gem.', 'It sparkles when cut.', 'It is a symbol of engagement.'], o: ['Diamond', 'Ruby', 'Pearl', 'Crystal'] },
  { w: 'MAGNET', c: ['It pulls iron toward it.', 'It has two poles.', 'A compass uses one.'], o: ['Magnet', 'Battery', 'Pendulum', 'Lever'] },
  { w: 'ORCHESTRA', c: ['It needs a conductor.', 'Strings, brass and woodwind sit together.', 'It plays symphonies.'], o: ['Orchestra', 'Choir', 'Band', 'Quartet'] },
  { w: 'LIGHTHOUSE', c: ['It stands on a rocky coast.', 'It has a rotating lamp.', 'It warns ships away.'], o: ['Lighthouse', 'Watchtower', 'Windmill', 'Harbour'] },
  { w: 'BICYCLE', c: ['It has two wheels and pedals.', 'It has no engine.', 'You learn to ride one.'], o: ['Bicycle', 'Scooter', 'Motorcycle', 'Tricycle'] },
  { w: 'SPIDER', c: ['It has eight legs.', 'It spins a web.', 'Tarantula is one.'], o: ['Spider', 'Beetle', 'Scorpion', 'Crab'] },
  { w: 'IGLOO', c: ['It is built from blocks of ice.', 'It is a winter shelter.', 'It has a low tunnel door.'], o: ['Igloo', 'Cave', 'Tepee', 'Cabin'] },
  { w: 'HARVEST', c: ['It happens at the end of summer.', 'Farmers gather their crops.', 'It is a season for reaping.'], o: ['Harvest', 'Planting', 'Frost', 'Irrigation'] },
];
const HW_ROUNDS = 8;

function HiddenWordGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [list, setList] = useState<typeof HW_LIST>([]);
  const [round, setRound] = useState(0);
  const [clueIdx, setClueIdx] = useState(0);
  const [dead, setDead] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [score, setScore] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [best, submitBest] = useBest('hidden-word', false);

  const begin = () => {
    setList(shuffle(HW_LIST, rng()).slice(0, HW_ROUNDS));
    setRound(0);
    setClueIdx(0);
    setDead([]);
    setFeedback(null);
    setScore(0);
    setNewBest(false);
    setStage('play');
  };
  const nextRound = () => {
    if (round + 1 >= HW_ROUNDS) { setNewBest(submitBest(score)); setStage('done'); return; }
    setRound(round + 1);
    setClueIdx(0);
    setDead([]);
    setFeedback(null);
  };
  const guess = (opt: string) => {
    const item = list[round];
    if (!item || feedback) return;
    if (opt === item.w) {
      const pts = 3 - clueIdx;
      setScore((s) => s + pts);
      setFeedback({ ok: true, text: `Yes — ${item.w.toLowerCase()}, from clue ${clueIdx + 1}: +${pts} point${pts === 1 ? '' : 's'}.` });
    } else if (clueIdx < 2) {
      setDead([...dead, list[round].o.indexOf(opt)]);
      setClueIdx(clueIdx + 1);
      setFeedback({ ok: false, text: `Not ${opt}. Clue ${clueIdx + 2} is unlocked — guess again.` });
    } else {
      setDead([...dead, list[round].o.indexOf(opt)]);
      setFeedback({ ok: false, text: `No — it was ${item.w.toLowerCase()}. No points this round.` });
    }
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Take the first word"
          steps={['Eight hidden words. Each starts with one clue; a wrong guess unlocks a clearer clue, up to three.', 'Guess from the four options. First clue 3 points, second clue 2, third clue 1, none 0.', 'Highest total out of 24 wins.']}>
          <p className="card-note">At this table Hidden Word is a solo guessing game with hand-written three-clue sets, replacing the show’s live clue judge.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Eight words" tone={score >= 15 ? 'cure' : score >= 9 ? 'b' : 'v'} title={`${score} of 24 points.`} reason={score >= 15 ? 'Mostly first-guess solves.' : 'A few needed every clue.'}
          stats={[{ label: 'Points', value: `${score} / 24` }, { label: 'Best here', value: `${Math.max(best ?? 0, score)} / 24` }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  const item = list[round];
  if (!item) return null;
  const done = feedback && (feedback.ok || clueIdx >= 2);
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Word {round + 1} of {HW_ROUNDS} · clue {clueIdx + 1} of 3</span>
          <span className="solo-strip-sub">Points so far: {score} · this word is worth {3 - clueIdx}</span>
        </div>
      </div>
      <section className="paper">
        {item.c.slice(0, clueIdx + 1).map((c, i) => (
          <div className="hw-clue" key={i}><span className="hw-clue-k">Clue {i + 1}</span><p className="display">{c}</p></div>
        ))}
        {feedback && <p className={cn('eq-feedback', feedback.ok ? 'ok' : 'bad')} aria-live="polite">{feedback.text}</p>}
      </section>
      <section className="paper">
        <Picks options={item.o.map((o, i) => ({ v: o, l: o, off: dead.includes(i) || !!done }))} value={null} onPick={(v) => guess(String(v))} disabled={!!done} />
        {done && <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} onClick={nextRound}>{round + 1 >= HW_ROUNDS ? 'See the tally' : 'Next word'}</button>}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Tower of Equations — swap blocks until the equation hits the target  */
/* ------------------------------------------------------------------ */

const TE_NUMS = 6;
interface TEBlock { num: number; op: '+' | '−' | '×' | '÷' }
const TE_OPS: TEBlock['op'][] = ['+', '−', '×', '÷'];
export function teValue(blocks: TEBlock[], perm: number[]): number | null {
  const a = blocks[perm[0]].num;
  const o1 = blocks[perm[1]].op;
  const b = blocks[perm[2]].num;
  const o2 = blocks[perm[3]].op;
  const c = blocks[perm[4]].num;
  const ap = (x: number, op: TEBlock['op'], y: number): number | null => (op === '+' ? x + y : op === '−' ? x - y : op === '×' ? x * y : y === 0 ? null : x / y);
  const prec = (op: string) => (op === '×' || op === '÷' ? 2 : 1);
  if (prec(o1) < prec(o2)) {
    const r = ap(b, o2, c);
    return r === null ? null : ap(a, o1, r);
  }
  const r = ap(a, o1, b);
  return r === null ? null : ap(r, o2, c);
}
function perms6(): number[][] {
  const out: number[][] = [];
  const rec = (cur: number[], left: number[]) => {
    if (!left.length) { out.push(cur); return; }
    for (let i = 0; i < left.length; i++) rec([...cur, left[i]], [...left.slice(0, i), ...left.slice(i + 1)]);
  };
  rec([], [0, 1, 2, 3, 4, 5]);
  return out;
}
const TE_PERMS = perms6();
const TE_PERM_INDEX = new Map(TE_PERMS.map((p, i) => [p.join(''), i]));
const TE_SWAPS: [number, number][][] = TE_PERMS.map((p) => {
  const out: [number, number][] = [];
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const q = p.slice();
    [q[i], q[j]] = [q[j], q[i]];
    out.push([i, j]);
  }
  return out;
});
export function makeTowerPuzzle(seed: number): { blocks: TEBlock[]; start: number[]; target: number; par: number } {
  const r = rng(seed);
  for (let attempt = 0; attempt < 200; attempt++) {
    const blocks: TEBlock[] = Array.from({ length: TE_NUMS }, () => ({ num: 1 + Math.floor(r() * 9), op: TE_OPS[Math.floor(r() * 4)] }));
    const hit = TE_PERMS.filter((p) => {
      const v = teValue(blocks, p);
      return v !== null && Number.isInteger(v) && v >= 10 && v <= 60;
    });
    if (hit.length < 4) continue;
    const targetPerm = hit[Math.floor(r() * hit.length)];
    const target = teValue(blocks, targetPerm)!;
    const start = shuffle([0, 1, 2, 3, 4, 5], r);
    if (teValue(blocks, start) === target) continue;
    // BFS over swaps up to depth 3
    const seen = new Map<string, number>();
    let frontier: number[][] = [start];
    seen.set(start.join(''), 0);
    let par = -1;
    for (let depth = 1; depth <= 3 && par < 0; depth++) {
      const next: number[][] = [];
      for (const p of frontier) {
        const pi = TE_PERM_INDEX.get(p.join(''))!;
        for (const [i, j] of TE_SWAPS[pi]) {
          const q = p.slice();
          [q[i], q[j]] = [q[j], q[i]];
          const k = q.join('');
          if (seen.has(k)) continue;
          seen.set(k, depth);
          if (teValue(blocks, q) === target) { par = depth; break; }
          next.push(q);
        }
        if (par > 0) break;
      }
      frontier = next;
    }
    if (par > 0) return { blocks, start, target, par };
  }
  return { blocks: [{ num: 3, op: '+' }, { num: 4, op: '+' }, { num: 2, op: '×' }, { num: 5, op: '−' }, { num: 1, op: '÷' }, { num: 8, op: '−' }], start: [0, 1, 2, 3, 4, 5], target: 5, par: 1 };
}

const TE_ROUNDS = 5;
function TowerEquationsGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'solved' | 'done'>('intro');
  const [round, setRound] = useState(0);
  const [puz, setPuz] = useState<{ blocks: TEBlock[]; start: number[]; target: number; par: number } | null>(null);
  const [perm, setPerm] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [totals, setTotals] = useState({ moves: 0, par: 0 });

  const openRound = (idx: number) => {
    const p = makeTowerPuzzle(Math.floor(Math.random() * 1e9));
    setPuz(p);
    setPerm(p.start.slice());
    setMoves(0);
    setSel(null);
    setRound(idx);
    setStage('play');
  };
  const begin = () => { setTotals({ moves: 0, par: 0 }); openRound(0); };
  const tap = (slot: number) => {
    if (stage !== 'play' || !puz) return;
    if (sel === null) { setSel(slot); return; }
    if (sel === slot) { setSel(null); return; }
    const np = perm.slice();
    [np[sel], np[slot]] = [np[slot], np[sel]];
    const nm = moves + 1;
    setPerm(np);
    setMoves(nm);
    setSel(null);
    if (teValue(puz.blocks, np) === puz.target) {
      const tot = { moves: totals.moves + nm, par: totals.par + puz.par };
      setTotals(tot);
      setStage(round + 1 >= TE_ROUNDS ? 'done' : 'solved');
    }
  };
  const reset = () => { if (!puz) return; setPerm(puz.start.slice()); setMoves(0); setSel(null); };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Look at the towers"
          steps={['Six double-faced blocks: every block has a number on the front and an operator (+, −, ×, ÷) on the back. They sit in three towers of two (six slots).', 'Read across: the top block of tower 1 gives its number, its bottom block gives its operator, the top of tower 2 its number, the bottom an operator, and the top of tower 3 its final number. The bottom of tower 3 is the spare.', 'A move swaps any two blocks. Keep swapping until the equation equals the target.', 'Five puzzles. Each shows the fewest swaps it can be done in (par). Try to match par every time.']}>
          <p className="card-note">At this table Tower of Equations is a solo swap puzzle; the declaring and undercutting of the show become “match the fewest moves”.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (!puz) return null;
  if (stage === 'done') {
    const diff = totals.moves - totals.par;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Five towers" tone={diff <= 0 ? 'cure' : diff <= 2 ? 'b' : 'v'} title={diff <= 0 ? 'Par or better on every tower.' : `${diff} move${diff === 1 ? '' : 's'} over par in total.`} reason={`${totals.moves} swaps used; the five puzzles can be done in ${totals.par}.`}
          stats={[{ label: 'Your swaps', value: String(totals.moves) }, { label: 'Par total', value: String(totals.par) }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  if (stage === 'solved') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Target hit" tone="b" title={`Solved in ${moves} swap${moves === 1 ? '' : 's'} (par ${puz.par}).`} reason={moves <= puz.par ? 'Nothing left on the table.' : `Two or so over the minimum — the next tower is waiting.`}
          stats={[{ label: 'Swaps', value: String(moves) }, { label: 'Par', value: String(puz.par) }]} againLabel={`Next tower (${round + 2} of ${TE_ROUNDS})`} onAgain={() => openRound(round + 1)} onBack={onBack} />
      </MFrame>
    );
  }
  const val = teValue(puz.blocks, perm);
  const labels = ['Tower 1 top', 'Tower 1 bottom', 'Tower 2 top', 'Tower 2 bottom', 'Tower 3 top', 'Tower 3 bottom (spare)'];
  const show = (slot: number) => (slot < 5 ? (slot % 2 === 0 ? String(puz.blocks[perm[slot]].num) : puz.blocks[perm[slot]].op) : String(puz.blocks[perm[slot]].num));
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Tower {round + 1} of {TE_ROUNDS} · swaps {moves} · par {puz.par}</span>
          <span className="solo-strip-sub">Tap two blocks to swap them. The spare is the bottom of tower 3.</span>
        </div>
        <span className="chip chip-felt">Target {puz.target}</span>
      </div>
      <section className="paper">
        <div className="te-row">
          {[0, 1, 2, 3, 4].map((slot) => (
            <button key={slot} type="button" className={cn('te-slot', sel === slot && 'sel', slot % 2 === 1 && 'op')} onClick={() => tap(slot)} aria-label={`${labels[slot]}: ${show(slot)}`}>
              <span className="te-face display num">{show(slot)}</span>
            </button>
          ))}
        </div>
        <div className="te-spare-row">
          <button type="button" className={cn('te-slot spare', sel === 5 && 'sel')} onClick={() => tap(5)} aria-label={`${labels[5]}: ${show(5)}`}>
            <span className="te-face display num">{show(5)}</span>
          </button>
          <span className="te-spare-label">Tower 3 bottom · the spare</span>
        </div>
        <p className={cn('eq-feedback', val !== null && Math.abs(val - puz.target) < 1e-9 ? 'ok' : '')} aria-live="polite">
          {puz.blocks[perm[0]].num} {puz.blocks[perm[1]].op} {puz.blocks[perm[2]].num} {puz.blocks[perm[3]].op} {puz.blocks[perm[4]].num} = {val === null ? '—' : Math.round(val * 100) / 100} · target {puz.target}
        </p>
        <button className="btn btn-line btn-sm" onClick={reset}>Reset this tower</button>
      </section>
      <section className="paper rr-log" aria-live="polite">
        <p>Blocks: {puz.blocks.map((b, i) => `[${b.num} | ${b.op}]`).join(' ')}</p>
        <p>Every block has a number face and an operator face. Even slots show numbers; odd slots show operators.</p>
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Flags Around the World — remember the flags, then find five          */
/* ------------------------------------------------------------------ */

const FL_PAL = ['#EA5A36', '#E2B04A', '#3F9488', '#7FA8D9', '#B58BC9', '#8BAA4A', '#F3E7CE', '#15201B'];
interface Flag { c: [number, number, number]; dir: 0 | 1; sym: 0 | 1 | 2 | 3 }
export function flagKey(f: Flag): string {
  return `${f.c.join('-')}|${f.dir}|${f.sym}`;
}
export function flagSvg(f: Flag) {
  return (
    <svg viewBox="0 0 60 40" className="fl-svg" aria-hidden="true">
      <rect width="60" height="40" fill={FL_PAL[f.c[0]]} />
      {[0, 1, 2].map((k) =>
        f.dir === 0 ? <rect key={k} x={k * 20} y="0" width="20" height="40" fill={FL_PAL[f.c[k]]} /> : <rect key={k} x="0" y={k * 13.33} width="60" height="13.34" fill={FL_PAL[f.c[k]]} />,
      )}
      {f.sym === 1 && <polygon points="30,6 34,17 46,17 36,23 40,34 30,27 20,34 24,23 14,17 26,17" fill="#F3E7CE" stroke="#15201B" strokeWidth="1.6" />}
      {f.sym === 2 && <circle cx="30" cy="20" r="9" fill="#F3E7CE" stroke="#15201B" strokeWidth="1.8" />}
      {f.sym === 3 && <path d="M22 20h16M30 12v16" stroke="#F3E7CE" strokeWidth="5" strokeLinecap="round" />}
    </svg>
  );
}
function flRand(r: Rnd, avoid: Set<string>): Flag {
  for (let k = 0; k < 200; k++) {
    const ids = shuffle([0, 1, 2, 3, 4, 5, 6, 7], r);
    const f: Flag = { c: [ids[0], ids[1], ids[2]], dir: r() < 0.5 ? 0 : 1, sym: Math.floor(r() * 4) as Flag['sym'] };
    if (!avoid.has(flagKey(f))) { avoid.add(flagKey(f)); return f; }
  }
  return { c: [0, 1, 2], dir: 0, sym: 0 };
}
const FL_ROUNDS = 2;
const FL_SEQ_MS = 9000;

function FlagsGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'seq' | 'find' | 'result' | 'done'>('intro');
  const [round, setRound] = useState(0);
  const [seq, setSeq] = useState<Flag[]>([]);
  const [grid, setGrid] = useState<Flag[]>([]);
  const [targets, setTargets] = useState<number[]>([]);
  const [marks, setMarks] = useState<number[]>([]);
  const [seqStart, setSeqStart] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [hits, setHits] = useState(0);
  const [total, setTotal] = useState(0);
  const now = useNow(200);

  const openRound = (idx: number) => {
    const r = rng();
    const avoid = new Set<string>();
    const s = Array.from({ length: 10 }, () => flRand(r, avoid));
    const targetFlags = shuffle(s, r).slice(0, 5);
    const targetKeys = new Set(targetFlags.map(flagKey));
    const fresh: Flag[] = [];
    while (fresh.length < 20) {
      const f = flRand(r, avoid);
      if (!targetKeys.has(flagKey(f))) fresh.push(f);
    }
    const cells = shuffle([...targetFlags, ...fresh], r);
    setSeq(s);
    setGrid(cells);
    setTargets(cells.map((f, i) => (targetKeys.has(flagKey(f)) && targetFlags.some((x) => flagKey(x) === flagKey(f)) ? i : -1)).filter((i) => i >= 0));
    setMarks([]);
    setRound(idx);
    setSeqStart(Date.now());
    setDeadline(Date.now() + 90000);
    setStage('seq');
  };
  const begin = () => { setTotal(0); setHits(0); openRound(0); };
  useEffect(() => {
    if (stage === 'seq' && now - seqStart >= FL_SEQ_MS) setStage('find');
    if (stage === 'find' && now >= deadline) check(marks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, stage, seqStart, deadline]);
  const check = (mk: number[]) => {
    const h = mk.filter((i) => targets.includes(i)).length;
    setHits(h);
    setTotal((t) => t + h);
    setStage('result');
  };
  const tap = (i: number) => {
    if (stage !== 'find') return;
    if (marks.includes(i)) { setMarks(marks.filter((x) => x !== i)); return; }
    if (marks.length >= 5) return;
    const nm = [...marks, i];
    setMarks(nm);
    if (nm.length === 5) window.setTimeout(() => check(nm), 120);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Show the flags"
          steps={['A sequence of ten flags is shown, once through in about nine seconds. Remember them.', 'Then a 5×5 grid of 25 flags appears. Exactly five of them were in the sequence.', 'Tap the five you recognise, then check (it locks at five taps). Two rounds; ten points in all.']}>
          <p className="card-note">At this table Flags Around the World is a solo memory game with generated flags and a single showing of the sequence.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Two grids" tone={total >= 8 ? 'cure' : total >= 4 ? 'b' : 'v'} title={`${total} of 10 flags found.`} reason={total >= 8 ? 'Almost every flag stuck.' : 'The grid hides them well.'}
          stats={[{ label: 'Flags found', value: `${total} / 10` }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  if (stage === 'seq') {
    const idx = Math.min(9, Math.floor((now - seqStart) / (FL_SEQ_MS / 10)));
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <div className="solo-strip">
          <div className="solo-strip-left">
            <span className="solo-strip-label">Round {round + 1} of {FL_ROUNDS} · flag {idx + 1} of 10</span>
            <span className="solo-strip-sub">Remember each flag. They vanish in a moment.</span>
          </div>
        </div>
        <section className="paper fl-stage">{flagSvg(seq[idx])}</section>
        <button className="btn btn-line-felt btn-sm" onClick={() => setStage('find')}>Skip to the grid</button>
      </MFrame>
    );
  }
  if (stage === 'result') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <section className="paper verdict">
          <span className={`stamp stamp-big ${hits >= 4 ? 'stamp-cure' : 'stamp-b'}`}>{hits} of 5</span>
          <h1 className="display verdict-title">{hits === 5 ? 'Every flag spotted.' : `${hits} of the five found.`}</h1>
          <p className="verdict-reason">The five flags from the sequence are ringed below.</p>
          <div className="fl-mini-grid">
            {grid.map((f, i) => (
              <span key={i} className={cn('fl-mini', targets.includes(i) && 'target', marks.includes(i) && (targets.includes(i) ? 'hit' : 'miss'))}>{flagSvg(f)}</span>
            ))}
          </div>
          <button className="btn btn-ink btn-block" style={{ marginTop: 12 }} onClick={() => (round + 1 >= FL_ROUNDS ? setStage('done') : openRound(round + 1))}>{round + 1 >= FL_ROUNDS ? 'See the tally' : 'Next grid (2 of 2)'}</button>
          <button className="btn btn-line btn-block" style={{ marginTop: 8 }} onClick={onBack}>Back to the day</button>
        </section>
      </MFrame>
    );
  }
  const remain = Math.max(0, deadline - now);
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round + 1} of {FL_ROUNDS} · mark five flags from the sequence</span>
          <span className="solo-strip-sub">Marked {marks.length} of 5</span>
        </div>
        <span className={cn('solo-clock display num', remain <= 10000 && 'urgent')}>{fmtClock(remain)}</span>
      </div>
      <section className="paper fl-grid">
        {grid.map((f, i) => (
          <button key={i} type="button" className={cn('fl-cell', marks.includes(i) && 'marked')} onClick={() => tap(i)} aria-pressed={marks.includes(i)} aria-label={`Flag ${i + 1}${marks.includes(i) ? ', marked' : ''}`}>
            {flagSvg(f)}
            {marks.includes(i) && <i className="sd-mark" aria-hidden="true">✕</i>}
          </button>
        ))}
      </section>
      <div className="btn-row">
        <button className="btn btn-line-felt btn-sm" onClick={() => setMarks([])} disabled={marks.length === 0}>Clear marks</button>
        <button className="btn btn-ink btn-sm" onClick={() => check(marks)} disabled={marks.length === 0}>Check marks</button>
      </div>
    </MFrame>
  );
}

export { AuctionBingoGame, SymmetryPuzzleGame, HiddenWordGame, TowerEquationsGame, FlagsGame };
