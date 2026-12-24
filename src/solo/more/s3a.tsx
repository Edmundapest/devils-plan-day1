import { useEffect, useMemo, useState } from 'react';
import { MFrame, MIntro, MResult, Picks, ScoreLines, rng, pick, shuffle, type MProps } from './kit';
import { useNow } from '../../components/ui';
import { cn, fmtClock, fmtTotal } from '../../lib/util';
import { useBest } from '../kit';
import { CubePileSvg, makePile, type CubePile } from '../CountCubes';
import { makeRectPuzzle } from '../CountRectangles';
import { pokerKey } from './s2b';
import { cellsAt, flippedIndex, orientationsOf, rotatedIndex } from '../../puzzle/polyomino';
import { PieceShape } from '../../puzzle/PieceShape';
import { generatePuzzle, verifyPuzzle, type PuzzleDef } from '../../puzzle/generator';
import { BOARD_CELLS } from '../../puzzle/polyomino';

/* ------------------------------------------------------------------ */
/* Either Or — three mini-games, a two-way choice before each          */
/* ------------------------------------------------------------------ */

const EO_CHOICES = [
  [
    { n: 'Safe', d: '+1 point straight away, plus +2 if you are right.' },
    { n: 'Gamble', d: '+5 if you are right, nothing if you are wrong.' },
  ],
  [
    { n: 'Go alone', d: '+5 if right, −2 if wrong.' },
    { n: 'Share the risk', d: '+2 if right, nothing if wrong.' },
  ],
  [
    { n: 'Take the cash', d: '+2 points, right or wrong.' },
    { n: 'Double or nothing', d: '+5 if right, nothing if wrong.' },
  ],
];

function EitherOrGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'choice' | 'task' | 'done'>('intro');
  const [mini, setMini] = useState(0);
  const [choice, setChoice] = useState(0);
  const [points, setPoints] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  // stage 0: cubes
  const [pile, setPile] = useState<CubePile | null>(null);
  const [ans, setAns] = useState('');
  // stage 1: recall
  const [shown, setShown] = useState<number[]>([]);
  const [recallPhase, setRecallPhase] = useState<'show' | 'ask'>('show');
  const [recallDeadline, setRecallDeadline] = useState(0);
  const now = useNow(200);
  // stage 2: rectangles
  const [rect, setRect] = useState<{ grid: number[]; target: number; count: number } | null>(null);
  const [rAns, setRAns] = useState('');
  const [fb, setFb] = useState<{ ok: boolean; text: string } | null>(null);

  const begin = () => {
    setMini(0);
    setPoints(0);
    setLog([]);
    setChoice(0);
    setStage('choice');
  };

  const prep = (m: number) => {
    const r = rng();
    setFb(null);
    setAns('');
    setRAns('');
    if (m === 0) setPile(makePile(Math.floor(r() * 1e9)));
    if (m === 1) {
      const pool: number[] = [];
      while (pool.length < 5) {
        const n = 1 + Math.floor(r() * 9);
        let prod = 1;
        for (const x of pool) prod *= x;
        pool.push(n);
        void prod;
      }
      setShown(pool.slice(0, 4));
      setRecallPhase('show');
      setRecallDeadline(Date.now() + 4500);
    }
    if (m === 2) {
      const p = makeRectPuzzle(Math.floor(r() * 1e9), 3);
      setRect({ grid: p.grid, target: p.target, count: p.rects.length });
    }
    setStage('task');
  };
  const choose = (c: number) => {
    setChoice(c);
    prep(mini);
  };
  useEffect(() => {
    if (stage === 'task' && mini === 1 && recallPhase === 'show' && now >= recallDeadline) setRecallPhase('ask');
  }, [now, stage, mini, recallPhase, recallDeadline]);

  const award = (ok: boolean, right: string) => {
    let pts = 0;
    if (mini === 0) pts = choice === 0 ? 1 + (ok ? 2 : 0) : ok ? 5 : 0;
    else if (mini === 1) pts = choice === 0 ? (ok ? 5 : -2) : ok ? 2 : 0;
    else pts = choice === 0 ? 2 : ok ? 5 : 0;
    const np = points + pts;
    setPoints(np);
    setFb({ ok, text: `${ok ? 'Right!' : `Not quite — ${right}`} ${pts >= 0 ? '+' : ''}${pts} point${Math.abs(pts) === 1 ? '' : 's'}.` });
    setLog([`Mini-game ${mini + 1}: ${EO_CHOICES[mini][choice].n} → ${pts >= 0 ? '+' : ''}${pts}.`, ...log]);
  };

  const next = () => {
    if (mini + 1 >= 3) { setStage('done'); return; }
    setMini(mini + 1);
    setChoice(0);
    setFb(null);
    setStage('choice');
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="First choice"
          steps={['Three short mini-games, and before each one a two-way choice that changes how it scores.', 'Mini-game 1 — Count the cubes: count every cube in the pile, hidden ones included.', 'Mini-game 2 — Recall: four numbers are shown for a few seconds. Which fifth number was in the list?', 'Mini-game 3 — Count the rectangles: how many rectangles in a 3×3 grid add up to the target?', 'Then the table votes between the Greater Good and Personal Gain: here, your choice is yours alone.']}>
          <p className="card-note">At this table Either Or is a solo run of three of its four mini-games (count the cubes, a memory test, count the rectangles) with the scoring choices intact.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Three choices" tone={points >= 7 ? 'cure' : points >= 3 ? 'b' : 'v'} title={`${points} point${points === 1 ? '' : 's'} from three mini-games.`} reason={points >= 7 ? 'Every gamble landed.' : 'The choices counted as much as the answers.'}
          stats={[{ label: 'Your points', value: String(points) }, { label: 'Mini-games', value: '3' }]} onAgain={() => setStage('intro')} onBack={onBack}>
          <ScoreLines rows={log.map((l) => ({ name: l.split('→')[0].split(':')[1]?.trim() || l, value: l.split('→')[1]?.trim() || '' }))} />
        </MResult>
      </MFrame>
    );
  }
  if (stage === 'choice') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <section className="paper setup-slip">
          <span className="stamp stamp-ink">Mini-game {mini + 1} of 3</span>
          <h1 className="display setup-title">{mini === 0 ? 'Count the Cubes' : mini === 1 ? 'Recall' : 'Count the Rectangles'}</h1>
          <p className="setup-lede">Points so far: {points}. Choose how this mini-game scores before you play it.</p>
          <div className="stack-sm">
            {EO_CHOICES[mini].map((c, i) => (
              <button key={c.n} className={cn('m-opt', choice === i && 'on')} onClick={() => setChoice(i)}>
                <b>{c.n}</b>
                <span>{c.d}</span>
              </button>
            ))}
          </div>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 8 }} onClick={() => choose(choice)}>Play for these stakes</button>
        </section>
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Mini-game {mini + 1} of 3 · {EO_CHOICES[mini][choice].n}</span>
          <span className="solo-strip-sub">Points so far: {points}</span>
        </div>
      </div>
      {mini === 0 && pile && (
        <>
          <section className="paper count-card"><CubePileSvg pile={pile} /></section>
          {fb ? <p className={cn('eq-feedback', fb.ok ? 'ok' : 'bad')}>{fb.text} There were {pile.total} cubes.</p> : (
            <form className="cc-form" onSubmit={(e) => { e.preventDefault(); if (ans.trim()) award(Number(ans) === pile.total, `there were ${pile.total} cubes`); }}>
              <input className="input cc-input" value={ans} onChange={(e) => setAns(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))} placeholder="Total" inputMode="numeric" aria-label="Cube total" autoFocus />
              <button className="btn btn-ink btn-lg" type="submit" disabled={!ans.trim()}>Lock in</button>
            </form>
          )}
        </>
      )}
      {mini === 1 && (
        <section className="paper">
          {recallPhase === 'show' ? (
            <>
              <h3 className="card-title">Memorise these four numbers</h3>
              <div className="eo-recall">{shown.map((n, i) => <span key={i} className="ro-card static">{n}</span>)}</div>
              <p className="eq-feedback muted">{fmtClock(Math.max(0, recallDeadline - now))} — the list hides when the clock runs out.</p>
            </>
          ) : fb ? (
            <p className={cn('eq-feedback', fb.ok ? 'ok' : 'bad')}>{fb.text} The fourth number was {shown[3]}.</p>
          ) : (
            <>
              <h3 className="card-title">Which number was in the list?</h3>
              <Picks options={[{ v: 0, l: String(shown[3]) }, ...shuffle(shown.slice(0, 3).map((n, i) => ({ v: i + 1, l: String(n + 1) })), rng())]} value={null} onPick={(v) => { const guess = v === 0 ? shown[3] : shown[Number(v) - 1] + 1; award(guess === shown[3], `the fourth number was ${shown[3]}`); }} />
            </>
          )}
        </section>
      )}
      {mini === 2 && rect && (
        <>
          <section className="paper cr-card">
            <div className="cr-target"><span>How many rectangles add up to</span><b className="display num">{rect.target}</b></div>
            <div className="cr-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', maxWidth: 230, margin: '0 auto' }}>
              {rect.grid.map((v, i) => <span key={i} className="cr-cell" style={{ cursor: 'default' }}>{v}</span>)}
            </div>
          </section>
          {fb ? <p className={cn('eq-feedback', fb.ok ? 'ok' : 'bad')}>{fb.text} There were {rect.count}.</p> : (
            <form className="cc-form" onSubmit={(e) => { e.preventDefault(); if (rAns.trim()) award(Number(rAns) === rect.count, `there were ${rect.count} rectangles`); }}>
              <input className="input cc-input" value={rAns} onChange={(e) => setRAns(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))} placeholder="Count" inputMode="numeric" aria-label="Rectangle count" autoFocus />
              <button className="btn btn-ink btn-lg" type="submit" disabled={!rAns.trim()}>Lock in</button>
            </form>
          )}
        </>
      )}
      {fb && <button className="btn btn-ink btn-block" onClick={next}>{mini + 1 >= 3 ? 'See the final score' : 'Next mini-game'}</button>}
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Memory Poker — memorise sixteen cards, then pick two                 */
/* ------------------------------------------------------------------ */

const MP_RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const MP_LETTERS = 'ABCDEFGHIJKLMNOP';
const MP_MS = 12000;
const MP_HAND_PTS: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6 };
const MP_NAMES: Record<number, string> = { 1: 'High card', 2: 'Pair', 3: 'Two pair', 4: 'Triple', 5: 'Straight', 6: 'Full house', 7: 'Four of a kind' };

function MemoryPokerGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'memorise' | 'pick' | 'result' | 'done'>('intro');
  const [grid, setGrid] = useState<number[]>([]);
  const [community, setCommunity] = useState<number[]>([]);
  const [picks, setPicks] = useState<number[]>([]);
  const [deal, setDeal] = useState(0);
  const [score, setScore] = useState(0);
  const [last, setLast] = useState<{ name: string; pts: number; hand: number[] } | null>(null);
  const [deadline, setDeadline] = useState(0);
  const now = useNow(200);
  const [best, submitBest] = useBest('memory-poker', false);

  const newDeal = (d: number) => {
    const r = rng();
    setGrid(Array.from({ length: 16 }, () => 1 + Math.floor(r() * 13)));
    setCommunity(Array.from({ length: 3 }, () => 1 + Math.floor(r() * 13)));
    setPicks([]);
    setDeal(d);
    setLast(null);
    setDeadline(Date.now() + MP_MS);
    setStage('memorise');
  };
  const begin = () => { setScore(0); newDeal(1); };
  useEffect(() => {
    if (stage === 'memorise' && now >= deadline) setStage('pick');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, deadline, stage]);

  const tapPick = (i: number) => {
    if (stage !== 'pick') return;
    if (picks.includes(i)) { setPicks(picks.filter((x) => x !== i)); return; }
    if (picks.length >= 2) return;
    const np = [...picks, i];
    setPicks(np);
    if (np.length === 2) {
      const hand = [...community, ...np.map((k) => grid[k])];
      const k = pokerKey(hand);
      const pts = MP_HAND_PTS[k[0]] ?? 0;
      setScore((s) => s + pts);
      setLast({ name: MP_NAMES[k[0]] ?? 'High card', pts, hand });
      setStage('result');
    }
  };
  const nextDeal = () => {
    if (deal >= 3) { submitBest(score); setStage('done'); return; }
    newDeal(deal + 1);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Show the sixteen cards"
          steps={['A 4×4 grid of card ranks is shown for twelve seconds. Memorise it.', 'The cards flip to letters A to P. Three shared cards are dealt face up.', 'Pick two of the sixteen hidden cards to go with the three shared cards. Your five-card poker hand is scored: pair 1, two pair 2, triple 3, straight 4, full house 5, four of a kind 6.', 'Three deals. Most points in total wins.']}>
          <p className="card-note">At this table Memory Poker is a solo three-deal run with ranks only (no suits) and no ladder of rivals.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Three deals" tone={score >= 8 ? 'cure' : score >= 4 ? 'b' : 'v'} title={`${score} poker point${score === 1 ? '' : 's'}.`} reason="Three deals, three hands built from memory."
          stats={[{ label: 'Points', value: String(score) }, { label: 'Best here', value: String(Math.max(best ?? 0, score)) }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  if (stage === 'memorise') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <div className="solo-strip">
          <div className="solo-strip-left">
            <span className="solo-strip-label">Deal {deal} of 3 · memorise</span>
            <span className="solo-strip-sub">16 cards will flip to letters A–P</span>
          </div>
          <span className="solo-clock display num">{fmtClock(Math.max(0, deadline - now))}</span>
        </div>
        <section className="paper">
          <div className="mp-grid">
            {grid.map((r, i) => <span key={i} className="ro-card static mp-card">{MP_RANKS[r]}</span>)}
          </div>
          <button className="btn btn-ink btn-block" style={{ marginTop: 10 }} onClick={() => setStage('pick')}>Hide them — I’m ready</button>
        </section>
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Deal {deal} of 3 · pick two cards</span>
          <span className="solo-strip-sub">Points so far: {score} · picks {picks.length} of 2</span>
        </div>
      </div>
      <section className="paper">
        <h3 className="card-title">Shared cards</h3>
        <div className="mp-grid3">{community.map((c, i) => <span key={i} className="ro-card static">{MP_RANKS[c]}</span>)}</div>
        <div className="mp-grid" style={{ marginTop: 10 }}>
          {Array.from({ length: 16 }, (_, i) => (
            <button key={i} type="button" className={cn('ro-card mp-card', picks.includes(i) && 'on', stage === 'result' && !picks.includes(i) && 'gone')} onClick={() => tapPick(i)} disabled={stage === 'result'} aria-label={`Card ${MP_LETTERS[i]}${stage === 'result' ? `, was ${MP_RANKS[grid[i]]}` : ''}`}>
              {stage === 'result' ? MP_RANKS[grid[i]] : MP_LETTERS[i]}
              {picks.includes(i) && stage === 'result' && <em>{MP_RANKS[grid[i]]}</em>}
            </button>
          ))}
        </div>
      </section>
      {stage === 'result' && last && (
        <section className="paper">
          <p className="eq-feedback ok">{last.name} — {last.pts} point{last.pts === 1 ? '' : 's'} ({last.hand.map((c) => MP_RANKS[c]).join(' ')}).</p>
          <button className="btn btn-ink btn-block" onClick={nextDeal}>{deal >= 3 ? 'See the final score' : `Next deal (${deal + 1} of 3)`}</button>
        </section>
      )}
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Lay the Grass — squeeze tiles into a small park                     */
/* ------------------------------------------------------------------ */

const LTG_N = 6;
const LTG_POOL = ['I3', 'L3', 'I4', 'L4', 'O4', 'I2', 'L3', 'S4'];
const LTG_TURNS = 5;

function LayTheGrassGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [trees, setTrees] = useState<number[]>([]);
  const [owners, setOwners] = useState<number[]>(() => new Array(36).fill(-1));
  const [offer, setOffer] = useState<string[]>([]);
  const [picked, setPicked] = useState(0);
  const [orient, setOrient] = useState(0);
  const [turn, setTurn] = useState(1);
  const [score, setScore] = useState(0);
  const [font, setFont] = useState(0);
  const [best, submitBest] = useBest('lay-the-grass', false);

  const newOffer = (r: () => number) => shuffle(LTG_POOL, r).slice(0, 3);
  const begin = () => {
    const r = rng();
    const ts = shuffle(Array.from({ length: 36 }, (_, i) => i), r).slice(0, 4);
    setTrees(ts);
    setOwners(new Array(36).fill(-1));
    setOffer(newOffer(r));
    setPicked(0);
    setOrient(0);
    setTurn(1);
    setScore(0);
    setFont(0);
    setStage('play');
  };
  const shape = offer[picked] || 'I3';
  const ors = orientationsOf(shape);
  const o = ors[orient % ors.length];
  const validAnchor = (a: number): boolean => {
    const cs = cellsAt(o, a);
    if (!cs) return false;
    return cs.every((c) => owners[c] === -1 && !trees.includes(c));
  };
  const tap = (a: number) => {
    if (stage !== 'play' || !validAnchor(a)) return;
    const cs = cellsAt(o, a)!;
    const no = owners.slice();
    for (const c of cs) no[c] = 1;
    const adjTree = cs.some((c) => {
      const r = Math.floor(c / LTG_N);
      const col = c % LTG_N;
      return [r > 0 ? c - LTG_N : -1, r < LTG_N - 1 ? c + LTG_N : -1, col > 0 ? c - 1 : -1, col < LTG_N - 1 ? c + 1 : -1].some((nb) => nb >= 0 && trees.includes(nb));
    });
    const gain = cs.length + (adjTree ? 1 : 0);
    setOwners(no);
    setScore((s) => s + gain);
    setFont((f) => f + gain);
    if (turn >= LTG_TURNS) { submitBest(score + gain); setStage('done'); return; }
    const r = rng();
    setOffer(newOffer(r));
    setPicked(0);
    setOrient(0);
    setTurn(turn + 1);
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Look at the park"
          steps={['A 6×6 park with four trees. Five turns to lay grass tiles from three offers each turn.', 'Pick a tile, rotate it with the Rotate button, and tap the square where its dotted cell lands. Tiles may not cover trees.', 'Each tile scores its number of squares, plus 1 if it touches a tree along an edge.', 'Five turns. Most points wins the park.']}>
          <p className="card-note">At this table Lay the Grass is a solo five-turn park: no rivals, no bidding — just the tile values and the trees.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Five turns" tone={score >= 24 ? 'cure' : 'b'} title={`${score} points in the park.`} reason={`That is ${score} point${score === 1 ? '' : 's'} from five grass tiles and the trees they touched.`}
          stats={[{ label: 'Points', value: String(score) }, { label: 'Best here', value: String(Math.max(best ?? 0, score)) }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  const anchors = new Set<number>();
  for (let a = 0; a < 36; a++) if (validAnchor(a)) anchors.add(a);
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Turn {turn} of {LTG_TURNS}</span>
          <span className="solo-strip-sub">Points: {score} · rings mark where the tile fits</span>
        </div>
      </div>
      <section className="paper lg-card">
        <div className="lg-grid">
          {owners.map((ow, i) => (
            <button key={i} type="button" className={cn('lg-cell', ow === 1 && 'owned grass', trees.includes(i) && 'tree', anchors.has(i) && 'anchor')} style={ow === 1 ? { background: '#8BAA4A' } : trees.includes(i) ? { background: '#3F6B2E' } : undefined} onClick={() => tap(i)} disabled={!anchors.has(i)} aria-label={trees.includes(i) ? 'Tree' : ow === 1 ? 'Grass' : 'Empty'}>
              {trees.includes(i) ? '♣' : anchors.has(i) ? <span className="anchor-ring" aria-hidden="true" /> : ''}
            </button>
          ))}
        </div>
      </section>
      <section className="paper">
        <div className="lg-tray">
          {offer.map((s, k) => (
            <button key={k} type="button" className={cn('lg-offer', picked === k && 'on')} onClick={() => { setPicked(k); setOrient(0); }}>
              {s} · {orientationsOf(s)[0].cells.length}
            </button>
          ))}
          <button type="button" className="btn btn-brass btn-sm" onClick={() => setOrient(rotatedIndex(shape, orient % ors.length))}>Rotate</button>
        </div>
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Heavy 13 — three shared scales that must never pass 12              */
/* ------------------------------------------------------------------ */

const H13_WHO = ['You', 'House 1', 'House 2', 'House 3'];
const H13_COLS = ['Red', 'Green', 'Blue'];
const H13_HEX = ['#EA5A36', '#8BAA4A', '#7FA8D9'];
const H13_ROUNDS = 10;

interface H13Hand { cards: number[]; r: number; g: number; b: number; w: number }
function h13Hand(): H13Hand {
  return { cards: [0, 1, 2, 3, 4, 5, 6], r: 2, g: 2, b: 2, w: 1 };
}
function h13Take(h: H13Hand, card: number, col: string): H13Hand | null {
  if (!h.cards.includes(card)) return null;
  if (col === 'w' ? h.w <= 0 : h[col as 'r' | 'g' | 'b'] <= 0) return null;
  const nh = { ...h, cards: h.cards.filter((c) => c !== card) };
  if (col === 'w') nh.w -= 1;
  else nh[col as 'r' | 'g' | 'b'] -= 1;
  return nh;
}
export function heavy13Place(scales: number[], rocks: { p: number; v: number }[][], penalties: number[], p: number, colour: number, card: number): string {
  const before = rocks[colour].length;
  scales[colour] += card;
  rocks[colour].push({ p, v: card });
  let line = `${H13_WHO[p]} puts ${card} on ${H13_COLS[colour]}`;
  if (scales[colour] > 12) {
    penalties[p] += before;
    line += ` — over 12! ${before} rock${before === 1 ? '' : 's'} fall, ${H13_WHO[p]} takes ${before} penalty point${before === 1 ? '' : 's'}.`;
    scales[colour] = card;
    rocks[colour] = [{ p, v: card }];
  } else line += ` (now ${scales[colour]}).`;
  return `${line} `;
}

function Heavy13Game({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'pick' | 'colour' | 'reveal' | 'done'>('intro');
  const [hands, setHands] = useState<H13Hand[]>([]);
  const [scales, setScales] = useState<number[]>([0, 0, 0]);
  const [rocks, setRocks] = useState<{ p: number; v: number }[][]>([[], [], []]);
  const [penalties, setPenalties] = useState<number[]>([0, 0, 0, 0]);
  const [round, setRound] = useState(1);
  const [pickedCard, setPickedCard] = useState<number | null>(null);
  const [lines, setLines] = useState<string[]>([]);

  const begin = () => {
    setHands([h13Hand(), h13Hand(), h13Hand(), h13Hand()]);
    setScales([0, 0, 0]);
    setRocks([[], [], []]);
    setPenalties([0, 0, 0, 0]);
    setRound(1);
    setPickedCard(null);
    setLines(['Three scales start empty. Every round choose one of your cards and one colour token; all are revealed together.']);
    setStage('pick');
  };

  const resolve = (myColour: string) => {
    const r = rng();
    const ns = hands.map((h) => ({ ...h }));
    const placements: { p: number; card: number; colour: number }[] = [];
    const mine = pickedCard!;
    const colMap: Record<string, number> = { r: 0, g: 1, b: 2, w: -1 };
    ns[0] = h13Take(ns[0], mine, myColour)!;
    if (myColour === 'w') placements.push({ p: 0, card: mine, colour: colMap[myColour] < 0 ? -1 : colMap[myColour] });
    else placements.push({ p: 0, card: mine, colour: colMap[myColour] });
    for (let p = 1; p < 4; p++) {
      const col = pick(['r', 'g', 'b', 'r', 'g', 'b', 'w'].filter((c) => (c === 'w' ? ns[p].w > 0 : ns[p][c as 'r' | 'g' | 'b'] > 0)), r);
      const card = pick(ns[p].cards, r);
      const nh = h13Take(ns[p], card, col)!;
      ns[p] = nh;
      const order = col === 'w' ? -1 : colMap[col];
      placements.push({ p, card, colour: order });
    }
    // resolve: rainbow placements (-1) choose a scale (the house at random; yours was chosen already)
    for (const pl of placements) if (pl.colour < 0) pl.colour = Math.floor(r() * 3);
    placements.sort((a, b) => Number(a.colour === -1) - Number(b.colour === -1));
    const sc = scales.slice();
    const rk: { p: number; v: number }[][] = rocks.map((x) => x.slice());
    const pen = penalties.slice();
    let log = '';
    // rainbow holders go first: we already picked colours for all, so simply order rainbows first where known
    for (const pl of placements) log += heavy13Place(sc, rk, pen, pl.p, pl.colour, pl.card);
    setHands(ns);
    setScales(sc);
    setRocks(rk);
    setPenalties(pen);
    const nextRound = round + 1;
    const nextHands = round === 5 ? [h13Hand(), h13Hand(), h13Hand(), h13Hand()] : null;
    setLines([log, ...lines].slice(0, 8));
    if (nextRound > H13_ROUNDS) { setStage('done'); return; }
    if (nextHands) {
      for (let p = 0; p < 4; p++) nextHands[p] = { ...nextHands[p] };
      setHands(nextHands);
    }
    setRound(nextRound);
    setPickedCard(null);
    setStage('pick');
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Reach for a card"
          steps={['Ten rounds, two sets of cards. Everyone holds cards 0–6 and tokens: two red, two green, two blue and one rainbow. The tokens are fresh again at round 6.', 'Each round everyone secretly picks one card and one token. A card goes onto the scale of its token’s colour. Rainbow holders choose their scale.', 'If your rock pushes a scale past 12, you take 1 penalty point for every other rock on that scale; those rocks are removed, leaving only yours.', 'After ten rounds the two fewest-penalty players win — here, fewest penalties takes the match.']}>
          <p className="card-note">At this table Heavy 13 is you against three house players; the two-deck structure and rainbow choice are kept, with bots placing immediately.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const best = Math.min(...penalties);
    const win = penalties[0] === best;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Ten rounds" tone={win ? 'cure' : 'v'} title={win ? 'Never tipped the scales.' : 'The scales tipped on you.'} reason={`You took ${penalties[0]} penalty point${penalties[0] === 1 ? '' : 's'}.`}
          stats={penalties.map((p, i) => ({ label: H13_WHO[i], value: String(p) })).slice(0, 3)}
          onAgain={() => setStage('intro')} onBack={onBack}>
          <ScoreLines rows={H13_WHO.map((n, i) => ({ name: n, value: `${penalties[i]} penalty${penalties[i] === 1 ? '' : 's'}`, me: i === 0 }))} />
        </MResult>
      </MFrame>
    );
  }
  if (stage === 'reveal') return null;
  const h = hands[0];
  const cards = h?.cards || [];
  const hasToken = (c: string) => (c === 'w' ? (h?.w || 0) > 0 : (h?.[c as 'r' | 'g' | 'b'] || 0) > 0);
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Round {round} of {H13_ROUNDS}{pickedCard === null ? ' · pick a card' : ` · card ${pickedCard} · pick a colour`}</span>
          <span className="solo-strip-sub">Your penalties: {penalties[0]} · one card and one token per round</span>
        </div>
      </div>
      <div className="h13-scales">
        {[0, 1, 2].map((c) => (
          <div key={c} className={cn('paper h13-scale', scales[c] > 9 && 'hot')}>
            <span className="h13-col" style={{ background: H13_HEX[c] }} />
            <b className="num display">{scales[c]}</b>
            <span className="h13-rocks">{rocks[c].map((rk, i) => <i key={i} style={{ background: H13_HEX[c], opacity: 0.4 + 0.6 * ((i + 1) / rocks[c].length) }} title={`${H13_WHO[rk.p]}: ${rk.v}`}>{rk.v}</i>)}</span>
            <span className="h13-max">over 12 tips</span>
          </div>
        ))}
      </div>
      <section className="paper">
        {pickedCard === null ? (
          <>
            <h3 className="card-title">Pick a card</h3>
            <Picks options={cards.map((c) => ({ v: c, l: String(c) }))} value={null} onPick={(v) => setPickedCard(v as number)} />
          </>
        ) : (
          <>
            <h3 className="card-title">Card {pickedCard}: pick a colour token</h3>
            <Picks options={[
              { v: 'r', l: `Red (${h?.r ?? 0})`, off: !hasToken('r') },
              { v: 'g', l: `Green (${h?.g ?? 0})`, off: !hasToken('g') },
              { v: 'b', l: `Blue (${h?.b ?? 0})`, off: !hasToken('b') },
              { v: 'w', l: `Rainbow (${h?.w ?? 0}) — you choose the scale`, off: !hasToken('w') },
            ]} value={null} onPick={(v) => (v === 'w' ? setStage('colour') : resolve(String(v)))} />
          </>
        )}
      </section>
      {stage === 'colour' && (
        <section className="paper">
          <h3 className="card-title">Rainbow: which scale?</h3>
          <Picks options={[0, 1, 2].map((c) => ({ v: c, l: H13_COLS[c] }))} value={null} onPick={(v) => resolve(v === 0 ? 'r' : v === 1 ? 'g' : 'b')} />
          <p className="card-note">A rainbow token lets you name the scale — its card still counts at full value.</p>
        </section>
      )}
      <section className="paper rr-log" aria-live="polite">
        {lines.slice(0, 5).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}
      </section>
    </MFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Piece Puzzle — eight pieces into one shape                          */
/* ------------------------------------------------------------------ */

const PP_MS = 4 * 60 * 1000;

function PiecePuzzleGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'play' | 'done'>('intro');
  const [puzzle, setPuzzle] = useState<PuzzleDef | null>(null);
  const [placements, setPlacements] = useState<({ orient: number; anchor: number } | null)[]>([]);
  const [sel, setSel] = useState<{ piece: number; orient: number } | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [solved, setSolved] = useState(false);
  const now = useNow(200);
  const [best, submitBest] = useBest('piece-puzzle');

  const begin = () => {
    let p: PuzzleDef | null = null;
    try { p = generatePuzzle(0, Math.floor(Math.random() * 1e9), [2, 2, 2, 2, 3, 3, 3, 4]); } catch { p = null; }
    if (!p || !verifyPuzzle(p)) {
      try { p = generatePuzzle(0, Math.floor(Math.random() * 1e9), [3, 3, 4, 4, 4]); } catch { p = null; }
    }
    if (!p) return;
    setPuzzle(p);
    setPlacements(p.pieces.map(() => null));
    setSel(null);
    setSolved(false);
    setDeadline(Date.now() + PP_MS);
    setStage('play');
  };
  useEffect(() => {
    if (stage === 'play' && now >= deadline) {
      setSolved(false);
      setStage('done');
    }
  }, [now, deadline, stage]);

  const owners = useMemo(() => {
    const arr = new Array(BOARD_CELLS).fill(-1);
    if (!puzzle) return arr;
    placements.forEach((pl, i) => {
      if (!pl) return;
      const ors = orientationsOf(puzzle.pieces[i].shape);
      const cs = cellsAt(ors[pl.orient] || ors[0], pl.anchor);
      if (cs) for (const c of cs) arr[c] = i;
    });
    return arr;
  }, [placements, puzzle]);

  const tapTray = (i: number) => {
    if (!puzzle || placements[i]) return;
    setSel(sel?.piece === i ? null : { piece: i, orient: 0 });
  };
  const tapCell = (c: number) => {
    if (!puzzle || stage !== 'play' || !sel) return;
    const owner = owners[c];
    if (owner >= 0) {
      const pl = placements[owner]!;
      setSel({ piece: owner, orient: pl.orient });
      setPlacements(placements.map((x, k) => (k === owner ? null : x)));
      return;
    }
    const ors = orientationsOf(puzzle.pieces[sel.piece].shape);
    const o = ors[sel.orient];
    // any two corners define a rectangle, not the shape; the tapped cell is the anchor directly, but only if it fits
    if (puzzle.cells[c] && !isAnchorValid(puzzle, placements, sel.piece, sel.orient, c)) {
      // try nearby anchors whose shape would cover this cell? keep it simple: must tap the dotted anchor cell
      return;
    }
    const cs = cellsAt(o, c);
    if (!cs || !isAnchorValid(puzzle, placements, sel.piece, sel.orient, c)) return;
    const np = placements.map((x, k) => (k === sel.piece ? { orient: sel.orient, anchor: c } : x));
    const filled = new Set<number>();
    np.forEach((pl, i) => {
      if (!pl) return;
      const ors2 = orientationsOf(puzzle.pieces[i].shape);
      const c2 = cellsAt(ors2[pl.orient], pl.anchor);
      c2?.forEach((x) => filled.add(x));
    });
    const total = puzzle.cells.filter(Boolean).length;
    setPlacements(np);
    setSel(null);
    if (filled.size === total) {
      const t = deadline - Date.now();
      submitBest(t);
      setSolved(true);
      setStage('done');
    }
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Show me the pieces"
          steps={['Eight exile pieces make one shape. Fill the outline on the 6×6 board with every piece, inside four minutes.', 'Tap a piece on the tray to lift it. Rotate and Flip it until it matches, then tap the board cell where the piece’s dotted cell should land.', 'Tap a placed piece to lift it again. The puzzle pauses for nothing.']}>
          <p className="card-note">At this table the eight exile pieces are a generated polyomino fill, timed at four minutes.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done' && puzzle) {
    const left = Math.max(0, deadline - now);
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp={solved ? 'Puzzle assembled' : 'Out of time'} tone={solved ? 'cure' : 'v'} title={solved ? 'Eight pieces, one shape.' : 'Four minutes, not quite enough.'} reason={solved ? `Assembled with ${fmtTotal(left)} still on the clock.` : 'The puzzle resets for another try whenever you like.'}
          stats={[{ label: 'Time left', value: fmtTotal(left) }]} onAgain={() => setStage('intro')} onBack={onBack} />
      </MFrame>
    );
  }
  if (!puzzle) return null;
  const anchors = new Set<number>();
  if (sel) for (let a = 0; a < BOARD_CELLS; a++) if (isAnchorValid(puzzle, placements, sel.piece, sel.orient, a)) anchors.add(a);
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Fill the shape with every piece</span>
          <span className="solo-strip-sub">{placements.filter(Boolean).length} of 8 pieces placed · {sel ? 'Tap the cell for the dotted anchor' : 'Pick a tray piece'}</span>
        </div>
        <span className={cn('solo-clock display num', deadline - now <= 30000 && 'urgent')}>{fmtClock(Math.max(0, deadline - now))}</span>
      </div>
      <section className="paper pz-card">
        <div className="pz-board staticboard">
          {Array.from({ length: BOARD_CELLS }, (_, i) => {
            const owner = owners[i];
            const has = puzzle.cells[i];
            return (
              <button key={i} type="button" className={cn('pz-cell', !has ? 'void' : owner >= 0 ? `filled pc-${puzzle.pieces[owner].color}` : 'slot', anchors.has(i) && 'anchor')} onClick={() => tapCell(i)} disabled={!has} aria-label={has ? (owner >= 0 ? 'Piece' : anchors.has(i) ? 'Valid anchor' : 'Empty slot') : 'No cell'}>
                {anchors.has(i) && <span className="anchor-ring" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div className="pz-controls" style={{ marginTop: 8 }}>
          <button className="btn btn-brass btn-sm" disabled={!sel} onClick={() => sel && setSel({ ...sel, orient: rotatedIndex(puzzle.pieces[sel.piece].shape, sel.orient) })}>Rotate</button>
          <button className="btn btn-brass btn-sm" disabled={!sel} onClick={() => sel && setSel({ ...sel, orient: flippedIndex(puzzle.pieces[sel.piece].shape, sel.orient) })}>Flip</button>
          <button className="btn btn-line-felt btn-sm" disabled={!sel} onClick={() => setSel(null)}>Deselect</button>
        </div>
        <div className="pz-tray" style={{ marginTop: 8, ['--cols' as string]: 4 }}>
          {puzzle.pieces.map((pc, i) => (
            <button key={i} type="button" className={cn('tray-piece', placements[i] && 'placed', sel?.piece === i && 'sel')} disabled={!!placements[i]} onClick={() => tapTray(i)} aria-label={`Piece ${i + 1}`}>
              <PieceShape shape={pc.shape} orient={sel?.piece === i ? sel.orient : 0} color={pc.color} cell={10} />
            </button>
          ))}
        </div>
        <p className="eq-feedback muted">{sel ? 'Gold rings mark every cell where the dotted anchor of this piece fits right now. Tap one to place it; tap a placed piece to lift it.' : 'Tap a tray piece. Rotate and Flip until it matches, then tap a ringed cell.'}</p>
      </section>
    </MFrame>
  );
}

function isAnchorValid(puzzle: PuzzleDef, placements: ({ orient: number; anchor: number } | null)[], piece: number, orient: number, anchor: number): boolean {
  const ors = orientationsOf(puzzle.pieces[piece].shape);
  const cs = cellsAt(ors[orient], anchor);
  if (!cs) return false;
  for (const c of cs) if (!puzzle.cells[c]) return false;
  const taken = new Set<number>();
  placements.forEach((pl, i) => {
    if (!pl || i === piece) return;
    const o2 = orientationsOf(puzzle.pieces[i].shape);
    const c2 = cellsAt(o2[pl.orient], pl.anchor);
    c2?.forEach((x) => taken.add(x));
  });
  return cs.every((c) => !taken.has(c));
}

export { EitherOrGame, MemoryPokerGame, LayTheGrassGame, Heavy13Game, PiecePuzzleGame };
export { MP_LETTERS };
export { selectNothing };
function selectNothing() { return null; }
export const _tmp = { pick, fmtTotal };
