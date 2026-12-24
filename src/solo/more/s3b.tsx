import { useEffect, useState } from 'react';
import { MFrame, MIntro, MResult, Picks, ScoreLines, rng, pick, shuffle, sum, type MProps } from './kit';
import { useNow } from '../../components/ui';
import { cn, fmtClock, fmtTotal } from '../../lib/util';
import { useBest } from '../kit';

/* ------------------------------------------------------------------ */
/* Mystery Stock Market — deduce ten rules while trading               */
/* ------------------------------------------------------------------ */

const MS_TICKERS = ['NOVA', 'ORBIT', 'HALO', 'PULSE', 'MOTH'];
const MS_RULES: { name: string; d: (t: number) => number }[] = [
  { name: 'Steady climb', d: () => 3 },
  { name: 'Zigzag', d: (t) => (t % 2 === 1 ? 4 : -2) },
  { name: 'Slow, then a jump', d: (t) => (t <= 3 ? -1 : t === 4 ? 8 : 2) },
  { name: 'Every third round drops', d: (t) => (t % 3 === 0 ? -4 : 2) },
  { name: 'Countdown', d: (t) => [5, 4, 3, 2, 1, -6, 5, 4, 3, 2][t - 1] ?? 0 },
];
const MS_ROUNDS = 10;

function MysteryStocksGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [prices, setPrices] = useState<number[][]>([]);
  const [ruleIdx, setRuleIdx] = useState<number[]>([]);
  const [round, setRound] = useState(1);
  const [cash, setCash] = useState(100000);
  const [stock, setStock] = useState(0);
  const [amount, setAmount] = useState(10000);
  const [log, setLog] = useState<string[]>([]);

  const begin = () => {
    const r = rng();
    const perms = [0, 1, 2, 3, 4].sort(() => r() - 0.5);
    const rows: number[][] = [];
    for (let s = 0; s < 5; s++) {
      const rule = perms[s];
      let p = 10 + Math.floor(r() * 12);
      const row = [p];
      for (let t = 1; t <= MS_ROUNDS; t++) {
        p = Math.max(2, p + MS_RULES[rule].d(t));
        row.push(p);
      }
      rows.push(row);
    }
    setPrices(rows);
    setRuleIdx(perms);
    setRound(1);
    setCash(100000);
    setStock(0);
    setAmount(10000);
    setLog(['Ten rounds. Each stock follows its own hidden rule; only past prices are shown. The rules are named at the end.']);
    setStage('play');
  };

  const invest = () => {
    const before = prices[stock][round - 1];
    const after = prices[stock][round];
    const change = after - before;
    const gain = (amount / 10) * change;
    const nc = cash + gain;
    setCash(Math.round(nc));
    setLog([`Round ${round}: you put ₩${amount.toLocaleString()} on ${MS_TICKERS[stock]}. It moved ${before} → ${after} (${change >= 0 ? '+' : ''}${change}): ${gain >= 0 ? '+' : '−'}₩${Math.abs(Math.round(gain)).toLocaleString()}.`, ...log].slice(0, 6));
    if (round >= MS_ROUNDS) { setStage('done'); return; }
    const r = rng();
    setRound(round + 1);
    setStock(Math.floor(r() * 5));
    void nc;
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Open the market"
          steps={['Five fictional stocks, each starting at ₩10–21 and moving by its own hidden rule for ten rounds.', 'Each round, before the next prices appear, choose one stock and stake ₩10,000, ₩40,000 or ₩100,000.', 'Your stake settles at ten shares per ₩1 of price movement: price up 3 and ₩40,000 earns ₩12,000; price down 3 loses the same.', 'Watch the price table for patterns. After ten rounds your cash is your score and the five rules are revealed.']}>
          <p className="card-note">At this table Mystery Stock Market is a solo trading puzzle: five hidden rules, simplified buy-and-hold stakes, and no rivals.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const profit = cash - 100000;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={profit >= 0 ? 'In the black' : 'In the red'} tone={profit >= 40000 ? 'cure' : profit >= 0 ? 'b' : 'v'} title={`₩${cash.toLocaleString()} in the bank.`} reason={`That is ${profit >= 0 ? 'a profit' : 'a loss'} of ₩${Math.abs(profit).toLocaleString()} after ten rounds.`}
          stats={[{ label: 'Final cash', value: `₩${Math.round(cash / 1000)}k` }, { label: 'Profit', value: `${profit >= 0 ? '+' : '−'}₩${Math.round(Math.abs(profit) / 1000)}k` }]}
          onAgain={() => setStage('intro')} onBack={onBack}>
          <ScoreLines rows={MS_TICKERS.map((t, s) => ({ name: `${t} — ${MS_RULES[ruleIdx[s]]?.name}`, value: prices[s].slice(-1)[0] + ' at the close' }))} />
        </MResult>
      </MFrame>
    );
  }
  const visible = round; // price points 0..round-1 are known
  const maxAmt = Math.min(100000, Math.max(10000, Math.floor(cash / 10000) * 10000));
  const opts = [10000, 40000, 100000].filter((v) => v <= maxAmt);
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round} of {MS_ROUNDS} · ₩{cash.toLocaleString()}</span>
          <span className="solo-strip-sub">Pick a stock and a stake before the next prices print.</span>
        </div>
      </div>
      <section className="paper ms-tablewrap">
        <table className="ms-table">
          <thead><tr><th>Stock</th>{Array.from({ length: MS_ROUNDS + 1 }, (_, i) => <th key={i} className={i < visible ? '' : 'dim'}>{i}</th>)}</tr></thead>
          <tbody>
            {prices.map((row, s) => (
              <tr key={s}><td>{MS_TICKERS[s]}</td>{row.map((p, i) => <td key={i} className={i < visible ? '' : 'dim'}>{i < visible ? p : '·'}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="paper">
        <h3 className="card-title">Your stake this round</h3>
        <Picks options={MS_TICKERS.map((t, i) => ({ v: i, l: t }))} value={stock} onPick={(v) => setStock(v as number)} />
        <Picks options={opts.map((v) => ({ v, l: `₩${(v / 1000).toFixed(0)}k` }))} value={amount} onPick={(v) => setAmount(v as number)} />
        <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} onClick={invest}>Stake ₩{amount.toLocaleString()} on {MS_TICKERS[stock]}</button>
        <p className="eq-feedback muted">Round {round} prints one step later — your stake rides that single move.</p>
      </section>
      <section className="paper rr-log" aria-live="polite">
        {log.slice(0, 4).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Russian Roulette — credits, chambers and two hidden bullets          */
/* ------------------------------------------------------------------ */

const RR2_WHO = ['You', 'House 1', 'House 2', 'House 3'];
const RR2_ACTIONS = [
  { id: 'wait', label: 'Wait', cost: 0, help: 'Do nothing this round.' },
  { id: 'reveal', label: 'Reveal next chamber', cost: 1, help: 'Everyone learns what is in the chamber clockwise from you.' },
  { id: 'peek', label: 'Peek at your chamber', cost: 2, help: 'Only you learn what is in your own chamber.' },
  { id: 'rot1', label: 'Rotate 1', cost: 2, help: 'Every chamber’s content shifts one seat clockwise.' },
  { id: 'rot2', label: 'Rotate 2', cost: 3, help: 'Every chamber’s content shifts two seats clockwise.' },
] as const;
type RR2Action = (typeof RR2_ACTIONS)[number]['id'];

function RussianRouletteGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [bullets, setBullets] = useState<boolean[]>([]);
  const [credits, setCredits] = useState<number[]>([10, 10, 10, 10]);
  const [round, setRound] = useState(1);
  const [pubKnown, setPubKnown] = useState<(boolean | null)[]>([]);
  const [myPeek, setMyPeek] = useState<string>('');
  const [log, setLog] = useState<string[]>([]);
  const [fired, setFired] = useState(false);

  const begin = () => {
    const r = rng();
    const b = [false, false, false, false, false, false];
    const spots = shuffle([0, 1, 2, 3, 4, 5], r).slice(0, 2);
    for (const s of spots) b[s] = true;
    setBullets(b);
    setCredits([10, 10, 10, 10]);
    setRound(1);
    setPubKnown([null, null, null, null, null, null]);
    setMyPeek('');
    setLog(['Six chambers, two bullets. Six rounds of secret actions, then the chambers open.']);
    setFired(false);
    setStage('play');
  };

  const act = (choice: RR2Action) => {
    const cost = RR2_ACTIONS.find((a) => a.id === choice)!.cost;
    if (credits[0] < cost) return;
    const r = rng();
    const choices: RR2Action[] = [choice];
    for (let p = 1; p < 4; p++) {
      const affordable = RR2_ACTIONS.filter((a) => a.cost <= credits[p]);
      const weighted = affordable.filter((a) => !(a.id === 'wait' && r() < 0.6));
      choices.push(pick(weighted.length ? weighted : affordable, r).id);
    }
    const nc = credits.map((c, i) => c - RR2_ACTIONS.find((a) => a.id === choices[i])!.cost);
    // rotations first
    let rot = 0;
    choices.forEach((c) => { if (c === 'rot1') rot += 1; if (c === 'rot2') rot += 2; });
    let contents = bullets.slice();
    for (let k = 0; k < rot; k++) {
      const shifted = new Array<boolean>(6).fill(false);
      for (let i = 0; i < 6; i++) shifted[(i + 1) % 6] = contents[i];
      contents = shifted;
    }
    const known = pubKnown.slice();
    const logs: string[] = [];
    if (rot) logs.push(`The chambers turn ${rot} place${rot === 1 ? '' : 's'}.`);
    // peeks
    choices.forEach((c, p) => {
      if (c === 'peek') {
        if (p === 0) setMyPeek(contents[0] ? 'Your chamber holds a bullet!' : 'Your chamber is empty.');
        logs.push(`${RR2_WHO[p]} ${p === 0 ? 'peek at your own chamber' : 'peeks at a chamber'}.`);
      }
    });
    // reveals (next chamber, clockwise)
    choices.forEach((c, p) => {
      if (c === 'reveal') {
        const idx = (p + 1) % 6;
        known[idx] = contents[idx];
        logs.push(`${RR2_WHO[p]} reveals chamber ${'ABCDEF'[idx]}: ${contents[idx] ? 'bullet' : 'empty'}.`);
      }
    });
    setBullets(contents);
    setPubKnown(known);
    setCredits(nc);
    setLog([...logs.reverse(), ...log].slice(0, 8));
    if (round >= 6) {
      setFired(true);
      setStage('done');
    } else setRound(round + 1);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Take your seat"
          steps={['Six lettered chambers in a circle; two hold a hidden bullet. You and three house players sit at seats A to D (E and F are empty).', 'Everyone starts with 10 credits. Six rounds: each round you all choose one action in secret.', 'Actions: Wait (free); Reveal the next chamber for everyone (1); Peek at your own chamber (2); Rotate all chambers 1 or 2 places (2 or 3). Rotations resolve first, then peeks and reveals.', 'After six rounds the chambers fire. Where you sit decides whether you are hit — the dead lose; the best-placed survivor with the most credits wins.']}>
          <p className="card-note">At this table Russian Roulette is a solo game of secrets and credits against three house players; empty seats E and F can still hold a bullet.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done' && fired) {
    const hit = bullets[0];
    const survivors = [0, 1, 2, 3].filter((p) => !bullets[p]);
    const best = survivors.length ? Math.max(...survivors.map((p) => credits[p])) : -1;
    const win = !hit && credits[0] === best;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={hit ? 'Bullet at A' : 'Chamber empty'} tone={win ? 'cure' : hit ? 'v' : 'b'} title={hit ? 'Your chamber was loaded.' : win ? 'You survived — and lead the survivors.' : 'You survived, but not with the most credits.'}
          reason={`Chambers: ${Array.from({ length: 6 }, (_, i) => `${'ABCDEF'[i]}${bullets[i] ? '●' : '○'}`).join(' ')}. You had ${credits[0]} credits.`}
          stats={RR2_WHO.map((n, p) => ({ label: n, value: bullets[p] ? 'hit' : `${credits[p]} cr` }))}
          onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round} of 6 · you hold {credits[0]} credits</span>
          <span className="solo-strip-sub">Choose one secret action. Rotations resolve before peeks and reveals.</span>
        </div>
      </div>
      <section className="paper rr2-chambers">
        <div className="rr2-row">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={cn('rr2-chamber', i < 4 && 'seated', i === 0 && 'me')}>
              <span className="rr2-lamp">{[0, 1, 2, 3].includes(i) ? ['You', 'H1', 'H2', 'H3'][i] : '—'}</span>
              <span className={cn('rr2-hole', pubKnown[i] === true && 'bullet', myPeek && i === 0 && bullets[0] && 'mine')}>{pubKnown[i] === true ? '●' : pubKnown[i] === false ? '○' : i === 0 && myPeek ? (bullets[0] ? '●' : '○') : '?'}</span>
              <span className="rr2-letter">{'ABCDEF'[i]}</span>
            </div>
          ))}
        </div>
        {myPeek && <p className="eq-feedback ok">{myPeek}</p>}
      </section>
      <section className="paper">
        <h3 className="card-title">Your action</h3>
        <div className="stack-sm">
          {RR2_ACTIONS.map((a) => (
            <button key={a.id} className="m-opt" disabled={credits[0] < a.cost} onClick={() => act(a.id)}>
              <b>{a.label} {a.cost > 0 ? `· ${a.cost} credit${a.cost === 1 ? '' : 's'}` : '· free'}</b>
              <span>{a.help}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="paper rr-log" aria-live="polite">
        {log.slice(0, 5).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Secret Code — five rules and a four-card set                        */
/* ------------------------------------------------------------------ */

const SC_SUITS = ['♠', '♥', '♦', '♣'];
const SC_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
interface SCCard { n: number; s: number }
const SC_RULES: { t: string; f: (cs: SCCard[]) => boolean }[] = [
  { t: 'All four cards are red (♥ or ♦).', f: (cs) => cs.every((c) => c.s === 1 || c.s === 2) },
  { t: 'All four cards are black (♠ or ♣).', f: (cs) => cs.every((c) => c.s === 0 || c.s === 3) },
  { t: 'No two cards share a shape.', f: (cs) => new Set(cs.map((c) => c.s)).size === 4 },
  { t: 'At least two cards share a shape.', f: (cs) => new Set(cs.map((c) => c.s)).size <= 3 },
  { t: 'The sum of the four numbers is even.', f: (cs) => cs.reduce((a, c) => a + c.n, 0) % 2 === 0 },
  { t: 'The sum of the four numbers is odd.', f: (cs) => cs.reduce((a, c) => a + c.n, 0) % 2 === 1 },
  { t: 'Every number is 13 or higher.', f: (cs) => cs.every((c) => c.n >= 13) },
  { t: 'No number is higher than 20.', f: (cs) => cs.every((c) => c.n <= 20) },
  { t: 'Every pair of numbers differs by at least 3.', f: (cs) => cs.every((a, i) => cs.every((b, j) => i === j || Math.abs(a.n - b.n) >= 3)) },
  { t: 'The letter K is in the set.', f: (cs) => cs.some((c) => c.n === 11) },
  { t: 'The letter A is not in the set.', f: (cs) => cs.every((c) => c.n !== 1) },
  { t: 'There is at least one red and one black card.', f: (cs) => cs.some((c) => c.s === 1 || c.s === 2) && cs.some((c) => c.s === 0 || c.s === 3) },
];
function scDeck(r: () => number): SCCard[] {
  const order = shuffle([0, 1, 2, 3], r);
  return Array.from({ length: 26 }, (_, i) => ({ n: i + 1, s: order[i % 4] }));
}
export function makeSecretCodeRound(r: () => number): { deck: SCCard[]; rules: number[] } {
  for (let k = 0; k < 400; k++) {
    const deck = scDeck(r);
    const nums = shuffle(Array.from({ length: 26 }, (_, i) => i + 1), r).slice(0, 4).sort((a, b) => a - b);
    const set = nums.map((n) => deck[n - 1]);
    const ok = SC_RULES.map((rule, i) => (rule.f(set) ? i : -1)).filter((i) => i >= 0);
    if (ok.length >= 7) {
      const rules = shuffle(ok, r).slice(0, 5);
      return { deck, rules: rules.sort((a, b) => a - b) };
    }
  }
  const deck = scDeck(r);
  return { deck, rules: [2, 4, 6, 9, 11] };
}

const SC_MS = 80000;

function SecretCodeGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'skip' | 'done'>('intro');
  const [deck, setDeck] = useState<SCCard[]>([]);
  const [rules, setRules] = useState<number[]>([]);
  const [sel, setSel] = useState<number[]>([]);
  const [round, setRound] = useState(1);
  const [fail, setFail] = useState<string[]>([]);
  const [deadline, setDeadline] = useState(0);
  const [cleared, setCleared] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [msg, setMsg] = useState('');
  const [skipInfo, setSkipInfo] = useState<{ deck: SCCard[]; rules: number[] } | null>(null);
  const now = useNow(200);

  const openRound = (rd: number, info?: { deck: SCCard[]; rules: number[] }) => {
    const data = info || makeSecretCodeRound(rng());
    setDeck(data.deck);
    setRules(data.rules);
    setSel([]);
    setFail([]);
    setMsg('');
    setRound(rd);
    setDeadline(Date.now() + SC_MS);
    setStage('play');
  };
  const begin = () => { setCleared(0); setElapsed(0); setSkipInfo(null); openRound(1); };
  useEffect(() => {
    if (stage === 'play' && now >= deadline) {
      setElapsed((e) => e + SC_MS);
      setSkipInfo({ deck, rules });
      setStage('skip');
    }
  }, [now, deadline, stage, deck, rules]);

  const toggle = (n: number) => {
    if (stage !== 'play') return;
    setFail([]);
    setMsg('');
    if (sel.includes(n)) setSel(sel.filter((x) => x !== n));
    else if (sel.length < 4) setSel([...sel, n]);
  };
  const submit = () => {
    if (stage !== 'play' || sel.length !== 4) return;
    const set = sel.slice().sort((a, b) => a - b).map((n) => deck[n - 1]);
    const failed = rules.filter((ri) => !SC_RULES[ri].f(set));
    if (failed.length === 0) {
      const used = SC_MS - Math.max(0, deadline - Date.now());
      setElapsed((e) => e + used);
      setCleared((c) => c + 1);
      if (round >= 3) {
        setStage('done');
      } else {
        setMsg('All five rules hold. Next round.');
        setSkipInfo(null);
        openRound(round + 1);
      }
    } else {
      setFail(failed.map((ri) => SC_RULES[ri].t));
    }
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Show the 26 cards"
          steps={['A grid of 26 cards, numbered 1 to 26 and lettered A to Z, each with one of four shapes and its colour.', 'Each round gives you five rules. Choose four cards whose numbers rise from lowest to highest and which satisfy every rule.', 'Submit as often as you like; a failed set tells you which rules it broke. Each round has 80 seconds; three rounds.']}>
          <p className="card-note">At this table Secret Code is a solo logic race: three rounds, 80 seconds each, with the rules written out for you.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Three rounds" tone={cleared >= 3 ? 'cure' : cleared > 0 ? 'b' : 'v'} title={`${cleared} of 3 secret codes cracked.`} reason={`In ${fmtTotal(elapsed)} of solving time.`}
          stats={[{ label: 'Rounds cleared', value: `${cleared} / 3` }, { label: 'Time used', value: fmtTotal(elapsed) }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  const showRules = stage === 'skip' && skipInfo ? skipInfo : { deck, rules };
  const live = stage === 'play';
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round} of 3 · pick four cards in rising order</span>
          <span className="solo-strip-sub">{sel.length} of 4 chosen · {cleared} cleared so far</span>
        </div>
        <span className={cn('solo-clock display num', live && deadline - now <= 10000 && 'urgent')}>{fmtClock(live ? Math.max(0, deadline - now) : 0)}</span>
      </div>
      <section className="paper sc-rules">
        <h3 className="card-title">The five rules</h3>
        <ol className="sc-rulelist">{showRules.rules.map((ri) => <li key={ri}>{SC_RULES[ri].t}</li>)}</ol>
        {stage === 'skip' && <p className="eq-feedback bad">Time. The five rules are still here — take a breath and try the next round.</p>}
      </section>
      {live && (
        <>
          <section className="paper sc-gridcard">
            <div className="sc-grid">
              {deck.map((c) => {
                const on = sel.includes(c.n);
                return (
                  <button key={c.n} type="button" className={cn('sc-cardx', on && 'on', c.s === 1 || c.s === 2 ? 'red' : '')} onClick={() => toggle(c.n)} aria-pressed={on} aria-label={`Card ${SC_LETTERS[c.n - 1]}, number ${c.n}, ${SC_SUITS[c.s]}`}>
                    <b>{SC_LETTERS[c.n - 1]}</b>
                    <span>{c.n}{SC_SUITS[c.s]}</span>
                  </button>
                );
              })}
            </div>
            <p className="eq-feedback muted">{sel.length === 4 ? `Your set: ${sel.slice().sort((a, b) => a - b).map((n) => SC_LETTERS[n - 1]).join(' ')}` : 'Pick four cards. Their numbers must rise from lowest to highest.'}</p>
            {msg && <p className="eq-feedback ok">{msg}</p>}
            {fail.length > 0 && (
              <div className="sc-fails">
                <b>That set breaks:</b>
                <ul>{fail.map((f, i) => <li key={i}>{f}</li>)}</ul>
              </div>
            )}
            <button className="btn btn-ink btn-block" disabled={sel.length !== 4} onClick={submit}>Submit this set</button>
          </section>
        </>
      )}
      {stage === 'skip' && (
        <button className="btn btn-ink btn-block" onClick={() => { if (round >= 3) setStage('done'); else openRound(round + 1); }}>{round >= 3 ? 'See the tally' : `Next round (${round + 1} of 3)`}</button>
      )}
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Gem Black Market — swap face-down cards, dodge the bombs            */
/* ------------------------------------------------------------------ */

const GB_CARDS = [
  { sym: 'Diamond', v: 7 }, { sym: 'Diamond', v: 5 }, { sym: 'Gold', v: 6 }, { sym: 'Gold', v: 4 }, { sym: 'Silver', v: 5 },
  { sym: 'Silver', v: 3 }, { sym: 'Copper', v: 4 }, { sym: 'Bomb', v: -4 }, { sym: 'Bomb', v: -6 },
];
const GB_SYM = ['#7FA8D9', '#E2B04A', '#B58BC9', '#C98A5B', '#EA5A36'];
const GB_WHO = ['You', 'House 1', 'House 2', 'House 3', 'House 4'];
export function gemBaseScore(card: { sym: string; v: number }, buyers: { sym: string; v: number }[]): number {
  if (card.sym === 'Bomb') return card.v;
  const mult = buyers.filter((b) => b.sym === card.sym).length;
  return card.v * mult;
}

function GemBlackMarketGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'swap' | 'reveal' | 'done'>('intro');
  const [cards, setCards] = useState<{ sym: string; v: number }[]>([]);
  const [round, setRound] = useState(1);
  const [log, setLog] = useState<string[]>([]);
  const [res, setRes] = useState<{ base: number[]; buddy: number[]; final: number[] } | null>(null);

  const deal = (r: () => number) => {
    const deck = shuffle(GB_CARDS, r);
    return { cards: deck.slice(0, 9), buddy: [0, 1, 2, 3, 4].map((i) => (i + 1 + Math.floor(r() * 4)) % 5) };
  };
  const buddyRef = useState<{ b: number[] }>({ b: [1, 2, 3, 4, 0] })[0];

  const begin = () => {
    const r = rng();
    const d = deal(r);
    buddyRef.b = d.buddy.map((x, i) => (x === i ? (i + 1) % 5 : x));
    setCards(d.cards);
    setRound(1);
    setLog(['Nine cards: seven gems and two bombs. Cards 0–4 are players, 5–7 the buyer, 8 the trash. Only your own card is face up to you.']);
    setRes(null);
    setStage('swap');
  };

  const doSwap = (target: number | 'pass') => {
    if (stage !== 'swap') return;
    const r = rng();
    const cs = cards.map((c) => ({ ...c }));
    const logs: string[] = [];
    let myCard = 0;
    const swap = (a: number, b: number) => {
      const tmp = cs[a];
      cs[a] = cs[b];
      cs[b] = tmp;
    };
    if (target === 'pass') logs.push('You pass.');
    else {
      swap(0, target);
      logs.push(target < 5 ? `You swap cards with ${GB_WHO[target]} — blind.` : target < 8 ? 'You swap with a buyer card — blind.' : 'You take the trash card — blind.');
    }
    for (let p = 1; p < 5; p++) {
      const roll = r();
      if (roll < 0.42) { logs.push(`${GB_WHO[p]} passes.`); continue; }
      const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((x) => x !== p);
      const tgt = roll < 0.7 ? pick(pool.filter((x) => x < 5), r) : roll < 0.9 ? 5 + Math.floor(r() * 3) : 8;
      swap(p, tgt);
      logs.push(`${GB_WHO[p]} swaps with ${tgt < 5 ? GB_WHO[tgt] : tgt < 8 ? 'a buyer card' : 'the trash'} — blind.`);
    }
    void myCard;
    const buyers = cs.slice(5, 8);
    const base = [0, 1, 2, 3, 4].map((p) => gemBaseScore(cs[p], buyers));
    const bud = buddyRef.b;
    const finals = base.map((v, i) => v + base[bud[i]]);
    setCards(cs);
    setRes({ base, buddy: bud, final: finals });
    setLog([...logs.slice(-6), `Showdown: the buyer holds ${buyers.map((b) => b.sym).join(', ')}.`]);
    setStage('reveal');
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Draw your card"
          steps={['Nine face-down cards: three go to the buyer, one to the trash, and you and four house players each take one. Gems are Diamond 7/5, Gold 6/4, Silver 5/3, Copper 4 — plus bombs worth −4 and −6.', 'You see only your own card. In play order each player makes one blind swap: with another player, with a buyer card, or with the trash — or passes.', 'Reveal: a gem scores its number times the number of buyer cards sharing its symbol (a symbol no buyer holds scores 0). Bombs simply subtract.', 'Everyone also has a secret buddy; your buddy’s score is added to yours. Highest final score wins.']}>
          <p className="card-note">At this table Gem Black Market is one round against four house players; the buddy is revealed with the scores and adds instead of multiplying.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (!cards.length) return null;
  if (stage === 'reveal' && res) {
    const best = Math.max(...res.final);
    const win = res.final[0] === best;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <section className="paper verdict">
          <span className={`stamp stamp-big ${win ? 'stamp-cure' : 'stamp-v'}`}>{win ? 'Best score' : 'Out-swapped'}</span>
          <h1 className="display verdict-title">{win ? 'Your swap paid off.' : 'The market moved against you.'}</h1>
          <p className="verdict-reason">Your card: {cards[0].sym} {cards[0].v}. Base {res.base[0]}, buddy {GB_WHO[res.buddy[0]]} added {res.base[res.buddy[0]]} → final {res.final[0]}.</p>
          <ScoreLines rows={GB_WHO.map((n, i) => ({ name: `${n}: ${cards[i].sym} ${cards[i].v} (base ${res.base[i]})`, value: `${res.final[i]}`, me: i === 0 }))} />
          <div className="btn-row" style={{ marginTop: 12 }}>
            <button className="btn btn-ink" onClick={begin}>New deal</button>
            <button className="btn btn-line" onClick={onBack}>Back to the day</button>
          </div>
        </section>
        <section className="paper rr-log">{log.slice(0, 6).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}</section>
      </MFrame>
    );
  }
  const mine = cards[0];
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Make your one blind swap</span>
          <span className="solo-strip-sub">All other cards are face down. You see only yours.</span>
        </div>
      </div>
      <section className="paper">
        <div className="gb-mine">
          <span className="gb-label">Your card — only you</span>
          <b className="gb-value display">{mine.sym === 'Bomb' ? `Bomb ${mine.v}` : `${mine.sym} ${mine.v}`}</b>
        </div>
        <h3 className="card-title" style={{ marginTop: 12 }}>Swap with…</h3>
        <div className="gb-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <button key={i} type="button" className="gb-cardx" onClick={() => doSwap(i)}>
              {i < 5 ? GB_WHO[i] : i < 8 ? `Buyer ${i - 4}` : 'Trash'}
              <em>face down</em>
            </button>
          ))}
        </div>
        <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} onClick={() => doSwap('pass')}>Pass — keep my card</button>
      </section>
      <section className="paper rr-log" aria-live="polite">{log.slice(0, 3).map((l, i) => <p key={i}>{l}</p>)}</section>
    </MFrame>
  );
}

export { MysteryStocksGame, RussianRouletteGame, SecretCodeGame, GemBlackMarketGame };
export { pick, sum };
