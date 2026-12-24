import { useState } from 'react';
import { MFrame, MIntro, MResult, Picks, ScoreLines, rng, pick, shuffle, type MProps } from './kit';
import { cn } from '../../lib/util';
import type { Rnd } from '../../lib/rng';

/* ------------------------------------------------------------------ */
/* Balance Mancala — keep three colours level                          */
/* ------------------------------------------------------------------ */

const BM_RING = 14;
const BM_COL_NAMES = ['Red', 'Blue', 'Green'];
const BM_COL_HEX = ['#EA5A36', '#7FA8D9', '#3F9488'];
const BM_WHO = ['You', 'House 1', 'House 2'];
const BM_PIECE = ['#E2B04A', '#F3E7CE', '#B58BC9'];
export function bmColor(pos: number): number {
  if (pos === 0 || pos === 7) return -1;
  const n = pos <= 6 ? pos : pos - 7;
  return (n - 1) % 3;
}
export function bmSow(pieces: number[][], pos: number, who: number): { pieces: number[][]; lastPos: number; gained: number } {
  const np = pieces.map((p) => p.slice());
  const lifted = np[pos].slice();
  np[pos] = [0, 0, 0];
  const count = lifted[0] + lifted[1] + lifted[2];
  const order: number[] = [];
  for (let k = 0; k < lifted[2]; k++) order.push(2);
  for (let k = 0; k < lifted[1]; k++) order.push(1);
  for (let k = 0; k < lifted[0]; k++) order.push(0);
  const seq = who === 0 ? order : [...order.filter((o) => o !== who), ...order.filter((o) => o === who)];
  for (let k = 1; k <= count; k++) {
    const target = (pos + k) % BM_RING;
    np[target][seq[k - 1]] += 1;
  }
  const lastPos = (pos + count) % BM_RING;
  return { pieces: np, lastPos, gained: np[lastPos][0] + np[lastPos][1] + np[lastPos][2] };
}
export function bmScoreFor(scores: number[][], who: number, lastPos: number, gained: number): void {
  const sc = scores[who];
  const col = bmColor(lastPos);
  if (lastPos === 0) {
    const hi = sc.indexOf(Math.max(...sc));
    sc[hi] += gained;
  } else if (lastPos === 7) {
    const lo = sc.indexOf(Math.min(...sc));
    sc[lo] += gained;
  } else sc[col] += gained;
}
export function bmFinal(sc: number[]): number {
  return 2 * Math.min(...sc) - Math.max(...sc);
}

export function BalanceMancalaGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'setup' | 'play' | 'done'>('intro');
  const [pieces, setPieces] = useState<number[][]>(() => Array.from({ length: BM_RING }, () => [0, 0, 0]));
  const [scores, setScores] = useState<number[][]>(() => [[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
  const [placed, setPlaced] = useState(0);
  const [round, setRound] = useState(1);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const begin = () => {
    setPieces(Array.from({ length: BM_RING }, () => [0, 0, 0]));
    setScores([[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
    setPlaced(0);
    setRound(1);
    setLog(['Setup: tap four different spaces (or the same, up to two pieces) to place your four pieces.']);
    setStage('setup');
  };

  const setupTap = (i: number) => {
    if (stage !== 'setup' || placed >= 4) return;
    if (pieces[i][0] + pieces[i][1] + pieces[i][2] >= 2) return;
    const np = pieces.map((p) => p.slice());
    np[i][0] += 1;
    const nplaced = placed + 1;
    setPieces(np);
    setPlaced(nplaced);
    if (nplaced >= 4) {
      const r = rng();
      for (const who of [1, 2]) {
        let left = 4;
        let guard = 0;
        while (left > 0 && guard++ < 200) {
          const j = Math.floor(r() * BM_RING);
          if (np[j][0] + np[j][1] + np[j][2] >= 2) continue;
          np[j][who] += 1;
          left--;
        }
      }
      setPieces(np.map((p) => p.slice()));
      setLog(['All twelve pieces are on the ring. Pick a space holding one of your pieces to sow clockwise.']);
      setStage('play');
    }
  };

  const finish = (sc: number[][], lg: string[]) => {
    setScores(sc);
    setLog(lg.slice(0, 8));
    setStage('done');
  };

  const botMove = (ps: number[][], sc: number[][], who: number, lg: string[]) => {
    const r = rng();
    const opts = ps.map((p, i) => (p[who] > 0 ? i : -1)).filter((i) => i >= 0);
    if (!opts.length) return { ps, sc };
    const pos = pick(opts, r);
    const res = bmSow(ps, pos, who);
    const np = res.pieces;
    // the bot keeps the last piece for itself by construction of bmSow; score for the bot
    const liftedCount = res.gained;
    void liftedCount;
    const nsc = sc.map((s) => s.slice());
    // recompute the owner of the last piece: bmSow puts the player's pieces last
    const lastCount = np[res.lastPos][0] + np[res.lastPos][1] + np[res.lastPos][2];
    const tmp = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    tmp[who] = nsc[who].slice();
    bmScoreFor(tmp, who, res.lastPos, lastCount);
    nsc[who] = tmp[who];
    lg.unshift(`${BM_WHO[who]} sows from ${pos === 0 ? 'the Devil' : pos === 7 ? 'the Angel' : 'plate ' + pos}, landing on ${res.lastPos === 0 ? 'the Devil' : res.lastPos === 7 ? 'the Angel' : 'plate ' + res.lastPos}.`);
    return { ps: np, sc: nsc };
  };

  const play = (pos: number) => {
    if (stage !== 'play' || busy || pieces[pos][0] <= 0) return;
    setBusy(true);
    const r = rng();
    const lifted = pieces[pos][0] + pieces[pos][1] + pieces[pos][2];
    const res = bmSow(pieces, pos, 0);
    const np = res.pieces;
    const nsc = scores.map((s) => s.slice());
    bmScoreFor(nsc, 0, res.lastPos, res.gained);
    const lg: string[] = [`You lift ${lifted} piece${lifted === 1 ? '' : 's'} from ${pos === 0 ? 'the Devil' : pos === 7 ? 'the Angel' : 'plate ' + pos} and land on ${res.lastPos === 0 ? 'the Devil' : res.lastPos === 7 ? 'the Angel' : 'plate ' + res.lastPos}.`];
    let ps = np;
    let sc = nsc;
    for (const who of [1, 2]) {
      const out = botMove(ps, sc, who, lg);
      ps = out.ps;
      sc = out.sc;
    }
    const over = ps.some((p) => false) || sc.some((s) => Math.max(...s) >= 20) || round >= 12;
    if (over) {
      finish(sc, lg);
      setPieces(ps);
      setBusy(false);
      return;
    }
    setPieces(ps);
    setScores(sc);
    setRound(round + 1);
    setLog(lg.slice(0, 8));
    setBusy(false);
  };


  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Place your four pieces"
          steps={['A ring of 14 spaces: the black Devil, 12 coloured plates (red, blue, green twice each) and the white Angel.', 'Each player has four pieces and three scores. First place your four pieces on any spaces (at most two pieces per space during setup).', 'On your turn lift every piece from a space holding one of yours and sow them clockwise, one per space — your own pieces drop last, so you land on the scoring space.', 'The last piece dropped scores one point per piece on that space. A plate scores its colour; the Angel adds to your lowest colour, the Devil to your highest. First to 20 in any colour ends it; final score is twice your lowest colour minus your highest.']}>
          <p className="card-note">At this table you play one seat against two house players, and your own pieces always drop last when you sow.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const finals = scores.map(bmFinal);
    const win = finals[0] === Math.max(...finals);
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="The ring settles" tone={win ? 'cure' : 'v'} title={win ? 'Three colours, still level.' : 'The house balanced better.'} reason={`Final score = twice your lowest colour minus your highest: ${scores[0].join('/')} → ${finals[0]}.`}
          stats={[0, 1, 2].map((k) => ({ label: BM_WHO[k], value: `${finals[k]}` }))}
          onAgain={() => setStage('intro')} onBack={onBack}>
          <ScoreLines rows={[0, 1, 2].map((k) => ({ name: BM_WHO[k], value: `R${scores[k][0]} B${scores[k][1]} G${scores[k][2]} → ${finals[k]}`, me: k === 0 }))} />
        </MResult>
      </MFrame>
    );
  }
  const label = (i: number) => (i === 0 ? 'Devil' : i === 7 ? 'Angel' : String(i <= 6 ? i : i - 7).padStart(2, '0'));
  const col = bmColor(i0());
  function i0() { return 0; }
  void col;
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">{stage === 'setup' ? `Place your pieces (${placed} of 4)` : `Turn ${round} of 12`}</span>
          <span className="solo-strip-sub">{stage === 'setup' ? 'Tap spaces for your four gold pieces.' : 'Tap a space holding one of your pieces to lift and sow.'}</span>
        </div>
        <span className="chip chip-felt">You R{scores[0][0]} B{scores[0][1]} G{scores[0][2]}</span>
      </div>
      <section className="paper bm-card">
        {[0, 1].map((half) => (
          <div className="bm-row" key={half}>
            {Array.from({ length: 7 }, (_, k) => {
              const i = half * 7 + k;
              const c = bmColor(i);
              const selectable = stage === 'setup' ? pieces[i][0] + pieces[i][1] + pieces[i][2] < 2 : pieces[i][0] > 0;
              return (
                <button key={i} type="button" className={cn('bm-space', selectable && 'can', i === 0 && 'devil', i === 7 && 'angel')} onClick={() => (stage === 'setup' ? setupTap(i) : play(i))} disabled={stage === 'play' ? !selectable || busy : !selectable}>
                  <span className="bm-label">{label(i)}</span>
                  {c >= 0 && <span className="bm-color" style={{ background: BM_COL_HEX[c] }} />}
                  <span className="bm-pieces">
                    {[0, 1, 2].map((w) => Array.from({ length: pieces[i][w] }, (_, k) => <i key={`${w}-${k}`} style={{ background: BM_PIECE[w] }} />))}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
        <div className="rr-legend">
          {BM_WHO.map((n, k) => <span key={n} className={cn('rr-tag', k === 0 && 'me')}><i style={{ background: BM_PIECE[k] }} /> {n}</span>)}
        </div>
      </section>
      <section className="paper">
        <ScoreLines rows={BM_WHO.map((n, k) => ({ name: n, value: `R ${scores[k][0]} · B ${scores[k][1]} · G ${scores[k][2]}`, me: k === 0 }))} />
      </section>
      <section className="paper rr-log" aria-live="polite">
        {log.slice(0, 4).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Doubt and Bet — bid a colour and a count, then back it or doubt it   */
/* ------------------------------------------------------------------ */

const DB_COLORS = ['Coral', 'Amber', 'Leaf', 'Sky', 'Lilac'];
const DB_HEX = ['#EA5A36', '#E2B04A', '#8BAA4A', '#7FA8D9', '#B58BC9', '#F3E7CE'];
const DB_WHO = ['You', 'House 1', 'House 2', 'House 3'];
const DB_ROUNDS = 8;
interface DBState {
  chips: number[];
  round: number;
  hands: number[][];
  bid: { by: number; color: number; count: number } | null;
  turn: number;
  starters: number;
  phase: 'myBid' | 'myRespond' | 'botTurn' | 'reveal' | 'done';
  log: string[];
  reveal?: { lines: string[]; delta: string };
}
function dbDeal(r: Rnd): number[][] {
  const deck: number[] = [];
  for (let c = 0; c < 5; c++) for (let k = 0; k < 10; k++) deck.push(c);
  for (let k = 0; k < 10; k++) deck.push(5);
  const sh = shuffle(deck, r);
  return [0, 1, 2, 3].map((p) => sh.slice(p * 5, p * 5 + 5));
}
function dbCount(hands: number[][], color: number): number {
  let n = 0;
  for (const h of hands) for (const c of h) if (c === color || c === 5) n++;
  return n;
}
function dbBotEst(hand: number[], color: number): number {
  let own = 0;
  for (const c of hand) if (c === color || c === 5) own++;
  return own + 2.6;
}

export function DoubtBetGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [s, setS] = useState<DBState | null>(null);
  const [bidColor, setBidColor] = useState(0);
  const [bidCount, setBidCount] = useState(1);

  const startRound = (st: DBState): DBState => {
    const r = rng();
    const hands = dbDeal(r);
    const starters = (st.round - 1) % 4;
    const base: DBState = { ...st, hands, bid: null, turn: starters, starters, phase: 'myBid', reveal: undefined, log: [`Round ${st.round + 1}: five cards each. ${DB_WHO[starters]} bids first.`] };
    if (starters !== 0) return dbBots(base);
    return base;
  };
  const begin = () => {
    setS(startRound({ chips: [8, 8, 8, 8], round: 0, hands: [], bid: null, turn: 0, starters: 0, phase: 'myBid', log: [] }));
    setStage('play');
  };

  const dbBots = (st: DBState): DBState => {
    const r = rng();
    const s2: DBState = { ...st, log: st.log.slice(), bid: st.bid ? { ...st.bid } : null };
    let guard = 0;
    while (guard++ < 20) {
      if (s2.phase === 'myRespond' || s2.phase === 'myBid' || s2.phase === 'reveal' || s2.phase === 'done') break;
      const t = s2.turn;
      if (t === 0) break;
      if (!s2.bid) {
        // opening bid by a bot
        let color = Math.floor(r() * 5);
        let bestC = -1;
        for (let c = 0; c < 5; c++) {
          const own = s2.hands[t].filter((x) => x === c || x === 5).length;
          const score = own + r() * 1.5;
          if (score > bestC) { bestC = score; color = c; }
        }
        const count = Math.max(1, dbBotEst(s2.hands[t], color) - 0.5 + r() * 1.5);
        s2.bid = { by: t, color, count: Math.floor(count) };
        s2.log.unshift(`${DB_WHO[t]} bids at least ${s2.bid.count} ${DB_COLORS[color]}.`);
        if (s2.bid.by === (s2.starters + 3) % 4) { /* full circle */ }
        s2.turn = (t + 1) % 4;
        if (s2.turn === s2.bid.by) { return dbReveal(s2, -1); }
        if (s2.turn === 0) { s2.phase = 'myRespond'; return s2; }
        continue;
      }
      // respond to an existing bid
      if (t === s2.bid.by) return dbReveal(s2, -1);
      const est = dbBotEst(s2.hands[t], s2.bid.color);
      const nextCount = s2.bid.count + 1;
      if (nextCount <= est + r() * 0.8 && nextCount <= 12) {
        s2.bid = { by: t, color: s2.bid.color, count: nextCount };
        s2.log.unshift(`${DB_WHO[t]} raises to ${nextCount}.`);
        s2.turn = (t + 1) % 4;
        if (s2.turn === s2.bid.by) return dbReveal(s2, -1);
        if (s2.turn === 0) { s2.phase = 'myRespond'; return s2; }
      } else {
        return dbReveal(s2, t);
      }
    }
    return s2;
  };

  const dbReveal = (st: DBState, doubter: number): DBState => {
    const s2: DBState = { ...st, log: st.log.slice() };
    if (!s2.bid) return s2;
    const actual = dbCount(s2.hands, s2.bid.color);
    const chips = s2.chips.slice();
    let delta = '';
    const lines = [`${DB_WHO[s2.bid.by]} claimed at least ${s2.bid.count} ${DB_COLORS[s2.bid.color]}; the table holds ${actual}.`];
    if (doubter < 0) {
      if (actual >= s2.bid.count) {
        chips[s2.bid.by] += 2;
        delta = `${DB_WHO[s2.bid.by]} wins 2 chips from the bank — the bid was true.`;
      } else {
        chips[s2.bid.by] -= 2;
        delta = `${DB_WHO[s2.bid.by]} pays 2 chips to the bank — the bid was false.`;
      }
    } else {
      const loser = actual >= s2.bid.count ? doubter : s2.bid.by;
      const winner = loser === doubter ? s2.bid.by : doubter;
      chips[winner] += 2;
      chips[loser] -= 2;
      delta = `${DB_WHO[doubter]} doubted. ${DB_WHO[winner]} takes 2 chips — the bid was ${actual >= s2.bid.count ? 'true' : 'false'}.`;
    }
    s2.chips = chips;
    s2.phase = 'reveal';
    s2.reveal = { lines, delta };
    s2.log.unshift(delta);
    s2.log = s2.log.slice(0, 6);
    return s2;
  };

  const submitBid = () => {
    if (!s || s.phase !== 'myBid') return;
    const s2: DBState = { ...s, bid: { by: 0, color: bidColor, count: bidCount }, turn: 1, phase: 'botTurn', log: [`You bid at least ${bidCount} ${DB_COLORS[bidColor]}.`, ...s.log].slice(0, 6) };
    setS(dbBots(s2));
  };
  const respond = (doubt: boolean) => {
    if (!s || s.phase !== 'myRespond' || !s.bid) return;
    if (doubt) { setS(dbReveal({ ...s }, 0)); return; }
    const s2: DBState = { ...s, bid: { by: 0, color: s.bid.color, count: s.bid.count + 1 }, turn: 1, phase: 'botTurn', log: [`You raise to ${s.bid.count + 1}.`, ...s.log].slice(0, 6) };
    setS(dbBots(s2));
  };
  const nextRound = () => {
    if (!s) return;
    if (s.round + 1 >= DB_ROUNDS) { setStage('done'); return; }
    setS(startRound({ ...s, round: s.round + 1 }));
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Deal the first round"
          steps={['Four players, five secret cards each from 50 coloured cards plus 10 rainbows (rainbows count as every colour). Eight chips each; eight rounds.', 'The starter bids a colour and a count: “the whole table holds at least this many”. The next player either raises the count or doubts.', 'A doubt goes around with raises until someone doubts: all hands are shown. True bid — the bidder takes 2 chips from the doubter; false bid — the doubter takes 2 from the bidder.', 'If nobody doubts before it returns to the bidder, the bidder settles with the bank: +2 if true, −2 if false.']}>
          <p className="card-note">At this table raises are always +1 in the same colour, and the stake is a fixed 2 chips.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done' && s) {
    const best = Math.max(...s.chips);
    const win = s.chips[0] >= best;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Eight rounds" tone={win ? 'cure' : 'v'} title={win ? 'You leave with the chips.' : 'Out-doubted.'} reason={`You finish with ${s.chips[0]} chips.`}
          stats={DB_WHO.map((n, p) => ({ label: n, value: String(s.chips[p]) }))}
          onAgain={() => setStage('intro')} onBack={onBack}>
          <ScoreLines rows={DB_WHO.map((n, p) => ({ name: n, value: `${s.chips[p]} chips`, me: p === 0 }))} />
        </MResult>
      </MFrame>
    );
  }
  if (!s) return null;
  const hand = s.hands[0] || [];
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {s.round + 1} of {DB_ROUNDS}</span>
          <span className="solo-strip-sub">Your chips: {s.chips[0]} · {DB_WHO[s.starters]} starts</span>
        </div>
      </div>
      <section className="paper">
        <h3 className="card-title">Your five cards</h3>
        <div className="db-hand">
          {hand.map((c, i) => <span key={i} className="db-card" style={{ background: DB_HEX[c] }}>{c === 5 ? 'Rainbow' : DB_COLORS[c]}</span>)}
        </div>
        {s.bid && <p className="card-note">Current bid: <b>{DB_WHO[s.bid.by]}</b> says at least <b>{s.bid.count}</b> {DB_COLORS[s.bid.color]}.</p>}
      </section>
      {s.phase === 'myBid' && (
        <section className="paper">
          <h3 className="card-title">Your opening bid</h3>
          <Picks options={DB_COLORS.map((c, i) => ({ v: i, l: c }))} value={bidColor} onPick={(v) => setBidColor(v as number)} />
          <div className="btn-row" style={{ marginTop: 8, alignItems: 'center' }}>
            <button className="btn btn-line btn-sm" onClick={() => setBidCount(Math.max(1, bidCount - 1))}>−</button>
            <span className="chip">at least {bidCount}</span>
            <button className="btn btn-line btn-sm" onClick={() => setBidCount(Math.min(12, bidCount + 1))}>+</button>
          </div>
          <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} onClick={submitBid}>Bid {bidCount} {DB_COLORS[bidColor]}</button>
        </section>
      )}
      {s.phase === 'myRespond' && s.bid && (
        <section className="paper">
          <h3 className="card-title">{DB_WHO[s.bid.by]} bids {s.bid.count} {DB_COLORS[s.bid.color]}.</h3>
          <div className="btn-row">
            <button className="btn btn-v" onClick={() => respond(true)}>Doubt it</button>
            <button className="btn btn-ink" onClick={() => respond(false)} disabled={s.bid.count >= 12}>Raise to {s.bid.count + 1}</button>
          </div>
        </section>
      )}
      {s.phase === 'reveal' && s.reveal && (
        <section className="paper">
          <h3 className="card-title">The hands are shown</h3>
          {s.reveal.lines.map((l, i) => <p key={i} className="card-note">{l}</p>)}
          <p className="eq-feedback ok">{s.reveal.delta}</p>
          <button className="btn btn-ink btn-block" onClick={nextRound}>{s.round + 1 >= DB_ROUNDS ? 'See the final stacks' : 'Next round'}</button>
        </section>
      )}
      <section className="paper rr-log" aria-live="polite">
        {s.log.slice(0, 4).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}
      </section>
      <section className="paper">
        <ScoreLines rows={DB_WHO.map((n, p) => ({ name: n, value: `${s.chips[p]} chips`, me: p === 0 }))} />
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Big Small — answer face down, then bet over or under                */
/* ------------------------------------------------------------------ */

const BS_ROUNDS = 12;
interface BSState {
  chips: [number, number];
  hands: [number[], number[]];
  decks: [number[], number[]];
  round: number;
  dealer: number | null;
  duelCard: number | null;
  bet: { side: 'big' | 'small'; stake: number } | null;
  phase: 'duel' | 'bet' | 'reveal' | 'done';
  line: string;
}
function bsNew(r: Rnd): BSState {
  const cards = () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const deck = () => shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], r);
  return { chips: [10, 10], hands: [cards(), cards()], decks: [deck(), deck()], round: 1, dealer: null, duelCard: null, bet: null, phase: 'duel', line: '' };
}
function bsNextRound(s: BSState, r: Rnd): BSState {
  if (s.chips[0] <= 0 || s.chips[1] <= 0 || s.round >= BS_ROUNDS) return { ...s, phase: 'done', line: s.chips[0] <= 0 ? 'You are out of chips.' : s.chips[1] <= 0 ? 'The house is out of chips.' : 'Twelve rounds are done.' };
  const round = s.round + 1;
  const duelist = round % 2 === 1 ? 0 : 1;
  const deck = s.decks[duelist].slice();
  const dealer = deck.pop() ?? 5;
  const decks: [number[], number[]] = [s.decks[0].slice(), s.decks[1].slice()];
  decks[duelist] = deck;
  void r;
  return { ...s, round, dealer, decks, duelCard: null, bet: null, phase: 'duel', line: `Round ${round}: ${duelist === 0 ? 'you duel' : 'the house duels'} — a ${dealer} is turned up.` };
}

function bsSettle(s: BSState, duel: number, bet: { side: 'big' | 'small'; stake: number }): BSState {
  const duelist = s.round % 2 === 1 ? 0 : 1;
  const bettor = 1 - duelist;
  const chips: [number, number] = [s.chips[0], s.chips[1]];
  const dealer = s.dealer!;
  let line = `Dealer ${dealer}, duelist ${duelist === 0 ? 'you' : 'the house'} answered ${duel}. `;
  if (duel > dealer) {
    chips[duelist] += duel - dealer;
    line += `The duelist takes ${duel - dealer} from the bank. `;
  }
  if (duel === dealer) line += 'Equal cards: the stake comes back.';
  else if ((bet.side === 'big') === (duel > dealer)) {
    chips[bettor] += bet.stake;
    line += `${bettor === 0 ? 'Your' : 'The house’s'} ${bet.side.toUpperCase()} bet wins ${bet.stake}.`;
  } else {
    chips[bettor] -= bet.stake;
    line += `${bettor === 0 ? 'Your' : 'The house’s'} ${bet.side.toUpperCase()} bet loses ${bet.stake}.`;
  }
  const hands: [number[], number[]] = [s.hands[0].slice(), s.hands[1].slice()];
  hands[duelist] = hands[duelist].filter((c) => c !== duel);
  return { ...s, chips, hands, duelCard: duel, bet, phase: 'reveal', line };
}

export function BigSmallGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [s, setS] = useState<BSState | null>(null);
  const [side, setSide] = useState<'big' | 'small'>('big');
  const [stake, setStake] = useState(1);

  const begin = () => {
    const r = rng();
    const base = bsNew(r);
    const first: BSState = { ...base, dealer: base.decks[0][base.decks[0].length - 1], decks: [base.decks[0].slice(0, -1), base.decks[1]] };
    // round 1: you duel first
    setS({ ...first, line: `Round 1: you duel — a ${first.dealer} is turned up.` });
    setSide('big');
    setStake(1);
    setStage('play');
  };

  const botDuelCard = (s2: BSState): number => {
    const hand = s2.hands[1];
    const higher = hand.filter((c) => c > s2.dealer!);
    const r = rng();
    if (higher.length && r() < 0.75) return Math.min(...higher);
    return pick(hand, r);
  };
  const botBet = (s2: BSState): { side: 'big' | 'small'; stake: number } => {
    const hand = s2.hands[0]; // cards the other player could answer with
    const dealer = s2.dealer!;
    const big = hand.filter((c) => c > dealer).length;
    const small = hand.filter((c) => c < dealer).length;
    const r = rng();
    return { side: big >= small ? 'big' : 'small', stake: Math.min(s2.chips[1], 1 + Math.floor(r() * 2)) };
  };

  const chooseDuel = (card: number) => {
    if (!s || s.phase !== 'duel') return;
    const s2: BSState = { ...s, duelCard: card, phase: 'bet', line: `You answered face down. The house now bets on your card.` };
    const bet = botBet({ ...s2, chips: [s.chips[0], s.chips[1]] });
    // the house bets against your hidden answer
    const withBet: BSState = { ...s2, bet: null, line: `You answered face down. The house bets ${bet.stake} on ${bet.side.toUpperCase()}. Do you let it ride?` };
    void s2;
    setS({ ...withBet, bet });
    setSide(bet.side);
    setStake(bet.stake);
  };

  const acceptHouseBet = () => {
    if (!s || s.phase !== 'bet' || !s.bet || s.duelCard === null) return;
    setS(bsSettle(s, s.duelCard, s.bet));
  };

  const confirmBet = () => {
    if (!s || s.phase !== 'bet' || s.duelCard === null) return;
    setS(bsSettle(s, s.duelCard, { side, stake }));
  };

  const houseDuelAndYouBet = () => {
    // round is even: house duels (hidden card), you bet
    if (!s || s.phase !== 'duel') return;
    const card = botDuelCard(s);
    setS({ ...s, duelCard: card, phase: 'bet', line: `The house has answered ${s.dealer} face down. Stake your bet on whether its card is bigger or smaller.` });
  };

  const nextRound = () => {
    if (!s) return;
    const r = rng();
    const s2 = bsNextRound(s, r);
    if (s2.phase === 'done') { setS(s2); setStage('done'); return; }
    setS({ ...s2, line: s2.line + (s2.round % 2 === 1 ? ' Answer with one of your cards.' : ' The house answers face down — then you bet on it.') });
    setSide('big');
    setStake(1);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Turn the first dealer card"
          steps={['You and the house each hold cards 0 to 10, a dealer deck 1 to 9, and 10 chips. Twelve rounds; roles swap every round.', 'The dealer card is turned face up. The duelist answers with one card face down; the bettor stakes 1–3 chips on BIG (higher) or SMALL (lower).', 'Correct bet wins the stake, wrong bet loses it, equal cards return it. If the duelist’s card is higher than the dealer card, the duelist also takes the difference from the bank.', 'A player whose chips reach 0 loses at once. More chips after twelve rounds wins.']}>
          <p className="card-note">At this table Big Small is you against the house; when the house duels, it chooses its card behind its screen.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done' && s) {
    const win = s.chips[0] > s.chips[1];
    const tie = s.chips[0] === s.chips[1];
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={win ? 'More chips' : tie ? 'Level' : 'Short stack'} tone={win ? 'cure' : tie ? 'b' : 'v'} title={win ? 'You finish with more chips.' : tie ? 'All square.' : 'The house finishes ahead.'} reason={`You: ${s.chips[0]} chips · House: ${s.chips[1]} chips. ${s.line}`}
          stats={[{ label: 'Your chips', value: String(s.chips[0]) }, { label: 'House', value: String(s.chips[1]) }, { label: 'Rounds', value: String(s.round) }]}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  if (!s) return null;
  const iDuel = s.round % 2 === 1;
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {s.round} of {BS_ROUNDS} · {iDuel ? 'you duel' : 'the house duels'}</span>
          <span className="solo-strip-sub">{s.line}</span>
        </div>
        <span className="chip chip-felt">You {s.chips[0]} · House {s.chips[1]}</span>
      </div>
      <section className="paper bs-table">
        <div className="bs-dealer">
          <span className="bs-label">Dealer card</span>
          <b className="display num bs-big">{s.dealer}</b>
        </div>
        <div className="bs-duel">
          <span className="bs-label">{iDuel ? 'Your answer' : 'House answer'}</span>
          <b className="display num bs-big">{s.duelCard === null ? '?' : s.phase === 'reveal' || iDuel ? s.duelCard : '?'}</b>
        </div>
      </section>
      {s.phase === 'duel' && iDuel && (
        <section className="paper">
          <h3 className="card-title">Play a card face down</h3>
          <div className="ro-hand">{s.hands[0].map((c) => <button key={c} type="button" className="ro-card" onClick={() => chooseDuel(c)}>{c}</button>)}</div>
        </section>
      )}
      {s.phase === 'duel' && !iDuel && (
        <section className="paper">
          <button className="btn btn-ink btn-block" onClick={houseDuelAndYouBet}>Let the house answer</button>
        </section>
      )}
      {s.phase === 'bet' && iDuel && (
        <section className="paper">
          <h3 className="card-title">The house bets {s.bet?.stake} on {s.bet?.side.toUpperCase()}.</h3>
          <p className="card-note">Your answer is already face down — the house can only see the dealer card.</p>
          <button className="btn btn-ink btn-block" onClick={acceptHouseBet}>Reveal and settle</button>
        </section>
      )}
      {s.phase === 'bet' && !iDuel && (
        <section className="paper">
          <h3 className="card-title">Your bet</h3>
          <Picks options={[{ v: 'big', l: `BIG — over ${s.dealer}` }, { v: 'small', l: `SMALL — under ${s.dealer}` }]} value={side} onPick={(v) => setSide(v as 'big' | 'small')} />
          <Picks options={[1, 2, 3].filter((x) => x <= s.chips[0]).map((x) => ({ v: x, l: `${x} chip${x === 1 ? '' : 's'}` }))} value={stake} onPick={(v) => setStake(v as number)} />
          <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} onClick={confirmBet}>Bet {stake} on {side.toUpperCase()}</button>
        </section>
      )}
      {s.phase === 'reveal' && (
        <section className="paper">
          <p className="eq-feedback ok" aria-live="polite">{s.line}</p>
          <button className="btn btn-ink btn-block" onClick={nextRound}>{s.chips[0] <= 0 || s.chips[1] <= 0 || s.round >= BS_ROUNDS ? 'See the final stack' : 'Next round'}</button>
        </section>
      )}
      {s.phase !== 'bet' && s.phase !== 'reveal' && iDuel && (
        <section className="paper"><ScoreLines rows={[{ name: 'Your cards left', value: String(s.hands[0].length), me: true }, { name: 'House cards left', value: String(s.hands[1].length) }]} /></section>
      )}
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Questions and Truth — bid for the right to ask, or declare           */
/* ------------------------------------------------------------------ */

const QT_SUITS = ['♠', '♥', '♦', '♣'];
const QT_RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
interface QCard { r: number; s: number }
function qtText(c: QCard): string {
  return `${QT_RANK[c.r]}${QT_SUITS[c.s]}`;
}
export function qtValidRow(row: QCard[]): boolean {
  for (let s = 0; s < 4; s++) {
    const rs = row.filter((c) => c.s === s).map((c) => c.r);
    for (let i = 1; i < rs.length; i++) if (rs[i] <= rs[i - 1]) return false;
  }
  return true;
}
export function qtGenRow(r: Rnd): QCard[] {
  const deck: QCard[] = [];
  for (let s = 0; s < 4; s++) for (let rk = 1; rk <= 13; rk++) deck.push({ r: rk, s });
  for (let k = 0; k < 400; k++) {
    const row = shuffle(deck, r).slice(0, 8);
    if (qtValidRow(row)) return row;
  }
  // guaranteed: four spades low, then four hearts low
  return [...Array.from({ length: 4 }, (_, i) => ({ r: i + 1, s: 0 })), ...Array.from({ length: 4 }, (_, i) => ({ r: i + 1, s: 1 }))];
}
const QT_QUESTIONS = ['How many spades (♠)?', 'How many letter cards (A, J, Q, K)?', 'Sum of the ranks in positions 1 to 3?', 'Position of the highest card?', 'How many cards share their rank with another card?', 'Sum of the ranks in positions 6 to 8?'];
export function qtAsk(row: QCard[], q: number): string {
  if (q === 0) return String(row.filter((c) => c.s === 0).length);
  if (q === 1) return String(row.filter((c) => [1, 11, 12, 13].includes(c.r)).length);
  if (q === 2) return String(row.slice(0, 3).reduce((a, c) => a + c.r, 0));
  if (q === 3) {
    const max = Math.max(...row.map((c) => c.r));
    return row.map((c, i) => (c.r === max ? i + 1 : -1)).filter((i) => i > 0).join(' and ');
  }
  if (q === 4) {
    const cnt = new Map<number, number>();
    for (const c of row) cnt.set(c.r, (cnt.get(c.r) || 0) + 1);
    return String(row.filter((c) => (cnt.get(c.r) || 0) > 1).length);
  }
  return String(row.slice(5, 8).reduce((a, c) => a + c.r, 0));
}
function qtDecoys(row: QCard[], r: Rnd): QCard[][] {
  const out: QCard[][] = [row];
  for (let k = 0; k < 3; k++) {
    const copy = row.map((c) => ({ ...c }));
    const swaps = 1 + Math.floor(r() * 3);
    for (let t = 0; t < swaps; t++) {
      const i = Math.floor(r() * 8);
      const nr = Math.min(13, Math.max(1, copy[i].r + (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 2))));
      copy[i] = { ...copy[i], r: nr };
    }
    out.push(copy);
  }
  return out;
}

export function QuestionsTruthGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [myRow, setMyRow] = useState<QCard[]>([]);
  const [botRow, setBotRow] = useState<QCard[]>([]);
  const [tokens, setTokens] = useState<[number, number]>([8, 8]);
  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState<'bid' | 'act' | 'declare' | 'done'>('bid');
  const [log, setLog] = useState<string[]>([]);
  const [bid, setBid] = useState(0);
  const [decoyIdx, setDecoyIdx] = useState<{ rows: QCard[][]; correct: number } | null>(null);
  const [won, setWon] = useState(false);
  const [gStats, setGStats] = useState({ questions: 0 });

  const begin = () => {
    const r = rng();
    const mine = qtGenRow(r);
    const bot = qtGenRow(r);
    // if identical, tweak
    setMyRow(mine);
    setBotRow(bot);
    setTokens([8, 8]);
    setRound(1);
    setBid(0);
    setLog(['Your row is dealt. Only you can see it — the house’s row is hidden from you.', 'Each round you both secretly bid tokens. Higher bid wins one action: ask a question, or declare the house’s whole row.']);
    setPhase('bid');
    setGStats({ questions: 0 });
    setStage('play');
    void mine;
  };

  const botTurn = (tk: [number, number], rd: number, curLog: string[], newQuestions: number) => {
    const r = rng();
    const q = Math.floor(r() * QT_QUESTIONS.length);
    const ans = qtAsk(myRow, q);
    const next: [number, number] = [tk[0], tk[1]];
    if (rd >= 3) next[1] = Math.min(12, next[1] + 2);
    setLog([`The house asks about your row — “${QT_QUESTIONS[q]}” → ${ans}.`, ...curLog].slice(0, 6));
    setTokens(next);
    setGStats({ questions: newQuestions + 1 });
    setBid(0);
    setRound(rd + 1);
    setPhase(rd + 1 > 10 ? 'done' : 'bid');
    if (rd + 1 > 10) setStage('done');
  };

  const submitBid = () => {
    if (phase !== 'bid') return;
    const r = rng();
    const botBid = Math.min(tokens[1], Math.floor(r() * 3) + (round > 3 ? 0 : 0));
    const nt: [number, number] = [tokens[0] - bid, tokens[1] - botBid];
    if (round + 1 >= 3) {
      // tokens are topped up at the start of rounds from 3 on; applied when next round begins via botTurn/add
      nt[0] = Math.min(12, nt[0] + (round >= 2 ? 2 : 0));
      nt[1] = Math.min(12, nt[1] + (round >= 2 ? 2 : 0));
    }
    setTokens(nt);
    if (bid > botBid) {
      setLog([`You bid ${bid}, the house bid ${botBid} — you have the floor.`, ...log].slice(0, 6));
      setPhase('act');
    } else if (botBid > bid) {
      const q = Math.floor(r() * QT_QUESTIONS.length);
      const ans = qtAsk(myRow, q);
      setLog([`The house bid ${botBid} to your ${bid}. It asks: “${QT_QUESTIONS[q]}” → ${ans}.`, ...log].slice(0, 6));
      setGStats({ questions: gStats.questions + 1 });
      if (round + 1 > 10) { setPhase('done'); setStage('done'); } else { setRound(round + 1); setBid(0); setPhase('bid'); }
    } else {
      setLog([`Both bid ${bid} — nobody acts this round.`, ...log].slice(0, 6));
      if (round + 1 > 10) { setPhase('done'); setStage('done'); } else { setRound(round + 1); setBid(0); setPhase('bid'); }
    }
  };

  const ask = (q: number) => {
    if (phase !== 'act') return;
    const ans = qtAsk(botRow, q);
    setLog([`You ask: “${QT_QUESTIONS[q]}” → ${ans}.`, ...log].slice(0, 6));
    setGStats({ questions: gStats.questions + 1 });
    if (round + 1 > 10) { setPhase('done'); setStage('done'); } else { setPhase('bid'); setRound(round + 1); setBid(0); }
  };

  const openDeclare = () => {
    const r = rng();
    const rows = shuffle(qtDecoys(botRow, r), r);
    setDecoyIdx({ rows, correct: rows.indexOf(botRow) });
    setPhase('declare');
  };
  const declare = (i: number) => {
    if (!decoyIdx) return;
    if (i === decoyIdx.correct) {
      setWon(true);
      setStage('done');
    } else {
      setLog(['Wrong declaration — the action is spent and the row stays hidden.', ...log].slice(0, 6));
      if (round + 1 > 10) { setPhase('done'); setStage('done'); } else { setPhase('bid'); setRound(round + 1); setBid(0); }
    }
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Lay the rows"
          steps={['You and the house each receive a hidden row of eight cards; within each suit the ranks rise from left to right. You see only your own row.', 'Ten rounds. Each round you both bid tokens secretly (0 to 3 here). Higher bid wins the action; all tokens bid are spent. From round 3 both receive 2 tokens each round.', 'The winner either asks one question about the rival’s row (answered truthfully, publicly) or declares the whole row.', 'Declare correctly and you win at once. A wrong declaration only costs the action. If ten rounds pass without a right declaration, you lose.']}>
          <p className="card-note">At this table rows are dealt for you, bids are capped at 3 tokens, and a declaration picks the rival’s row from four candidates.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={won ? 'Row declared' : 'Ten rounds'} tone={won ? 'cure' : 'v'} title={won ? 'Every card, right.' : 'The row stays a secret.'}
          reason={won ? `You declared the house’s row in round ${round}, after ${gStats.questions} question${gStats.questions === 1 ? '' : 's'}.` : `The house’s row was ${botRow.map(qtText).join(' ')}.`}
          stats={[{ label: 'Questions asked', value: String(gStats.questions) }, { label: 'Rounds', value: String(round) }]}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round} of 10 · tokens you {tokens[0]} · house {tokens[1]}</span>
          <span className="solo-strip-sub">Your row is shown below; the house’s row is hidden.</span>
        </div>
      </div>
      <section className="paper">
        <h3 className="card-title">Your row</h3>
        <div className="qt-row">{myRow.map((c, i) => <span key={i} className={cn('qt-card', c.s === 1 || c.s === 2 ? 'red' : '')}>{qtText(c)}</span>)}</div>
      </section>
      {phase === 'bid' && (
        <section className="paper">
          <h3 className="card-title">Bid tokens for the floor</h3>
          <Picks options={[0, 1, 2, 3].filter((x) => x <= tokens[0]).map((x) => ({ v: x, l: `${x} token${x === 1 ? '' : 's'}` }))} value={bid} onPick={(v) => setBid(v as number)} />
          <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} onClick={submitBid}>Bid {bid} token{bid === 1 ? '' : 's'}</button>
        </section>
      )}
      {phase === 'act' && (
        <section className="paper">
          <h3 className="card-title">You have the floor</h3>
          <div className="m-picks">
            {QT_QUESTIONS.map((q, i) => <button key={i} className="m-pick qt-q" onClick={() => ask(i)}>{q}</button>)}
          </div>
          <button className="btn btn-v btn-block" style={{ marginTop: 10 }} onClick={openDeclare}>Declare the house’s row</button>
        </section>
      )}
      {phase === 'declare' && decoyIdx && (
        <section className="paper">
          <h3 className="card-title">Which eight cards are the house’s row?</h3>
          <div className="qt-decoys">
            {decoyIdx.rows.map((row, i) => (
              <button key={i} className="qt-decoy" onClick={() => declare(i)}>
                {row.map((c, k) => <span key={k} className={cn('qt-card sm', c.s === 1 || c.s === 2 ? 'red' : '')}>{qtText(c)}</span>)}
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="paper rr-log" aria-live="polite">
        {log.slice(0, 5).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}
      </section>
    </MFrame>
  );
}

export { pick };
