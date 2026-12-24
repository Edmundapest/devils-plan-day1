import { useMemo, useState } from 'react';
import { MFrame, MIntro, MResult, Picks, ScoreLines, rng, pick, shuffle, type MProps } from './kit';
import { useNow } from '../../components/ui';
import { cn, fmtTotal } from '../../lib/util';
import { useBest } from '../kit';
import type { Rnd } from '../../lib/rng';

/* ------------------------------------------------------------------ */
/* Hit, Stay — closest hand to the target without busting              */
/* ------------------------------------------------------------------ */

const HS_WHO = ['You', 'House 1', 'House 2', 'House 3'];
const HS_ROUNDS = 6;
function hsDeck(r: Rnd): number[] {
  const d: number[] = [];
  const counts = [0, 7, 7, 6, 5, 4, 3, 3];
  for (let n = 1; n <= 7; n++) for (let k = 0; k < counts[n]; k++) d.push(n);
  for (let k = 0; k < 8; k++) d.push(-1);
  return shuffle(d, r);
}
interface HSPlayer { hand: number[]; out: boolean; bust: boolean; reveal: number | null }
function hsStartRound(r: Rnd): { target: number; deck: number[]; players: HSPlayer[] } {
  const target = 5 + Math.floor(r() * 8);
  const deck = hsDeck(r);
  const players: HSPlayer[] = [0, 1, 2, 3].map(() => ({ hand: [deck.pop()!, deck.pop()!, deck.pop()!], out: false, bust: false, reveal: null }));
  return { target, deck, players };
}

function HitStayGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [target, setTarget] = useState(0);
  const [deck, setDeck] = useState<number[]>([]);
  const [players, setPlayers] = useState<HSPlayer[]>([]);
  const [phase, setPhase] = useState<'reveal' | 'act' | 'result'>('reveal');
  const [round, setRound] = useState(1);
  const [wins, setWins] = useState([0, 0, 0, 0]);
  const [msg, setMsg] = useState('');

  const newRound = (rd: number) => {
    const data = hsStartRound(rng());
    setTarget(data.target);
    setDeck(data.deck);
    setPlayers(data.players);
    setRound(rd);
    setPhase('reveal');
    setMsg('');
  };
  const begin = () => { setWins([0, 0, 0, 0]); newRound(1); setStage('play'); };
  const sum = (h: number[]) => h.reduce((a, b) => a + b, 0);
  const chooseReveal = (cardIdx: number) => {
    const r = rng();
    const ps = players.map((p) => ({ ...p, hand: p.hand.slice() }));
    ps[0].reveal = ps[0].hand[cardIdx];
    for (let p = 1; p < 4; p++) ps[p].reveal = pick(ps[p].hand, r);
    // house players decide hits
    let dk = deck.slice();
    for (let p = 1; p < 4; p++) {
      let guard = 0;
      while (!ps[p].bust && sum(ps[p].hand) < target - 2 && ps[p].hand.length < 5 && guard++ < 5) {
        const c = dk.pop()!;
        ps[p].hand.push(c);
        if (sum(ps[p].hand) > target) ps[p].bust = true;
      }
    }
    setDeck(dk);
    setPlayers(ps);
    setPhase('act');
    setMsg('');
  };
  const act = (hit: boolean) => {
    if (phase !== 'act') return;
    const r = rng();
    const ps = players.map((p) => ({ ...p, hand: p.hand.slice() }));
    const dk = deck.slice();
    if (hit) {
      const c = dk.pop()!;
      ps[0].hand.push(c);
      if (sum(ps[0].hand) > target) { ps[0].bust = true; setMsg(`You drew ${c} and busted (${sum(ps[0].hand)}).`); finishRound(ps, dk); return; }
      setMsg(`You drew ${c}.`);
      setDeck(dk);
      setPlayers(ps);
      return;
    }
    finishRound(ps, dk, r);
  };
  const finishRound = (ps: HSPlayer[], dk: number[], r: Rnd = rng()) => {
    const scores = ps.map((p) => (p.bust ? 999 : Math.abs(target - sum(p.hand))));
    const best = Math.min(...scores);
    const nw = wins.slice();
    scores.forEach((s, i) => { if (s === best) nw[i] += 1; });
    void r;
    void dk;
    setWins(nw);
    setPlayers(ps);
    setPhase('result');
  };
  const next = () => {
    if (round >= HS_ROUNDS) { setStage('done'); return; }
    newRound(round + 1);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Deal the first hand"
          steps={['Six rounds against three house players. Each round a target from 5 to 12 is rolled, and everyone gets three cards from a deck of 1–7 (more low cards) and −1.', 'Choose one of your three cards to show. The house shows one of its own too.', 'Then hit (draw another card) or stay. Go over the target and you bust. The house hits while it is more than two short.', 'Closest hand to the target without busting wins the round. Most round wins after six rounds takes the match.']}>
          <p className="card-note">At this table Hit, Stay is played for round wins instead of chips, with one device against three house players.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const best = Math.max(...wins);
    const win = wins[0] === best;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Six rounds" tone={win ? 'cure' : 'v'} title={win ? 'Closest when it counted.' : 'The house stayed closer.'} reason={`You won ${wins[0]} of 6 rounds.`}
          stats={HS_WHO.map((n, i) => ({ label: n, value: String(wins[i]) }))} onAgain={() => setStage('intro')} onBack={onBack}>
          <ScoreLines rows={HS_WHO.map((n, i) => ({ name: n, value: `${wins[i]} round win${wins[i] === 1 ? '' : 's'}`, me: i === 0 }))} />
        </MResult>
      </MFrame>
    );
  }
  const me = players[0];
  if (!me) return null;
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round} of {HS_ROUNDS} · target {target}</span>
          <span className="solo-strip-sub">{phase === 'reveal' ? 'Choose which of your three cards to show.' : phase === 'act' ? 'Hit or stay.' : 'Hands are shown.'}</span>
        </div>
        <span className="chip chip-felt">Wins: {wins.join(' / ')}</span>
      </div>
      <section className="paper">
        <h3 className="card-title">Your hand {phase !== 'reveal' ? `— ${sum(me.hand)}${me.bust ? ' (bust)' : ''}` : ''}</h3>
        <div className="ro-hand">
          {me.hand.map((c, i) => (
            <button key={i} type="button" className={cn('ro-card', phase !== 'reveal' && 'static', me.reveal === c && phase === 'reveal' && 'on')} disabled={phase !== 'reveal'} onClick={() => chooseReveal(i)}>{c}</button>
          ))}
        </div>
        {phase === 'reveal' && <p className="eq-feedback muted">Tap one card to show it. Your total will be the sum of all your cards.</p>}
        {phase === 'act' && (
          <>
            {msg && <p className={cn('eq-feedback', me.bust ? 'bad' : 'ok')} aria-live="polite">{msg}</p>}
            <p className="eq-feedback muted">Your total is {sum(me.hand)} against a target of {target}. {sum(me.hand) < target ? `${target - sum(me.hand)} short.` : sum(me.hand) === target ? 'On the nose!' : 'Over the target!'}</p>
            <div className="btn-row">
              <button className="btn btn-ink" onClick={() => act(true)}>Hit — draw another card</button>
              <button className="btn btn-line" onClick={() => act(false)}>Stay</button>
            </div>
          </>
        )}
        {phase === 'result' && (
          <>
            <ScoreLines rows={HS_WHO.map((n, i) => ({ name: `${n}${players[i].bust ? ' (bust)' : ''}`, value: `${sum(players[i].hand)}: ${players[i].hand.join(' + ')}`, me: i === 0 }))} />
            <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} onClick={next}>{round >= HS_ROUNDS ? 'See the final table' : 'Next round'}</button>
          </>
        )}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Gradation — seven cups, rising to white and falling back            */
/* ------------------------------------------------------------------ */

export function gradationValid(cups: number[]): boolean {
  if (cups.length !== 7 || cups.some((c) => c < 0 || c > 9)) return false;
  if (cups.reduce((a, b) => a + b, 0) > 30) return false;
  const cnt = new Map<number, number>();
  for (const c of cups) { cnt.set(c, (cnt.get(c) || 0) + 1); if (cnt.get(c)! > 2) return false; }
  for (let i = 1; i <= 3; i++) if (cups[i] < cups[i - 1]) return false;
  for (let i = 4; i < 7; i++) if (cups[i] > cups[i - 1]) return false;
  return true;
}
export function randomGradationCups(r: Rnd): number[] {
  for (let k = 0; k < 500; k++) {
    const maxC = 2 + Math.floor(r() * 7);
    const left = [0, 0, 0].map(() => Math.floor(r() * (maxC + 1))).sort((a, b) => a - b);
    const right = [0, 0, 0].map(() => Math.floor(r() * (maxC + 1))).sort((a, b) => b - a);
    const cups = [...left, maxC, ...right];
    if (gradationValid(cups)) return cups;
  }
  return [1, 2, 3, 6, 5, 4, 2];
}

function GradationGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'build' | 'battle' | 'done'>('intro');
  const [cups, setCups] = useState<(number | null)[]>(new Array(7).fill(null));
  const [pool, setPool] = useState<number[]>([]);
  const [botCups, setBotCups] = useState<number[]>([]);
  const [revealed, setRevealed] = useState<boolean[]>([false, false, false, false, false, false, false]);
  const [botRevealed, setBotRevealed] = useState<boolean[]>([false, false, false, false, false, false, false]);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [leader, setLeader] = useState<0 | 1>(0);
  const [turn, setTurn] = useState<'lead' | 'respond'>('lead');
  const [log, setLog] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const [sel, setSel] = useState<number | null>(null);
  const [selNum, setSelNum] = useState<number | null>(null);

  const begin = () => {
    const r = rng();
    setCups(new Array(7).fill(null));
    setPool([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9]);
    setBotCups(randomGradationCups(r));
    setScores([0, 0]);
    setLeader(r() < 0.5 ? 0 : 1);
    setTurn('lead');
    setRevealed(new Array(7).fill(false));
    setBotRevealed(new Array(7).fill(false));
    setLog(['Each player has seven cups running black → white → black. Numbers must rise to the white cup and fall back, using each number at most twice, with a total of 30 or less.']);
    setMsg('');
    setSel(null);
    setSelNum(null);
    setStage('build');
  };
  const filled = cups.every((c) => c !== null);
  const validNow = filled && gradationValid(cups as number[]);

  const startBattle = () => {
    if (!validNow) return;
    const r = rng();
    const ld = r() < 0.5 ? 0 : 1;
    setLeader(ld);
    setTurn(ld === 0 ? 'lead' : 'lead');
    setMsg(ld === 0 ? 'You lead: reveal one of your cups.' : 'The house leads. Wait for its cup, then answer with one of yours.');
    setLog(['Both rows stand. The leader opens a cup, the other answers; the higher number takes the point and leads next.']);
    setStage('battle');
    if (ld === 1) houseLead();
  };
  const myReveal = (i: number, isLead: boolean) => {
    if (revealed[i]) return;
    const rv = revealed.slice();
    rv[i] = true;
    setRevealed(rv);
    const bi = (() => { const opts = botRevealed.map((b, k) => (b ? -1 : k)).filter((k) => k >= 0); return pick(opts, rng()); })();
    const brv = botRevealed.slice();
    brv[bi] = true;
    setBotRevealed(brv);
    const mine = cups[i]!;
    const theirs = botCups[bi];
    const iWin = mine > theirs;
    const ns: [number, number] = [scores[0] + (iWin ? 1 : 0), scores[1] + (iWin ? 0 : 1)];
    setScores(ns);
    setLog([`${isLead ? 'You opened' : 'You answered with'} ${mine}; the house showed ${theirs}. ${iWin ? 'Your point — lead again.' : 'House point.'}`, ...log].slice(0, 6));
    if (ns[0] >= 4 || ns[1] >= 4) { setStage('done'); return; }
    if (iWin) { setLeader(0); setMsg('You lead: reveal one of your remaining cups.'); }
    else { setLeader(1); setMsg('The house leads — wait for its cup.'); houseLead(); }
  };
  const houseLead = () => {
    const r = rng();
    const bi = (() => { const opts = botRevealed.map((b, k) => (b ? -1 : k)).filter((k) => k >= 0); return pick(opts, r); })();
    const brv = botRevealed.slice();
    brv[bi] = true;
    setBotRevealed(brv);
    setMsg(`The house opens cup ${bi + 1}: ${botCups[bi]}. Answer with one of your cups.`);
    setLog([`The house opens cup ${bi + 1}: ${botCups[bi]}.`, ...log].slice(0, 6));
  };
  const answer = (i: number) => {
    if (revealed[i]) return;
    const rv = revealed.slice();
    rv[i] = true;
    setRevealed(rv);
    // find the cup the house just opened: the latest bot reveal
    const bIdx = botRevealed.reduce((last, b, k) => (b ? k : last), -1);
    const mine = cups[i]!;
    const theirs = botCups[bIdx] ?? 0;
    const iWin = mine > theirs;
    const ns: [number, number] = [scores[0] + (iWin ? 1 : 0), scores[1] + (iWin ? 0 : 1)];
    setScores(ns);
    setLog([`You answered ${mine} to ${theirs}. ${iWin ? 'Your point — you lead.' : 'House point.'}`, ...log].slice(0, 6));
    if (ns[0] >= 4 || ns[1] >= 4) { setStage('done'); return; }
    if (iWin) { setMsg('You lead: reveal one of your remaining cups.'); }
    else { setMsg('The house leads — wait for its cup.'); houseLead(); }
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Fill your cups"
          steps={['Seven cups run black → white → black. Fill each with a number cube 0–9 (two of each exist), so numbers never fall toward the white cup and never rise away from it, with a total of 30 or less.', 'One of you leads: reveal any of your unrevealed cups. The other answers with one of theirs. The higher number takes the point and leads next.', 'First to 4 points wins.']}>
          <p className="card-note">At this table Gradation is a two-player duel against the house on one device; your row is built by hand, the house’s is dealt valid at random.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const win = scores[0] > scores[1];
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={win ? 'Four points' : 'House reaches four'} tone={win ? 'cure' : 'v'} title={win ? 'Your cups graded higher.' : 'The house answered better.'} reason={`Final points: you ${scores[0]}, house ${scores[1]}. House row: ${botCups.join(' ')}.`}
          stats={[{ label: 'Your points', value: String(scores[0]) }, { label: 'House', value: String(scores[1]) }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  if (stage === 'build') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <div className="solo-strip">
          <div className="solo-strip-left">
            <span className="solo-strip-label">Fill seven cups (black → white → black)</span>
            <span className="solo-strip-sub">Rise to the white cup, then fall. Two of each number at most, total {cups.reduce<number>((a, c) => a + (c ?? 0), 0)} of 30.</span>
          </div>
        </div>
        <section className="paper gr-cups">
          {cups.map((c, i) => (
            <button key={i} type="button" className={cn('gr-cup', sel === i && 'sel', i === 3 && 'white')} onClick={() => (c === null ? setSel(i) : (setPool([...pool, c].sort((a, b) => a - b)), setCups(cups.map((x, k) => (k === i ? null : x))), setSel(i)))} aria-label={`Cup ${i + 1}${c === null ? ', empty' : ': ' + c}`}>
              <span className="gr-num display num">{c === null ? '·' : c}</span>
              <i style={{ background: `hsl(0 0% ${[15, 30, 46, 92, 46, 30, 15][i]}%)` }} />
            </button>
          ))}
        </section>
        <section className="paper">
          <h3 className="card-title">Number cubes left</h3>
          <div className="gr-pool">
            {Array.from({ length: 10 }, (_, n) => {
              const left = pool.filter((x) => x === n).length;
              return (
                <button
                  key={n}
                  type="button"
                  className={cn('gr-cube', left === 0 && 'gone', selNum === n && 'on')}
                  disabled={left === 0}
                  onClick={() => {
                    if (sel !== null) {
                      const np = pool.slice();
                      np.splice(np.indexOf(n), 1);
                      setPool(np);
                      setCups(cups.map((x, k) => (k === sel ? n : x)));
                      setSel(null);
                      setSelNum(null);
                    } else setSelNum(selNum === n ? null : n);
                  }}
                >
                  {n}
                  <em>{left}</em>
                </button>
              );
            })}
          </div>
          <p className="eq-feedback muted">{sel === null ? 'Tap an empty cup to choose it, then tap its number cube. Tap a filled cup to empty it.' : `Cup ${sel + 1} is chosen — tap a number cube to drop it in.`}</p>
          <div className="btn-row">
            <button className="btn btn-line btn-sm" onClick={begin}>Clear</button>
          </div>
          <button className="btn btn-v btn-block" style={{ marginTop: 10 }} disabled={!validNow} onClick={startBattle}>{validNow ? 'Lock in the row and start the duel' : 'Fill all seven cups validly first'}</button>
        </section>
        {!validNow && filled && <p className="eq-feedback bad">Those cups break a rule: check the rise-then-fall order, at most two of each number, and the total of 30.</p>}
      </MFrame>
    );
  }
  const canLead = leader === 0 && turn === 'lead';
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">First to 4 points · you {scores[0]} — house {scores[1]}</span>
          <span className="solo-strip-sub">{msg}</span>
        </div>
      </div>
      <section className="paper gr-cups">
        {cups.map((c, i) => (
          <button key={i} type="button" className={cn('gr-cup', revealed[i] ? 'revealed' : 'hiddenc', i === 3 && 'white')} disabled={revealed[i] || !(canLead || leader === 1)} onClick={() => (canLead ? myReveal(i, true) : answer(i))} aria-label={`Your cup ${i + 1}${revealed[i] ? ': ' + c : ', face down'}`}>
            <span className="gr-num display num">{revealed[i] ? c : '?'}</span>
            <i style={{ background: `hsl(0 0% ${[15, 30, 46, 92, 46, 30, 15][i]}%)` }} />
          </button>
        ))}
      </section>
      <section className="paper gr-cups">
        {botCups.map((c, i) => (
          <span key={i} className={cn('gr-cup static', botRevealed[i] ? 'revealed' : 'hiddenc', i === 3 && 'white')}>
            <span className="gr-num display num">{botRevealed[i] ? c : '?'}</span>
            <i style={{ background: `hsl(0 0% ${[15, 30, 46, 92, 46, 30, 15][i]}%)` }} />
          </span>
        ))}
      </section>
      <p className="eq-feedback muted">{leader === 1 ? 'The house leads. Tap one of your face-down cups to answer.' : 'You lead. Tap any of your face-down cups to open it.'}</p>
      <section className="paper rr-log" aria-live="polite">{log.slice(0, 4).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}</section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Point Gomoku — bid points for a line of three spots                  */
/* ------------------------------------------------------------------ */

const PG_N = 7;
const PG_ROUNDS = 12;
function pgLines(): [number, number, number][] {
  const out: [number, number, number][] = [];
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < PG_N; r++) for (let c = 0; c < PG_N; c++) for (const [dr, dc] of dirs) {
    const r2 = r + 2 * dr;
    const c2 = c + 2 * dc;
    if (r2 < 0 || r2 >= PG_N || c2 < 0 || c2 >= PG_N) continue;
    out.push([r * PG_N + c, (r + dr) * PG_N + (c + dc), r2 * PG_N + c2]);
  }
  return out;
}
const PG_ALL_LINES = pgLines();
export function pgRunFive(board: number[], p: number): boolean {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < PG_N; r++) for (let c = 0; c < PG_N; c++) for (const [dr, dc] of dirs) {
    let n = 0;
    let rr = r;
    let cc = c;
    while (rr >= 0 && rr < PG_N && cc >= 0 && cc < PG_N && board[rr * PG_N + cc] === p) { n++; rr += dr; cc += dc; }
    if (n === 5) {
      // exactly five: check the cells just before and after
      const br = r - dr;
      const bc = c - dc;
      const before = br >= 0 && br < PG_N && bc >= 0 && bc < PG_N && board[br * PG_N + bc] === p;
      const after = rr >= 0 && rr < PG_N && cc >= 0 && cc < PG_N && board[rr * PG_N + cc] === p;
      if (!before && !after) return true;
    }
  }
  return false;
}

function PointGomokuGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [board, setBoard] = useState<number[]>(() => new Array(49).fill(0));
  const [round, setRound] = useState(1);
  const [pts, setPts] = useState<[number, number]>([10, 10]);
  const [line, setLine] = useState<[number, number, number] | null>(null);
  const [bids, setBids] = useState<[number, number, number]>([0, 0, 0]);
  const [winner, setWinner] = useState<0 | 1 | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [step, setStep] = useState<'bid' | 'reveal'>('bid');
  const [res, setRes] = useState<string[]>([]);

  const newLine = (r: () => number): [number, number, number] | null => {
    const free = PG_ALL_LINES.filter((l) => l.every((i) => board[i] === 0));
    return free.length ? pick(free, r) : null;
  };
  const begin = () => {
    const r = rng();
    setBoard(new Array(49).fill(0));
    setRound(1);
    setPts([10, 10]);
    setWinner(null);
    setBids([0, 0, 0]);
    setStep('bid');
    setRes([]);
    const l = pick(PG_ALL_LINES, r);
    setLine(l);
    setLog(['Twelve rounds. Each round a line of three empty spots is drawn. Both players get 10 points and bid secretly on each spot; highest bid takes it (ties go to the house). Unspent points carry over at half value.']);
    setStage('play');
  };
  const cellName = (i: number) => `${'ABCDEFG'[i % 7]}${Math.floor(i / 7) + 1}`;
  const submitBids = () => {
    if (!line) return;
    const r = rng();
    const total = bids[0] + bids[1] + bids[2];
    if (total > pts[0]) return;
    // house splits its points across the three spots with a simple random strategy
    const hp = pts[1];
    const w = [r(), r(), r()];
    const sw = w[0] + w[1] + w[2];
    const hb = w.map((x) => Math.floor((x / sw) * hp));
    let rest = hp - hb[0] - hb[1] - hb[2];
    let k = 0;
    while (rest > 0) { hb[k % 3] += 1; rest--; k++; }
    const nb = board.slice();
    const out: string[] = [];
    for (let s = 0; s < 3; s++) {
      const mine = bids[s];
      const theirs = hb[s];
      const iWin = mine > theirs;
      if (iWin) nb[line[s]] = 1;
      else if (theirs > 0 || mine === 0) nb[line[s]] = 2;
      else nb[line[s]] = 2;
      out.push(`${cellName(line[s])}: you ${mine} vs house ${theirs} → ${iWin ? 'yours' : 'house'}`);
    }
    const spentMine = total;
    const spentHouse = hb[0] + hb[1] + hb[2];
    const np: [number, number] = [Math.floor((pts[0] - spentMine) / 2) + 10, Math.floor((pts[1] - spentHouse) / 2) + 10];
    setBoard(nb);
    setPts(np);
    setRes(out);
    setStep('reveal');
    const w1 = pgRunFive(nb, 1);
    const w2 = pgRunFive(nb, 2);
    if (w1 || w2) {
      setWinner(w1 ? 0 : 1);
      setLog([w1 ? 'You made exactly five in a row!' : 'The house made exactly five in a row.', ...out, ...log].slice(0, 8));
      setStage('done');
    } else if (round >= PG_ROUNDS) {
      setWinner(null);
      setLog(['Twelve rounds are done without five in a row.', ...log].slice(0, 6));
      setStage('done');
    } else {
      setLog([...out.reverse(), ...log].slice(0, 8));
    }
  };
  const nextRound = () => {
    if (!board.some((c) => c === 0)) {
      // no room for a fresh line: decide by stones on the board
      const mine = board.filter((c) => c === 1).length;
      const theirs = board.filter((c) => c === 2).length;
      setWinner(mine > theirs ? 0 : 1);
      setStage('done');
      return;
    }
    const r = rng();
    let l: [number, number, number] | null = null;
    for (let k = 0; k < 200 && !l; k++) {
      const cand = pick(PG_ALL_LINES, r);
      if (cand.every((i) => board[i] === 0)) l = cand;
    }
    if (!l) { setWinner(board.filter((c) => c === 1).length > board.filter((c) => c === 2).length ? 0 : 1); setStage('done'); return; }
    setLine(l);
    setRound(round + 1);
    setBids([0, 0, 0]);
    setStep('bid');
    setRes([]);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Draw the first line"
          steps={['A 7×7 board. Win by making a line of exactly five of your stones — a sixth stone at either end spoils it.', 'Twelve rounds. Each round a line of three empty spots is chosen for bidding. Both players get 10 points, plus half of what they saved last round.', 'You each bid secretly on the three spots. The higher bid places that player’s stone; a tie goes to the house. Unspent points carry over at half value.']}>
          <p className="card-note">At this table Point Gomoku is a solo duel against the house on a 7×7 board, with the line of three drawn for you each round.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const win = winner === 0;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={winner === null ? 'Twelve rounds' : win ? 'Five in a row' : 'House makes five'} tone={win ? 'cure' : 'v'} title={winner === null ? 'No five in a row.' : win ? 'Exactly five, all yours.' : 'The house found exactly five.'} reason={winner === null ? `You placed ${board.filter((c) => c === 1).length} stones to the house’s ${board.filter((c) => c === 2).length}.` : `After ${round} round${round === 1 ? '' : 's'}.`}
          stats={[{ label: 'Your stones', value: String(board.filter((c) => c === 1).length) }, { label: 'House stones', value: String(board.filter((c) => c === 2).length) }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  const total = bids[0] + bids[1] + bids[2];
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round} of {PG_ROUNDS} · your points {pts[0]} · house {pts[1]}</span>
          <span className="solo-strip-sub">You are coral. Make exactly five in a row.</span>
        </div>
      </div>
      <section className="paper pg-card">
        <div className="pg-board">
          {board.map((c, i) => (
            <span key={i} className={cn('pg-cell', c === 1 && 'me', c === 2 && 'house', line && line.includes(i) && step === 'bid' && 'offered')} aria-label={cellName(i)}>
              {c === 1 ? '●' : c === 2 ? '○' : ''}
            </span>
          ))}
        </div>
      </section>
      {step === 'bid' && line && (
        <section className="paper">
          <h3 className="card-title">Bid on {line.map(cellName).join(' · ')}</h3>
          {[0, 1, 2].map((s) => (
            <div className="pg-bidrow" key={s}>
              <span className="pg-spot">{cellName(line[s])}</span>
              <Picks options={[0, 1, 2, 3, 4, 5].filter((v) => v <= pts[0] - (total - bids[s])).map((v) => ({ v, l: String(v) }))} value={bids[s]} onPick={(v) => setBids(bids.map((b, k) => (k === s ? (v as number) : b)) as [number, number, number])} />
            </div>
          ))}
          <p className="eq-feedback muted">Bidding {total} of your {pts[0]} points. Ties go to the house.</p>
          <button className="btn btn-ink btn-block" disabled={total > pts[0]} onClick={submitBids}>Seal the three bids</button>
        </section>
      )}
      {step === 'reveal' && (
        <section className="paper">
          <h3 className="card-title">The bids are open</h3>
          <ul className="sh-lines">{res.map((l, i) => <li key={i}>{l}</li>)}</ul>
          <button className="btn btn-ink btn-block" onClick={nextRound}>Next round</button>
        </section>
      )}
      <section className="paper rr-log" aria-live="polite">{log.slice(0, 5).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}</section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Card Janggi — capture the great piece or reach its home square       */
/* ------------------------------------------------------------------ */

const CJ_N = 5;
const CJ_NAMES = ['Coral', 'Amber'];
function cjStart(): { cells: number[]; great: [number, number] } {
  const cells = new Array(25).fill(0);
  // player 0 (coral, bottom): great at (4,2), smalls at (4,1),(4,3),(3,2)
  cells[4 * 5 + 2] = 1;
  cells[4 * 5 + 1] = 1;
  cells[4 * 5 + 3] = 1;
  cells[3 * 5 + 2] = 1;
  // player 1 (amber, top): great at (0,2), smalls at (0,1),(0,3),(1,2)
  cells[0 * 5 + 2] = 2;
  cells[0 * 5 + 1] = 2;
  cells[0 * 5 + 3] = 2;
  cells[1 * 5 + 2] = 2;
  return { cells, great: [4 * 5 + 2, 0 * 5 + 2] };
}
export function cjDests(cells: number[], from: number, p: number): number[] {
  const r = Math.floor(from / CJ_N);
  const c = from % CJ_N;
  const out = new Set<number>();
  const add = (rr: number, cc: number) => {
    if (rr < 0 || rr >= CJ_N || cc < 0 || cc >= CJ_N) return;
    const i = rr * CJ_N + cc;
    if (cells[i] !== p + 1) out.add(i);
  };
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    add(r + dr, c + dc); // one step
    const midR = r + dr;
    const midC = c + dc;
    const endR = r + 2 * dr;
    const endC = c + 2 * dc;
    if (midR >= 0 && midR < CJ_N && midC >= 0 && midC < CJ_N && cells[midR * CJ_N + midC] === 0) add(endR, endC); // two steps straight, unblocked
    add(r + dr, c + dc); // (kept for clarity)
  }
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) add(r + dr, c + dc); // diagonal one step
  out.delete(from);
  return [...out];
}

function CardJanggiGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [cells, setCells] = useState<number[]>([]);
  const [great, setGreat] = useState<[number, number]>([17, 2]);
  const [sel, setSel] = useState<number | null>(null);
  const [winner, setWinner] = useState<0 | 1 | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);

  const begin = () => {
    const s = cjStart();
    setCells(s.cells);
    setGreat(s.great);
    setSel(null);
    setWinner(null);
    setMoves(0);
    setLog(['You are Coral. Capture Amber’s great piece, or walk your own great piece onto its home square (its starting square). Moves: one step (any direction), two steps straight, one diagonal.']);
    setStage('play');
  };
  const coord = (i: number) => `(${Math.floor(i / CJ_N) + 1},${(i % CJ_N) + 1})`;

  const botTurn = (cs: number[], gr: [number, number], lg: string[]): { cs: number[]; gr: [number, number]; win: boolean } => {
    const r = rng();
    const cands: { from: number; to: number; v: number }[] = [];
    for (let i = 0; i < 25; i++) {
      if (cs[i] !== 2) continue;
      for (const to of cjDests(cs, i, 1)) {
        let v = r();
        if (to === gr[0]) v += 100; // capture your great piece
        if (i === gr[1] && to === gr[0]) v += 90; // march home
        if (to === great[0]) v += 50;
        v += (4 - Math.floor(to / CJ_N)) * 0.4;
        cands.push({ from: i, to, v });
      }
    }
    if (!cands.length) return { cs, gr, win: false };
    cands.sort((a, b) => b.v - a.v);
    const mv = cands[0];
    const ncs = cs.slice();
    const ngr: [number, number] = [gr[0], gr[1]];
    ncs[mv.from] = 0;
    ncs[mv.to] = 2;
    if (mv.from === ngr[1]) ngr[1] = mv.to;
    if (mv.to === ngr[0]) {
      // captured your great piece: the house wins
      return { cs: ncs, gr: ngr, win: true };
    }
    if (ngr[1] === great[0]) return { cs: ncs, gr: ngr, win: true };
    void lg;
    return { cs: ncs, gr: ngr, win: false };
  };

  const tap = (i: number) => {
    if (stage !== 'play' || winner !== null) return;
    if (sel === null) {
      if (cells[i] === 1) setSel(i);
      return;
    }
    if (i === sel) { setSel(null); return; }
    if (cells[i] === 1) { setSel(i); return; }
    if (!cjDests(cells, sel, 0).includes(i)) return;
    const ncs = cells.slice();
    const ngr: [number, number] = [great[0], great[1]];
    ncs[sel] = 0;
    ncs[i] = 1;
    if (sel === ngr[0]) ngr[0] = i;
    setSel(null);
    setMoves(moves + 1);
    if (i === ngr[1]) { setCells(ncs); setWinner(0); setLog(['You capture the Amber great piece!', ...log].slice(0, 6)); setStage('done'); return; }
    if (ngr[0] === great[1]) { setCells(ncs); setWinner(0); setLog(['Your great piece marches onto Amber’s home square!', ...log].slice(0, 6)); setStage('done'); return; }
    // house replies (up to two plies so the game keeps moving)
    let cur = ncs;
    let cg = ngr;
    const lg = [`You move ${coord(sel)} → ${coord(i)}.`, ...log];
    setGreat(cg);
    setCells(cur);
    setLog(lg.slice(0, 6));
    window.setTimeout(() => {
      const b = botTurn(cur, cg, lg);
      cur = b.cs;
      cg = b.gr;
      setCells(cur);
      setGreat(cg);
      setLog([`Amber moves.`, ...lg].slice(0, 6));
      if (b.win) { setWinner(1); setStage('done'); }
    }, 350);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Survey the board"
          steps={['A 5×5 board. Each side has one great piece and three small ones, mirrored across the middle.', 'On your turn move one piece: one square in any of the eight directions, or two squares in a straight line if the square between is empty. Land on a rival piece to take it.', 'Win by landing on the rival great piece, or by walking your own great piece onto the square the rival great piece started on.']}>
          <p className="card-note">At this table Card Janggi is a compact 5×5 board duel against the house; movement cards become three fixed move shapes.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const win = winner === 0;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={win ? 'Janggi' : 'House wins'} tone={win ? 'cure' : 'v'} title={win ? 'The great piece falls your way.' : 'Amber got there first.'} reason={win ? `Won after ${moves} of your moves.` : 'Capture the great piece or march yours home next time.'}
          stats={[{ label: 'Your moves', value: String(moves) }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  const dests = sel !== null ? new Set(cjDests(cells, sel, 0)) : new Set<number>();
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">{sel === null ? 'Tap one of your Coral pieces.' : 'Tap a ringed square to move.'}</span>
          <span className="solo-strip-sub">Your great piece: the one that started at (5,3). Amber’s home is (1,3).</span>
        </div>
      </div>
      <section className="paper cj-card">
        <div className="cj-board">
          {cells.map((c, i) => {
            const isGreat = i === great[0] || i === great[1];
            return (
              <button key={i} type="button" className={cn('cj-cell', c === 1 && 'me', c === 2 && 'house', isGreat && 'great', sel === i && 'sel', dests.has(i) && 'dest')} onClick={() => tap(i)} aria-label={`Square ${coord(i)}${c === 1 ? ', your piece' : c === 2 ? ', Amber piece' : ''}`}>
                {c !== 0 && <i className={cn('cj-stone', isGreat && 'greatstone')} />}
                {dests.has(i) && <span className="bc-destring" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div className="rr-legend">
          <span className="rr-tag me"><i style={{ background: '#EA5A36' }} /> Coral (you)</span>
          <span className="rr-tag"><i style={{ background: '#E2B04A' }} /> Amber (house)</span>
          <span className="rr-tag">Large ring = great piece</span>
        </div>
      </section>
      <section className="paper rr-log" aria-live="polite">{log.slice(0, 4).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}</section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Color Link — join every pair with a long, non-overlapping path       */
/* ------------------------------------------------------------------ */

const CL_N = 6;
const CL_COLORS = ['#EA5A36', '#E2B04A', '#3F9488', '#7FA8D9'];
const CL_PAIRS = 4;
function clGen(r: Rnd): { paths: number[][] } | null {
  const owner = new Array(CL_N * CL_N).fill(false);
  const paths: number[][] = [];
  for (let p = 0; p < CL_PAIRS; p++) {
    let placed = false;
    for (let attempt = 0; attempt < 300 && !placed; attempt++) {
      const start = Math.floor(r() * 36);
      if (owner[start]) continue;
      const targetLen = 6 + Math.floor(r() * 4); // 6..9 cells
      const path = [start];
      const used = new Set<number>([start]);
      let ok = false;
      for (let step = 1; step < targetLen; step++) {
        const cur = path[path.length - 1];
        const rr = Math.floor(cur / CL_N);
        const cc = cur % CL_N;
        const nbrs = [rr > 0 ? cur - CL_N : -1, rr < CL_N - 1 ? cur + CL_N : -1, cc > 0 ? cur - 1 : -1, cc < CL_N - 1 ? cur + 1 : -1].filter((x) => x >= 0 && !owner[x] && !used.has(x));
        if (!nbrs.length) break;
        // avoid cells adjacent to earlier own cells (keeps the path a simple corridor and less ambiguous)
        const safe = nbrs.filter((n) => path.slice(0, -1).every((q, qi) => qi === 0 || Math.abs(Math.floor(q / CL_N) - Math.floor(n / CL_N)) + Math.abs((q % CL_N) - (n % CL_N)) > 1 || q === path[path.length - 2]));
        const pickN = pick(safe.length ? safe : nbrs, r);
        path.push(pickN);
        used.add(pickN);
        if (step === targetLen - 1) ok = true;
      }
      if (ok) {
        for (const c of path) owner[c] = true;
        paths.push(path);
        placed = true;
      }
    }
    if (!placed) return null;
  }
  return { paths };
}

function ColorLinkGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [round, setRound] = useState(0);
  const [pairs, setPairs] = useState<{ a: number; b: number; path: number[] }[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [linked, setLinked] = useState<boolean[]>([]);
  const [startedAt, setStartedAt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const now = useNow(500);

  const openRound = (idx: number) => {
    let data: { paths: number[][] } | null = null;
    for (let k = 0; k < 80 && !data; k++) data = clGen(rng());
    if (!data) return;
    // shuffle which pair is which colour
    const r = rng();
    const endpoints = shuffle(data.paths, r).map((p) => ({ a: p[0], b: p[p.length - 1], path: [p[0]] }));
    setPairs(endpoints);
    setLinked(new Array(endpoints.length).fill(false));
    setRound(idx);
    setSel(null);
    if (idx === 0) { setElapsed(0); setStartedAt(Date.now()); }
    setStage('play');
  };
  const begin = () => openRound(0);

  const tap = (i: number) => {
    if (stage !== 'play') return;
    const pIdx = pairs.findIndex((p) => p.a === i || p.b === i);
    // tapping an endpoint selects that pair only if its path is just the start (not started) or it is not linked
    if (pIdx >= 0 && !linked[pIdx]) {
      const p = pairs[pIdx];
      if (p.path.length === 1) { setSel(pIdx); return; }
      if (p.a === i) { setSel(pIdx); return; }
    }
    if (sel === null) return;
    const p = pairs[sel];
    if (linked[sel]) { setSel(null); return; }
    const cur = p.path[p.path.length - 1];
    const adj = Math.abs(Math.floor(cur / CL_N) - Math.floor(i / CL_N)) + Math.abs((cur % CL_N) - (i % CL_N)) === 1;
    if (i === cur) {
      // undo one step (not the start)
      if (p.path.length > 1) setPairs(pairs.map((q, k) => (k === sel ? { ...q, path: q.path.slice(0, -1) } : q)));
      return;
    }
    if (!adj) {
      // tapping another endpoint of the same colour pair that is adjacent = connect
      return;
    }
    const usedByOther = pairs.some((q, k) => k !== sel && (q.path.includes(i) || q.a === i || q.b === i));
    if (usedByOther) return;
    if (p.path.includes(i)) return;
    const np = [...p.path, i];
    let nl = linked.slice();
    const doneNow = i === p.b && np.length >= 6;
    if (i === p.b && np.length < 6) {
      // too short: bounce back (cannot finish early)
      return;
    }
    if (doneNow) { nl[sel] = true; }
    setPairs(pairs.map((q, k) => (k === sel ? { ...q, path: np } : q)));
    if (doneNow) {
      setSel(null);
      if (nl.every(Boolean)) {
        const used = elapsed + (Date.now() - startedAt);
        setElapsed(used);
        setLinked(nl);
        setStage(round + 1 >= 3 ? 'done' : 'play');
        if (round + 1 >= 3) { setStage('done'); return; }
        window.setTimeout(() => openRound(round + 1), 650);
        return;
      }
    }
    setLinked(nl);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Show the pairs"
          steps={['Four coloured pairs sit on a 6×6 board. Connect each pair with a path at least six cells long.', 'Tap a pair’s first dot to take its colour, then tap neighbouring squares to draw its path. Tap the last square again to take a step back.', 'Paths may not cross, share squares, or run through another pair’s dots. A pair only locks in when the path reaches its partner and is long enough.', 'Link all four pairs on three boards. The clock counts your total time.']}>
          <p className="card-note">At this table Color Link becomes a solo path puzzle: four pairs, disjoint paths of six cells or more, three boards.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Three boards" tone="cure" title="Every pair linked." reason={`Three boards of four underlapping links, in ${fmtTotal(elapsed)}.`}
          stats={[{ label: 'Total time', value: fmtTotal(elapsed) }, { label: 'Boards', value: '3 / 3' }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  const used = new Map<number, number>();
  pairs.forEach((p, k) => p.path.forEach((c) => used.set(c, k)));
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Board {round + 1} of 3 · link all four pairs (6+ cells each)</span>
          <span className="solo-strip-sub">{linked.filter(Boolean).length} of 4 linked{sel !== null ? ` · drawing colour ${sel + 1}` : ' · tap a starting dot'}</span>
        </div>
        <span className="solo-clock display num">{fmtTotal(elapsed + (now - startedAt))}</span>
      </div>
      <section className="paper cl-card">
        <div className="cl-board">
          {Array.from({ length: 36 }, (_, i) => {
            const k = used.get(i);
            const isSelPath = k !== undefined && k === sel;
            const endpointOf = pairs.map((p, pi) => (p.a === i || p.b === i ? pi : -1)).find((x) => x >= 0) ?? -1;
            const ep = endpointOf >= 0 ? pairs[endpointOf] : null;
            const isStart = ep?.a === i;
            const isEnd = ep?.b === i;
            return (
              <button key={i} type="button" className={cn('cl-cell', k !== undefined && 'on', isSelPath && 'drawing', k !== undefined && linked[k] && 'linked', endpointOf >= 0 && 'end')} style={k !== undefined ? { background: CL_COLORS[k] } : ep ? { boxShadow: `inset 0 0 0 3px ${CL_COLORS[endpointOf]}` } : undefined} onClick={() => tap(i)} aria-label={`Cell ${i + 1}${endpointOf >= 0 ? `, colour ${endpointOf + 1} dot${isStart ? ' (start)' : isEnd ? ' (finish)' : ''}` : k !== undefined ? `, colour ${k + 1} path` : ', empty'}`}>
              {endpointOf >= 0 && <i className={cn('cl-dot', isStart && 'start', isEnd && 'end')} style={{ background: CL_COLORS[endpointOf] }} />}
            </button>
            );
          })}
        </div>
      </section>
      <div className="btn-row">
        <button className="btn btn-line-felt btn-sm" onClick={() => setSel(null)}>Lift pen</button>
        <button className="btn btn-line-felt btn-sm" onClick={() => { setPairs(pairs.map((p, k) => (k === sel && !linked[k] ? { ...p, path: [p.a] } : p))); setSel(null); }} disabled={sel === null}>Clear this colour</button>
      </div>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Equation Traffic Light — crack the nine-cell formula                 */
/* ------------------------------------------------------------------ */

const TL_TOKENS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '−', '×', '=', '÷'];
export function tlFeedback(secret: string, guess: string): ('g' | 'y' | 'r')[] {
  const out: ('g' | 'y' | 'r')[] = new Array(9).fill('r');
  const pool = new Map<string, number>();
  for (let i = 0; i < 9; i++) {
    if (guess[i] === secret[i]) out[i] = 'g';
    else pool.set(secret[i], (pool.get(secret[i]) || 0) + 1);
  }
  for (let i = 0; i < 9; i++) {
    if (out[i] === 'g') continue;
    const k = guess[i];
    const avail = pool.get(k) || 0;
    if (avail > 0) { out[i] = 'y'; pool.set(k, avail - 1); }
  }
  return out;
}
export function makeTrafficFormula(r: Rnd): string {
  const ops: ('+' | '−' | '×')[] = ['+', '−', '×'];
  for (let k = 0; k < 5000; k++) {
    const a = 1 + Math.floor(r() * 9);
    const b = 10 + Math.floor(r() * 40);
    const c = 1 + Math.floor(r() * 9);
    const o1 = pick(ops, r);
    const o2 = pick(ops, r);
    let fin: number;
    if (o1 === '×' && o2 === '×') fin = a * b * c;
    else if (o1 === '×') fin = o2 === '+' ? a * b + c : a * b - c;
    else if (o2 === '×') fin = o1 === '+' ? a + b * c : a - b * c;
    else fin = o1 === '+' ? (o2 === '+' ? a + b + c : a + b - c) : o2 === '+' ? a - b + c : a - b - c;
    if (fin < 10 || fin > 99) continue;
    const out = `${a}${o1}${b}${o2}${c}=${fin}`;
    if (out.length === 9) return out;
  }
  return '3×12−5=31';
}

const TL_KEYPAD = [...'0123456789'.split(''), '+', '−', '×', '=', '÷'];

function TrafficLightGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [secret, setSecret] = useState('');
  const [slots, setSlots] = useState<string[]>(new Array(9).fill(''));
  const [slotSel, setSlotSel] = useState(0);
  const [history, setHistory] = useState<{ g: string; fb: ('g' | 'y' | 'r')[] }[]>([]);
  const [solved, setSolved] = useState(false);
  const [best, submitBest] = useBest('traffic-light');
  const maxGuesses = 10;

  const begin = () => {
    setSecret(makeTrafficFormula(rng()));
    setSlots(new Array(9).fill(''));
    setSlotSel(0);
    setHistory([]);
    setSolved(false);
    setStage('play');
  };
  const type = (tok: string) => {
    if (stage !== 'play' || solved || history.length >= maxGuesses) return;
    const ns = slots.slice();
    ns[slotSel] = tok;
    setSlots(ns);
    setSlotSel(Math.min(8, slotSel + 1));
  };
  const submit = () => {
    if (slots.some((s) => !s)) return;
    const g = slots.join('');
    const fb = tlFeedback(secret, g);
    const nh = [...history, { g, fb }];
    setHistory(nh);
    if (g === secret) {
      setSolved(true);
      submitBest(nh.length);
      setStage('done');
      return;
    }
    if (nh.length >= maxGuesses) { setSolved(false); setStage('done'); return; }
    setSlots(new Array(9).fill(''));
    setSlotSel(0);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Ask for a formula"
          steps={['A secret true formula fills nine cells: digits and the symbols +, −, ×, ÷, =. Powers and brackets are left out at this table.', 'Each guess fills nine cells (it need not be a true formula). Every cell lights up: green for the right character in the right cell, yellow for a character that is in the formula but in the wrong cell, red for one that is not there.', 'Characters you guess more often than the formula holds them go red. Crack the formula within ten guesses.']}>
          <p className="card-note">At this table Equation Traffic Light is a solo code-breaking puzzle against a generated nine-cell formula.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={solved ? 'All green' : 'Ten guesses'} tone={solved ? 'cure' : 'v'} title={solved ? `Cracked in ${history.length} guess${history.length === 1 ? '' : 'es'}.` : 'The formula held out.'} reason={solved ? `The secret was ${secret}.` : `The secret was ${secret}.`}
          stats={[{ label: 'Guesses', value: String(history.length) }, { label: 'Best here', value: String(best ?? history.length) }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Guess {Math.min(history.length + 1, maxGuesses)} of {maxGuesses}</span>
          <span className="solo-strip-sub">Tap a cell, then a key. Each guess lights up green, yellow or red.</span>
        </div>
      </div>
      <section className="paper tl-card">
        <div className="tl-slots">
          {slots.map((s, i) => (
            <button key={i} type="button" className={cn('tl-slot', slotSel === i && 'sel')} onClick={() => setSlotSel(i)} aria-label={`Cell ${i + 1}${s ? ': ' + s : ', empty'}`}>{s || '·'}</button>
          ))}
        </div>
        <div className="tl-keys">
          {TL_KEYPAD.map((t) => (
            <button key={t} type="button" className={cn('tl-key', t.charCodeAt(0) > 57 && 'sym')} onClick={() => type(t)}>{t}</button>
          ))}
        </div>
        <div className="btn-row">
          <button className="btn btn-line btn-sm" onClick={() => { setSlots(new Array(9).fill('')); setSlotSel(0); }}>Clear guess</button>
          <button className="btn btn-ink" onClick={submit} disabled={slots.some((s) => !s)}>Lock this guess</button>
        </div>
      </section>
      <section className="paper tl-history">
        {history.length === 0 && <p className="eq-feedback muted">No guesses yet. Green = right cell, yellow = right character in the wrong cell, red = not in the formula.</p>}
        {history.map((h, hi) => (
          <div className="tl-row" key={hi}>
            <span className="tl-n num">{hi + 1}</span>
            {h.fb.map((f, i) => <span key={i} className={cn('tl-fb', f)}>{h.g[i]}</span>)}
          </div>
        ))}
      </section>
    </MFrame>
  );
}

export { HitStayGame, GradationGame, PointGomokuGame, CardJanggiGame, ColorLinkGame, TrafficLightGame };
export { TL_TOKENS };
