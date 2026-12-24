import { useState } from 'react';
import { MFrame, MIntro, MResult, Picks, ScoreLines, rng, type MProps } from './kit';

const PB_WHO = ['You', 'House 1', 'House 2', 'House 3'];
const PB_PASSES = 12;
interface PBBank { b: number; w: number }
interface PBClaim { by: number; colour: 'b' | 'w'; n: number; truth: boolean }

export function PiggyBankGame({ meta, onBack, onRules }: MProps) {
  const [stage, setStage] = useState<'intro' | 'add' | 'claim' | 'call' | 'done'>('intro');
  const [bank, setBank] = useState<PBBank>({ b: 1, w: 1 });
  const [holder, setHolder] = useState(0);
  const [points, setPoints] = useState<number[]>([0, 0, 0, 0]);
  const [pass, setPass] = useState(1);
  const [addB, setAddB] = useState(0);
  const [addW, setAddW] = useState(0);
  const [claim, setClaim] = useState<PBClaim | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [colSel, setColSel] = useState<'b' | 'w' | null>(null);

  const begin = () => {
    setBank({ b: 1, w: 1 });
    setHolder(0);
    setPoints([0, 0, 0, 0]);
    setPass(1);
    setAddB(0);
    setAddW(0);
    setClaim(null);
    setColSel(null);
    setLog(['A piggy bank with one black coin and one white coin. You hold it first.']);
    setStage('add');
  };

  const botAnnounce = (h: number, receiver: number, bk: PBBank): PBClaim => {
    const r = rng();
    const colour: 'b' | 'w' = r() < 0.5 ? 'b' : 'w';
    const truth = colour === 'b' ? bk.b : bk.w;
    const bluff = r() < 0.35 ? (r() < 0.6 ? 1 : -1) + (r() < 0.3 ? 1 : 0) : 0;
    const n = Math.max(0, truth + bluff);
    setLog((l) => [`${PB_WHO[receiver]} announces “${n} ${colour === 'b' ? 'black' : 'white'}” about the bank from ${PB_WHO[h]}.`, ...l].slice(0, 6));
    return { by: h, colour, n, truth: n === truth };
  };

  const applyVerdict = (c: PBClaim, suspect: boolean, pt: number[], lg: string[]): number[] => {
    const p = pt.slice();
    const receiver = (c.by + 1) % 4;
    if (suspect) {
      if (c.truth) {
        p[receiver] -= 1;
        p[c.by] += 1;
        lg.unshift(`${PB_WHO[c.by]} suspected ${PB_WHO[receiver]} — wrong. ${PB_WHO[c.by]} +1, ${PB_WHO[receiver]} −1.`);
      } else {
        p[receiver] += 1;
        p[c.by] -= 1;
        lg.unshift(`${PB_WHO[c.by]} suspected ${PB_WHO[receiver]} — right! ${PB_WHO[c.by]} +1, ${PB_WHO[receiver]} −1.`);
      }
    } else lg.unshift(`${PB_WHO[c.by]} accepted the statement.`);
    return p;
  };

  // House holders add and pass until the human is the receiver (claim) or the game ends.
  const botCycle = (h0: number, bk0: PBBank, pt0: number[], lg0: string[], pass0: number) => {
    let h = h0;
    let bk = { ...bk0 };
    let pt = pt0.slice();
    const lg = lg0.slice();
    let ps = pass0;
    const r = rng();
    for (let guard = 0; guard < 30; guard++) {
      if (h === 0 || ps > PB_PASSES) break;
      const ab = Math.floor(r() * 3);
      const aw = Math.floor(r() * 3);
      bk = { b: bk.b + ab, w: bk.w + aw };
      const receiver = (h + 1) % 4;
      lg.unshift(`${PB_WHO[h]} adds coins unseen and passes the bank to ${PB_WHO[receiver]}.`);
      if (receiver === 0) {
        setBank(bk);
        setHolder(h);
        setPoints(pt);
        setLog(lg.slice(0, 6));
        setPass(ps);
        setColSel(null);
        setStage('claim');
        return;
      }
      const c: PBClaim = (() => {
        const colour: 'b' | 'w' = r() < 0.5 ? 'b' : 'w';
        const truth = colour === 'b' ? bk.b : bk.w;
        const bluff = r() < 0.35 ? (r() < 0.6 ? 1 : -1) + (r() < 0.3 ? 1 : 0) : 0;
        const n = Math.max(0, truth + bluff);
        return { by: h, colour, n, truth: n === truth };
      })();
      lg.unshift(`${PB_WHO[receiver]} announces “${c.n} ${c.colour === 'b' ? 'black' : 'white'}”.`);
      const suspect = r() < (c.truth ? 0.2 : 0.45);
      pt = applyVerdict(c, suspect, pt, lg);
      h = receiver;
      ps += 1;
    }
    setBank(bk);
    setPoints(pt);
    setLog(lg.slice(0, 6));
    setPass(ps);
    setClaim(null);
    if (ps > PB_PASSES) { setStage('done'); return; }
    setHolder(0);
    setAddB(0);
    setAddW(0);
    setStage('add');
  };

  const addAndPass = () => {
    const nb = { b: bank.b + addB, w: bank.w + addW };
    setBank(nb);
    setHolder(0);
    const c = botAnnounce(0, 1, nb);
    setClaim(c);
    setLog((l) => [`You add ${addB} black and ${addW} white and pass the bank to House 1.`, ...l].slice(0, 6));
    setStage('call');
  };

  const decideCall = (suspect: boolean) => {
    if (!claim) return;
    const lg = log.slice();
    const pt = applyVerdict(claim, suspect, points, lg);
    setPoints(pt);
    setLog(lg.slice(0, 6));
    setClaim(null);
    botCycle(1, bank, pt, lg, pass + 1);
  };

  const myAnnounce = (colour: 'b' | 'w', n: number) => {
    const truth = (colour === 'b' ? bank.b : bank.w) === n;
    const c: PBClaim = { by: holder, colour, n, truth };
    const lg = [`You announce “${n} ${colour === 'b' ? 'black' : 'white'}”.`, ...log].slice(0, 6);
    const r = rng();
    const suspect = r() < (truth ? 0.15 : 0.45);
    const pt = applyVerdict(c, suspect, points, lg);
    setPoints(pt);
    setLog(lg.slice(0, 6));
    setColSel(null);
    if (pass >= PB_PASSES) { setStage('done'); return; }
    setPass(pass + 1);
    setHolder(0);
    setAddB(0);
    setAddW(0);
    setStage('add');
  };

  if (stage === 'intro') {
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MIntro meta={meta} onStart={begin} startLabel="Hold out your hand"
          steps={['A piggy bank with one black and one white coin travels clockwise for twelve passes. When it reaches a player, the player before them has secretly added 0–2 black and 0–2 white coins.', 'The receiver announces a colour and a count. The player who passed the bank may accept the statement or suspect it.', 'A false statement that is caught costs the speaker 1 point and pays the caller 1; a true statement wrongly suspected does the reverse. Accepted statements change nothing.', 'When you hold the bank, add coins unseen and pass it on, then judge the next player’s announcement. Most points after twelve passes wins.']}>
          <p className="card-note">At this table Piggy Bank is one device against three house players; they know only what they added themselves, and sometimes bluff.</p>
        </MIntro>
      </MFrame>
    );
  }
  if (stage === 'done') {
    const best = Math.max(...points);
    const win = points[0] >= best;
    return (
      <MFrame meta={meta} onBack={onBack} onRules={onRules}>
        <MResult stamp="Twelve passes" tone={win ? 'cure' : 'v'} title={win ? 'The table believed you.' : 'Caught out too often.'} reason={`You finish with ${points[0]} point${points[0] === 1 ? '' : 's'}.`}
          stats={PB_WHO.map((n, i) => ({ label: n, value: String(points[i]) }))}
          onAgain={() => setStage('intro')} onBack={onBack}>
          <ScoreLines rows={PB_WHO.map((n, i) => ({ name: n, value: `${points[i]} points`, me: i === 0 }))} />
        </MResult>
      </MFrame>
    );
  }
  return (
    <MFrame meta={meta} onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">Pass {Math.min(pass, PB_PASSES)} of {PB_PASSES} · {stage === 'add' ? 'you hold the bank' : stage === 'claim' ? 'the bank has reached you' : 'a statement to judge'}</span>
          <span className="solo-strip-sub">Your points: {points[0]} · House: {points.slice(1).join(' / ')}</span>
        </div>
        <span className="chip chip-felt">Bank: {bank.b} black · {bank.w} white</span>
      </div>
      <section className="paper">
        {stage === 'add' && (
          <>
            <h3 className="card-title">Add coins in secret, then pass</h3>
            <Picks options={[0, 1, 2].map((v) => ({ v, l: `${v} black` }))} value={addB} onPick={(v) => setAddB(v as number)} />
            <Picks options={[0, 1, 2].map((v) => ({ v, l: `${v} white` }))} value={addW} onPick={(v) => setAddW(v as number)} />
            <p className="eq-feedback muted">Nobody sees what you add. The next player will announce a count — and you will judge it.</p>
            <button className="btn btn-ink btn-block" onClick={addAndPass}>Add +{addB} black, +{addW} white and pass</button>
          </>
        )}
        {stage === 'call' && claim && (
          <>
            <h3 className="card-title">House 1 announces: “{claim.n} {claim.colour === 'b' ? 'black' : 'white'}”.</h3>
            <p className="card-note">You know exactly what you put in before passing — accept the statement or suspect it.</p>
            <div className="btn-row">
              <button className="btn btn-line" onClick={() => decideCall(false)}>Accept it</button>
              <button className="btn btn-v" onClick={() => decideCall(true)}>Suspect!</button>
            </div>
          </>
        )}
        {stage === 'claim' && (
          <>
            <h3 className="card-title">The bank has reached you. What do you announce?</h3>
            <p className="card-note">{PB_WHO[holder]} added coins you cannot see. Truth or bluff — the bank holds {bank.b} black and {bank.w} white coins, but only the house knows for sure.</p>
            {colSel === null ? (
              <div className="btn-row">
                <button className="btn btn-ink" onClick={() => setColSel('b')}>Announce black</button>
                <button className="btn btn-ink" onClick={() => setColSel('w')}>Announce white</button>
              </div>
            ) : (
              <>
                <p className="card-note">How many {colSel === 'b' ? 'black' : 'white'} coins will you claim?</p>
                <Picks options={Array.from({ length: 9 }, (_, i) => ({ v: i, l: String(i) }))} value={null} onPick={(v) => myAnnounce(colSel, v as number)} />
                <button className="btn btn-quiet btn-sm" onClick={() => setColSel(null)}>Back</button>
              </>
            )}
          </>
        )}
      </section>
      <section className="paper rr-log" aria-live="polite">
        {log.slice(0, 5).map((l, i) => <p key={i} className={i === 0 ? 'last' : ''}>{l}</p>)}
      </section>
    </MFrame>
  );
}
