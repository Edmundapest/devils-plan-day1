import { useState } from 'react';
import { MFrame, MIntro, MResult, Picks, ScoreLines, rng, pick, shuffle, sum, type MProps } from './kit';
import { cellsAt, orientationsOf, rotatedIndex } from '../../puzzle/polyomino';
import { cn } from '../../lib/util';

/* ------------------------------------------------------------------ */
/* Laying Grass — grow the biggest square against two house players    */
/* ------------------------------------------------------------------ */

const LG_N = 7;
const LG_POOL = ['I3', 'L3', 'I4', 'O4', 'T4', 'L4', 'I5', 'L5', 'V5', 'U5', 'T5'];
const LG_COLORS = ['#E2B04A', '#EA5A36', '#7FA8D9'];
const LG_NAMES = ['You', 'House 1', 'House 2'];

export function largestSquare(owners: number[], me: number, n = LG_N): number {
  for (let k = n; k >= 1; k--) {
    for (let r = 0; r + k <= n; r++) {
      for (let c = 0; c + k <= n; c++) {
        let ok = true;
        for (let rr = r; rr < r + k && ok; rr++) for (let cc = c; cc < c + k; cc++) if (owners[rr * n + cc] !== me) { ok = false; break; }
        if (ok) return k;
      }
    }
  }
  return 0;
}
function lgPieces(k: number): number {
  return k === 0 ? 0 : k - 5;
}
function lgValid(owners: number[], cells: number[], me: number): boolean {
  if (cells.some((c) => owners[c] !== -1)) return false;
  const mine = owners.some((o) => o === me);
  if (!mine) return true;
  let touchMine = false;
  for (const cell of cells) {
    const r = Math.floor(cell / LG_N);
    const c = cell % LG_N;
    const nbrs = [r > 0 ? cell - LG_N : -1, r < LG_N - 1 ? cell + LG_N : -1, c > 0 ? cell - 1 : -1, c < LG_N - 1 ? cell + 1 : -1];
    for (const nb of nbrs) {
      if (nb < 0) continue;
      if (owners[nb] === me) touchMine = true;
      else if (owners[nb] >= 0) return false;
    }
  }
  return touchMine;
}

export function LayingGrassGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [owners, setOwners] = useState<number[]>(() => new Array(49).fill(-1));
  const [turn, setTurn] = useState(0);
  const [offer, setOffer] = useState<string[]>([]);
  const [picked, setPicked] = useState(0);
  const [orient, setOrient] = useState(0);
  const [log, setLog] = useState<string[]>([]);

  const newOffer = () => shuffle(LG_POOL, rng()).slice(0, 3);
  const begin = () => {
    setOwners(new Array(49).fill(-1));
    setTurn(0);
    setOffer(newOffer());
    setPicked(0);
    setOrient(0);
    setLog(['You are gold. Place each new piece touching your own land, never touching a rival’s.']);
    setStage('play');
  };

  const finish = (ow: number[], logs: string[]) => {
    setOwners(ow);
    setLog(logs);
    setStage('done');
  };

  const botTurn = (ow: number[], who: number, logs: string[], t: number): { owners: number[]; logs: string[]; turn: number; over: boolean } => {
    const r = rng();
    const shape = pick(LG_POOL, r);
    const ors = orientationsOf(shape);
    const cands: { anchor: number; oi: number; cells: number[]; score: number }[] = [];
    for (let oi = 0; oi < ors.length; oi++) {
      for (let a = 0; a < 49; a++) {
        const cs = cellsAt(ors[oi], a);
        if (!cs || !lgValid(ow, cs, who)) continue;
        cands.push({ anchor: a, oi, cells: cs, score: r() });
      }
    }
    if (cands.length) {
      const ch = pick(cands, r);
      for (const c of ch.cells) ow[c] = who;
      logs.unshift(`${LG_NAMES[who]} lays a ${shape} (${ch.cells.length} cells).`);
    } else logs.unshift(`${LG_NAMES[who]} has nowhere to lay a tile and passes.`);
    const next = t + 1;
    const full = ow.every((c) => c >= 0);
    return { owners: ow, logs, turn: next, over: full || next >= 15 };
  };

  const afterYou = (ow: number[], logs: string[]) => {
    let cur = ow;
    let lg = logs;
    let t = turn + 1;
    let over = cur.every((c) => c >= 0) || t >= 15;
    for (let k = 1; k <= 2 && !over; k++) {
      const res = botTurn(cur, k, lg, t);
      cur = res.owners;
      lg = res.logs;
      t = res.turn;
      over = res.over;
    }
    if (t >= 15) over = true;
    if (over) {
      finish(cur, lg);
      return;
    }
    setOwners(cur);
    setLog(lg);
    setTurn(t);
    setOffer(newOffer());
    setPicked(0);
    setOrient(0);
  };

  const tapCell = (i: number) => {
    if (stage !== 'play' || turn % 3 !== 0) return;
    const shape = offer[picked];
    const o = orientationsOf(shape)[orient % orientationsOf(shape).length];
    const cs = cellsAt(o, i);
    if (!cs || !lgValid(owners, cs, 0)) return;
    const ow = owners.slice();
    for (const c of cs) ow[c] = 0;
    const logs = [`You lay a ${shape} (${cs.length} cells).`, ...log].slice(0, 6);
    afterYou(ow, logs);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Survey the land"
          steps={['A 7×7 field. You (gold) take turns with two house players for five tiles each.', 'Each turn you may lay one of three offered tiles. Rotate it and tap the square where its dotted cell lands.', 'Every piece after your first must touch your own land along an edge, and never touch a rival’s land.', 'When the field is done, your score is your largest complete square: 5×5 is par, 6×6 earns a piece, 7×7 two — and smaller squares lose pieces.']}>
          <p className="card-note">At this table the 30×30 board is a 7×7 field, and the key-square powers are left out.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const ks = [0, 1, 2].map((p) => largestSquare(owners, p));
    const ps = ks.map(lgPieces);
    const win = ps[0] >= ps[1] && ps[0] >= ps[2] && !(ps[0] === ps[1] && ks[0] < ks[1]) && !(ps[0] === ps[2] && ks[0] < ks[2]);
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="The field is set" tone={win ? 'cure' : 'v'} title={win ? 'Yours is the biggest square.' : pcsTitle(ps)}
          reason={`Your biggest square is ${ks[0]}×${ks[0]} (${ps[0] >= 0 ? '+' : ''}${ps[0]} pieces).`}
          stats={[0, 1, 2].map((p) => ({ label: LG_NAMES[p], value: `${ks[p]}×${ks[p]} · ${ps[p] >= 0 ? '+' : ''}${ps[p]}` }))}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  const myTurn = turn % 3 === 0;
  const shape = offer[picked] || 'I3';
  const ors = orientationsOf(shape);
  const o = ors[orient % ors.length];
  const anchors = new Set<number>();
  if (myTurn) for (let a = 0; a < 49; a++) { const cs = cellsAt(o, a); if (cs && lgValid(owners, cs, 0)) anchors.add(a); }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Placement {Math.min(turn + 1, 15)} of 15</span>
          <span className="solo-strip-sub">You {largestSquare(owners, 0)}×{largestSquare(owners, 0)} · House 1 {largestSquare(owners, 1)}×{largestSquare(owners, 1)} · House 2 {largestSquare(owners, 2)}×{largestSquare(owners, 2)}</span>
        </div>
      </div>
      <section className="paper lg-card">
        <div className="lg-grid">
          {owners.map((ow, i) => (
            <button key={i} type="button" className={cn('lg-cell', ow >= 0 && 'owned', anchors.has(i) && 'anchor')} style={ow >= 0 ? { background: LG_COLORS[ow] } : undefined} onClick={() => tapCell(i)} disabled={!myTurn || !anchors.has(i)} aria-label={ow >= 0 ? `${LG_NAMES[ow]} land` : 'Empty land'}>
              {anchors.has(i) && <span className="anchor-ring" aria-hidden="true" />}
            </button>
          ))}
        </div>
        {myTurn ? (
          <div className="lg-tray">
            {offer.map((s, k) => (
              <button key={k} type="button" className={cn('lg-offer', picked === k && 'on')} onClick={() => { setPicked(k); setOrient(0); }}>
                {s} · {orientationsOf(s)[0].cells.length}
              </button>
            ))}
            <button type="button" className="btn btn-brass btn-sm" onClick={() => setOrient(rotatedIndex(shape, orient % ors.length))}>Rotate</button>
          </div>
        ) : (
          <p className="eq-feedback muted">The house is laying its tile…</p>
        )}
        {myTurn && <p className="eq-feedback muted">Rings mark spots where the picked tile fits in its current rotation.</p>}
      </section>
      <section className="paper rr-log" aria-live="polite">
        {log.slice(0, 4).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}
      </section>
    </MFrame>
  );
}
function pcsTitle(ps: number[]): string {
  const best = Math.max(ps[1], ps[2]);
  return ps[0] === best ? 'Level with the house.' : 'The house built bigger.';
}

/* ------------------------------------------------------------------ */
/* Equation High-Low — closest to 20 or to 1                          */
/* ------------------------------------------------------------------ */

const OP_SYMS = ['+', '−', '×', '÷'] as const;
type HOp = 0 | 1 | 2 | 3;
export function evalHL(a: number, sa: boolean, op: HOp, b: number, sb: boolean): number | null {
  const va = sa ? Math.sqrt(a) : a;
  const vb = sb ? Math.sqrt(b) : b;
  if (op === 0) return va + vb;
  if (op === 1) return va - vb;
  if (op === 2) return va * vb;
  if (vb === 0) return null;
  return va / vb;
}
const HL_ROUNDS = 8;

export function EquationHighLowGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [round, setRound] = useState(0);
  const [target, setTarget] = useState<20 | 1>(20);
  const [hand, setHand] = useState<number[]>([]);
  const [pickA, setPickA] = useState<number | null>(null);
  const [pickB, setPickB] = useState<number | null>(null);
  const [op, setOp] = useState<HOp>(0);
  const [sa, setSa] = useState(false);
  const [sb, setSb] = useState(false);
  const [chips, setChips] = useState(0);
  const [last, setLast] = useState<{ lines: string[]; win: boolean } | null>(null);
  const [msg, setMsg] = useState('');

  const openRound = (idx: number) => {
    const r = rng();
    setRound(idx);
    setTarget(r() < 0.5 ? 20 : 1);
    setHand(Array.from({ length: 5 }, () => Math.floor(r() * 10)));
    setPickA(null);
    setPickB(null);
    setOp(0);
    setSa(false);
    setSb(false);
    setLast(null);
    setMsg('');
  };
  const begin = () => {
    setChips(0);
    openRound(0);
    setStage('play');
  };

  const tapCard = (i: number) => {
    if (pickA === null) setPickA(i);
    else if (pickA === i) { setPickA(pickB); setPickB(null); }
    else if (pickB === i) setPickB(null);
    else setPickB(i);
    setMsg('');
  };

  const submitted = () => {
    if (pickA === null || pickB === null) return;
    const val = evalHL(hand[pickA], sa, op, hand[pickB], sb);
    if (val === null) {
      setMsg('You cannot divide by zero.');
      return;
    }
    const r = rng();
    const botVal = (): number => {
      for (let k = 0; k < 40; k++) {
        const i = Math.floor(r() * 5);
        let j = Math.floor(r() * 5);
        if (j === i) j = (j + 1) % 5;
        const v = evalHL(hand[i], r() < 0.3, Math.floor(r() * 4) as HOp, hand[j], r() < 0.3);
        if (v !== null) return v;
      }
      return 0;
    };
    const vals = [val, botVal(), botVal()];
    const score = (v: number) => Math.abs(v - target);
    const best = Math.min(...vals.map(score));
    let winners = vals.map((v, i) => ({ v, i })).filter((x) => score(x.v) === best);
    if (winners.length > 1) {
      const dir = target === 20 ? -1 : 1; // 20 favours the higher number, 1 the lower
      const sorted = winners.slice().sort((a, b) => (a.v - b.v) * dir);
      winners = [sorted[0]];
    }
    const win = winners[0].i === 0;
    const lines = vals.map((v, i) => `${i === 0 ? 'You' : `House ${i}`}: ${Math.round(v * 100) / 100}`);
    if (win) setChips((c) => c + 2);
    setLast({ lines, win });
  };

  const next = () => {
    if (round + 1 >= HL_ROUNDS) setStage('done');
    else openRound(round + 1);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Deal the first hand"
          steps={['Eight rounds. Each round a target is set: 20 or 1, and you and two house players each get five number cards.', 'Pick two of your cards, choose +, −, × or ÷, and you may take the square root of either card.', 'Closest result to the target wins the round and 2 chips. A tie at 20 favours the higher number, a tie at 1 the lower.']}>
          <p className="card-note">At this table the poker betting is dropped: every round is simply closest to the target.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Eight hands" tone={chips >= 8 ? 'cure' : chips >= 4 ? 'b' : 'v'} title={`${chips} chip${chips === 1 ? '' : 's'} won.`} reason={chips >= 8 ? 'The house could not keep up.' : 'Eight rounds of equations; the house got the rest.'}
          stats={[{ label: 'Your chips', value: String(chips) }, { label: 'Rounds', value: '8' }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  const val = pickA !== null && pickB !== null ? evalHL(hand[pickA], sa, op, hand[pickB], sb) : null;
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round + 1} of {HL_ROUNDS}</span>
          <span className="solo-strip-sub">Chips won: {chips} · closest to the target takes 2</span>
        </div>
        <span className="chip chip-felt">Target {target}</span>
      </div>
      <section className="paper">
        <h3 className="card-title">Your hand</h3>
        <div className="hl-hand">
          {hand.map((c, i) => (
            <button key={i} type="button" className={cn('hl-card', (pickA === i || pickB === i) && 'on')} onClick={() => tapCard(i)} disabled={!!last} aria-label={`Card ${c}`}>
              <b className="display num">{c}</b>
              {pickA === i && <em>A</em>}
              {pickB === i && <em>B</em>}
            </button>
          ))}
        </div>
        <div className="hl-ops">
          <Picks options={OP_SYMS.map((s, i) => ({ v: i, l: s }))} value={op} onPick={(v) => { setOp(v as HOp); setMsg(''); }} disabled={!!last} />
          <Picks options={[{ v: 'a', l: '√ first card' }, { v: 'b', l: '√ second card' }]} value={[...(sa ? ['a'] : []), ...(sb ? ['b'] : [])]} onPick={(v) => { if (v === 'a') setSa(!sa); else setSb(!sb); }} disabled={!!last} />
        </div>
        <p className="eq-feedback muted">
          {pickA === null ? 'Tap two cards: first one is A, second is B.' : pickB === null ? 'Now tap a second card for B.' : `${sa ? '√' : ''}${hand[pickA]} ${OP_SYMS[op]} ${sb ? '√' : ''}${hand[pickB]} = ${val === null ? '—' : Math.round(val * 100) / 100}`}
        </p>
        {msg && <p className="eq-feedback bad">{msg}</p>}
        {!last && <button className="btn btn-ink btn-block" style={{ marginTop: 8 }} onClick={submitted} disabled={pickA === null || pickB === null || val === null}>Lock in my equation</button>}
        {last && (
          <div className="hl-result">
            <ScoreLines rows={last.lines.map((l, i) => ({ name: l.split(':')[0], value: l.split(':')[1].trim(), me: i === 0 }))} />
            <p className={cn('eq-feedback', last.win ? 'ok' : 'bad')}>{last.win ? 'Closest — 2 chips to you.' : 'The house was closer this time.'}</p>
            <button className="btn btn-ink btn-block" onClick={next}>{round + 1 >= HL_ROUNDS ? 'See the tally' : 'Next round'}</button>
          </div>
        )}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Four colours, three in a line — stack and move to the top           */
/* ------------------------------------------------------------------ */

const FT_COLORS = ['#EA5A36', '#E2B04A', '#3F9488', '#7FA8D9'];
const FT_NAMES = ['You (coral)', 'Amber (house)', 'Sea (house)', 'Sky (house)'];
const FT_LINES: number[][] = (() => {
  const out: number[][] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) out.push([r * 4 + c, r * 4 + c + 1, r * 4 + c + 2]);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 2; r++) out.push([r * 4 + c, (r + 1) * 4 + c, (r + 2) * 4 + c]);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) out.push([r * 4 + c, (r + 1) * 4 + c + 1, (r + 2) * 4 + c + 2]);
  for (let r = 0; r < 2; r++) for (let c = 2; c < 4; c++) out.push([r * 4 + c, (r + 1) * 4 + c - 1, (r + 2) * 4 + c - 2]);
  return out;
})();

export function fourWinner(stacks: number[][]): number | null {
  for (const l of FT_LINES) {
    const a = stacks[l[0]];
    if (!a.length) continue;
    const top = a[a.length - 1];
    if (stacks[l[1]].length && stacks[l[2]].length && stacks[l[1]][stacks[l[1]].length - 1] === top && stacks[l[2]][stacks[l[2]].length - 1] === top) return top;
  }
  return null;
}

export function FourThreeGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [stacks, setStacks] = useState<number[][]>(() => Array.from({ length: 16 }, () => []));
  const [turn, setTurn] = useState(0);
  const [winner, setWinner] = useState<number | 'draw' | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const begin = () => {
    setStacks(Array.from({ length: 16 }, () => []));
    setTurn(0);
    setWinner(null);
    setLog(['You are coral. Three on top in a line — rows, columns or diagonals — wins at once.']);
    setStage('play');
  };

  const botPick = (st: number[][], who: number, r: () => number): number => {
    let best = -1;
    let bestV = -Infinity;
    for (let i = 0; i < 16; i++) {
      if (st[i].length >= 3) continue;
      const copy = st.map((s) => s.slice());
      copy[i].push(who);
      let v = r() * 2 + (i === 5 || i === 6 || i === 9 || i === 10 ? 0.6 : 0);
      if (fourWinner(copy) === who) v += 100;
      // avoid handing the next colour a win
      const nxt = (who + 1) % 4;
      copy[i].pop();
      copy[i].push(nxt);
      if (fourWinner(copy) === nxt) v -= 20;
      if (v > bestV) {
        bestV = v;
        best = i;
      }
    }
    return best;
  };

  const tap = (i: number) => {
    if (stage !== 'play' || turn !== 0 || winner !== null) return;
    if (stacks[i].length >= 3) return;
    const r = rng();
    const st = stacks.map((s) => s.slice());
    const logs: string[] = [];
    st[i].push(0);
    logs.unshift('You stack a coral stone.');
    let w = fourWinner(st);
    if (w !== null) { setStacks(st); setWinner(w); setLog([...logs, ...log].slice(0, 6)); setStage('done'); return; }
    for (let k = 1; k <= 3; k++) {
      const cell = botPick(st, k, r);
      if (cell < 0) break;
      st[cell].push(k);
      logs.unshift(`${FT_NAMES[k]} stacks a stone.`);
      w = fourWinner(st);
      if (w !== null) break;
    }
    setStacks(st);
    setLog([...logs, ...log].slice(0, 6));
    if (w !== null) { setWinner(w); setStage('done'); return; }
    if (st.every((s) => s.length >= 3)) { setWinner('draw'); setStage('done'); return; }
    setTurn(0);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Take the coral stones"
          steps={['A 4×4 board and four colours: coral (you) and three house colours, taking turns in colour order.', 'On your turn place one stone of your colour on any square whose stack is not yet three high. Stones may sit on any colour.', 'Only the top stone of each square counts. Three of one colour on top in a row, column or diagonal wins for that colour, whoever made the move.', 'The show’s hidden guest and secret colours are left out here: every colour is public.']}>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const w = winner;
    const youWin = w === 0;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={w === 'draw' ? 'Full board' : youWin ? 'Three in a row' : 'Beaten to it'} tone={youWin ? 'cure' : 'v'} title={w === 'draw' ? 'A draw.' : youWin ? 'Coral on top!' : w === null ? '' : `${FT_NAMES[w]} makes three.`}
          reason={w === 'draw' ? 'Every stack reached three with no line.' : youWin ? 'Three coral stones on top in a line.' : 'The house completed a line on top of the stacks.'}
          stats={[{ label: 'Your stones on top', value: String(stacks.filter((s) => s.length && s[s.length - 1] === 0).length) }]}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <section className="paper lg-card">
        <div className="ft-grid">
          {stacks.map((s, i) => (
            <button key={i} type="button" className="ft-cell" onClick={() => tap(i)} disabled={s.length >= 3} aria-label={`Square ${i + 1}, stack of ${s.length}`}>
              {s.map((c, k) => (
                <i key={k} className={cn('ft-stone', k === s.length - 1 && 'top')} style={{ background: FT_COLORS[c] }} />
              ))}
              {s.length === 0 && <span className="ft-empty">·</span>}
            </button>
          ))}
        </div>
        <div className="rr-legend">
          {FT_NAMES.map((n, k) => <span key={n} className={cn('rr-tag', k === 0 && 'me')}><i style={{ background: FT_COLORS[k] }} /> {n}</span>)}
        </div>
      </section>
      <section className="paper rr-log" aria-live="polite">
        {log.slice(0, 4).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}
      </section>
    </MFrame>
  );
}

export { Picks, sum };
