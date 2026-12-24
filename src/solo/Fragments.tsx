import { useEffect, useRef, useState } from 'react';
import { IntroCard, ResultCard, SoloFrame, useBest, type SoloProps } from './kit';
import { useNow } from '../components/ui';
import { mulberry32, randomSeed, shuffle, type Rnd } from '../lib/rng';
import { cn, fmtClock } from '../lib/util';

export const GOWNS = [
  { name: 'Red', hex: '#EA5A36' },
  { name: 'Blue', hex: '#7FA8D9' },
  { name: 'Green', hex: '#8BAA4A' },
  { name: 'Yellow', hex: '#E2B04A' },
  { name: 'Purple', hex: '#B58BC9' },
  { name: 'Teal', hex: '#3F9488' },
];

export const ITEMS = [
  'a letter',
  'a pocket watch',
  'a paperback',
  'a teacup',
  'a flower',
  'a key ring',
  'an apple',
  'a candle',
];

const NAMES = ['Ada', 'Bram', 'Cleo', 'Dax', 'Edda', 'Finn', 'Greta', 'Hugo', 'Iris', 'Joss', 'Kira', 'Lars', 'Mabel', 'Nils', 'Opal', 'Piet'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['March', 'June', 'October', 'November'];

export interface WardPatient {
  name: string;
  bed: number;
  gown: number;
  item: number;
}

export interface Ward {
  patients: WardPatient[];
  cols: number;
  rows: number;
  clock: { h: number; m: number };
  yesterday: string;
  today: string;
}

export interface FQ {
  q: string;
  options: string[];
  correct: number;
}

function fmtTime12(h: number, m: number): string {
  return `${((h - 1) % 12) + 1}:${String(m).padStart(2, '0')}`;
}

export function makeWard(seed: number): Ward {
  const rnd: Rnd = mulberry32(seed >>> 0 || 1);
  const cols = 3;
  const rows = 4;
  const names = shuffle(NAMES, rnd).slice(0, cols * rows);
  // gowns: every colour once, then 6 more random
  const gownPool = shuffle([0, 1, 2, 3, 4, 5, Math.floor(rnd() * 6), Math.floor(rnd() * 6), Math.floor(rnd() * 6), Math.floor(rnd() * 6), Math.floor(rnd() * 6), Math.floor(rnd() * 6)], rnd);
  // items: four unique holders, four duplicated items
  const order = shuffle([0, 1, 2, 3, 4, 5, 6, 7], rnd);
  const uniqueItems = order.slice(0, 4);
  const dupItems = order.slice(4);
  const itemPool = shuffle([...uniqueItems, ...dupItems, ...dupItems], rnd);
  const patients: WardPatient[] = names.map((name, i) => ({
    name,
    bed: i + 1,
    gown: gownPool[i],
    item: itemPool[i],
  }));
  const h = 1 + Math.floor(rnd() * 12);
  const m = 5 * Math.floor(rnd() * 12);
  const wd = Math.floor(rnd() * 7);
  const date = 2 + Math.floor(rnd() * 26);
  const month = MONTHS[Math.floor(rnd() * MONTHS.length)];
  const yesterday = `${WEEKDAYS[wd]} ${date} ${month}`;
  const today = `${WEEKDAYS[(wd + 1) % 7]} ${date + 1} ${month}`;
  return { patients, cols, rows, clock: { h, m: m === 0 ? 30 : m }, yesterday, today };
}

export function mcq(correct: string, pool: string[], rnd: Rnd): { options: string[]; correct: number } {
  const opts = new Set<string>([correct]);
  const shuffled = shuffle(pool, rnd);
  for (const p of shuffled) {
    if (opts.size >= 4) break;
    if (p !== correct) opts.add(p);
  }
  let extra = 1;
  while (opts.size < 4) {
    opts.add(`${correct} ${extra++}`);
  }
  const options = shuffle([...opts], rnd);
  return { options, correct: options.indexOf(correct) };
}

function makeQ(q: string, correct: string, pool: string[], rnd: Rnd): FQ {
  const m = mcq(correct, pool, rnd);
  return { q, options: m.options, correct: m.correct };
}

export function makeQuestions(ward: Ward, seed: number): FQ[] {
  const rnd = mulberry32(seed >>> 0 || 1);
  const P = ward.patients;
  const cols = ward.cols;
  const names = P.map((p) => p.name);
  const itemLabels = ITEMS;
  const gownNames = GOWNS.map((g) => g.name);
  const out: FQ[] = [];

  // 1. item in hands
  {
    const p = P[Math.floor(rnd() * P.length)];
    out.push(makeQ(`What is in ${p.name}’s hands?`, ITEMS[p.item], itemLabels, rnd));
  }
  // 2. gown colour
  {
    const p = P[Math.floor(rnd() * P.length)];
    out.push(makeQ(`What colour gown is ${p.name} wearing?`, gownNames[p.gown], gownNames, rnd));
  }
  // 3. bed number
  {
    const p = P[Math.floor(rnd() * P.length)];
    out.push(makeQ(`Which bed is ${p.name} in?`, `Bed ${p.bed}`, P.map((x) => `Bed ${x.bed}`), rnd));
  }
  // 4. who holds a unique item
  {
    const counts = ITEMS.map((_, i) => P.filter((p) => p.item === i).length);
    const unique = ITEMS.map((_, i) => i).filter((i) => counts[i] === 1);
    const itemIdx = unique.length ? unique[Math.floor(rnd() * unique.length)] : P[0].item;
    const holder = P.find((p) => p.item === itemIdx)!;
    out.push(makeQ(`Who is holding ${ITEMS[itemIdx]}?`, holder.name, names, rnd));
  }
  // 5. right neighbour
  {
    const candidates = P.filter((p) => (p.bed - 1) % cols < cols - 1);
    const p = candidates[Math.floor(rnd() * candidates.length)];
    const nb = P[p.bed]; // next bed in reading order = directly to the right
    out.push(makeQ(`Who is in the bed directly to the right of ${p.name}?`, nb.name, names, rnd));
  }
  // 6. count of an item
  {
    const itemIdx = Math.floor(rnd() * ITEMS.length);
    const count = P.filter((p) => p.item === itemIdx).length;
    const pool = ['1', '2', '3', '4', '5', '6'].filter((x) => x !== String(count));
    out.push(makeQ(`How many patients are holding ${ITEMS[itemIdx]}?`, String(count), pool, rnd));
  }
  // 7. chain: gown + item
  {
    const combos = P.filter((p) => P.filter((x) => x.gown === p.gown && x.item === p.item).length === 1);
    const p = (combos.length ? combos : P)[Math.floor(rnd() * (combos.length ? combos.length : P.length))];
    out.push(makeQ(`Which patient wears a ${gownNames[p.gown]} gown and is holding ${ITEMS[p.item]}?`, p.name, names, rnd));
  }
  // 8. two beds to the right
  {
    const candidates = P.filter((p) => (p.bed - 1) % cols <= cols - 3);
    const p = candidates[Math.floor(rnd() * candidates.length)];
    const target = P[p.bed + 1];
    out.push(makeQ(`What is the patient two beds to the right of ${p.name} holding?`, ITEMS[target.item], itemLabels, rnd));
  }
  // 9. clock
  {
    const { h, m } = ward.clock;
    const correct = fmtTime12(h, m);
    const pool = [
      fmtTime12(h === 12 ? 1 : h + 1, m),
      fmtTime12(h, (m + 30) % 60),
      fmtTime12(h === 1 ? 12 : h - 1, (m + 15) % 60),
      fmtTime12(h === 12 ? 1 : h + 1, (m + 180) % 60 === m ? (m + 25) % 60 : (m + 30) % 60),
    ];
    out.push(makeQ('What time does the wall clock show?', correct, pool, rnd));
  }
  // 10. today's date
  {
    const y = ward.yesterday.split(' ');
    const wdIdx = WEEKDAYS.indexOf(y[0]);
    const date = Number(y[1]);
    const pool = [
      ward.yesterday,
      `${WEEKDAYS[(wdIdx + 1) % 7]} ${date} ${y[2]}`,
      `${WEEKDAYS[(wdIdx + 2) % 7]} ${date + 1} ${y[2]}`,
      `${WEEKDAYS[wdIdx]} ${date + 1} ${y[2]}`,
      `${WEEKDAYS[(wdIdx + 1) % 7]} ${date + 2} ${y[2]}`,
    ];
    out.push(makeQ('What is today’s date?', ward.today, pool, rnd));
  }
  return out;
}

function ClockSvg({ h, m }: { h: number; m: number }) {
  const minuteAng = m * 6;
  const hourAng = (h % 12) * 30 + (m / 60) * 30;
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const hand = (deg: number, len: number) => ({ x2: 50 + len * Math.cos(rad(deg)), y2: 50 + len * Math.sin(rad(deg)) });
  const hh = hand(hourAng, 22);
  const mm = hand(minuteAng, 32);
  return (
    <svg width="92" height="92" viewBox="0 0 100 100" role="img" aria-label="Wall clock">
      <circle cx="50" cy="50" r="46" fill="#E9DBBD" stroke="#15201B" strokeWidth="4" />
      <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(21,32,27,.25)" strokeWidth="1.5" />
      {[0, 3, 6, 9].map((d) => {
        const a = rad(d * 30);
        return <line key={d} x1={50 + 36 * Math.cos(a)} y1={50 + 36 * Math.sin(a)} x2={50 + 41 * Math.cos(a)} y2={50 + 41 * Math.sin(a)} stroke="#15201B" strokeWidth="3.5" strokeLinecap="round" />;
      })}
      <line x1="50" y1="50" x2={hh.x2} y2={hh.y2} stroke="#15201B" strokeWidth="6" strokeLinecap="round" />
      <line x1="50" y1="50" x2={mm.x2} y2={mm.y2} stroke="#15201B" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="50" cy="50" r="4.5" fill="#15201B" />
    </svg>
  );
}

function PatientFigure({ gown }: { gown: number }) {
  const hex = GOWNS[gown].hex;
  return (
    <svg width="46" height="52" viewBox="0 0 46 52" aria-hidden="true">
      <circle cx="23" cy="12" r="8.5" fill="#F1D9B5" stroke="rgba(21,32,27,.6)" strokeWidth="2" />
      <path d="M6 50 v-12 q0-14 17-14 q17 0 17 14 v12 z" fill={hex} stroke="rgba(21,32,27,.6)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M18 26 q5 5 10 0" fill="none" stroke="rgba(21,32,27,.45)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function WardScene({ ward }: { ward: Ward }) {
  return (
    <section className="paper ward-card">
      <div className="ward-wall">
        <div className="ward-clock">
          <ClockSvg h={ward.clock.h} m={ward.clock.m} />
        </div>
        <div className="ward-notice">
          <div className="ward-notice-title">Notice board</div>
          <p>Visiting hours: 2:00–4:00 pm</p>
          <p>Doctors’ round: 9:30 am</p>
          <p>
            Yesterday was <b>{ward.yesterday}</b>
          </p>
        </div>
      </div>
      <div className="ward-grid" style={{ gridTemplateColumns: `repeat(${ward.cols}, 1fr)` }}>
        {ward.patients.map((p) => (
          <div className="ward-bed" key={p.bed}>
            <span className="ward-bednum">Bed {p.bed}</span>
            <PatientFigure gown={p.gown} />
            <span className="ward-name">{p.name}</span>
            <span className="ward-item">{ITEMS[p.item]}</span>
          </div>
        ))}
      </div>
      <p className="ward-foot">Left and right mean the next bed in the same row, as you look at the screen.</p>
    </section>
  );
}

const STUDY_MS = 20 * 60 * 1000;
const TOTAL_Q = 10;

type Stage = 'intro' | 'study' | 'quiz' | 'done';

export function FragmentsGame({ meta, onBack, onRules }: SoloProps) {
  const [stage, setStage] = useState<Stage>('intro');
  const [ward, setWard] = useState<Ward | null>(null);
  const [questions, setQuestions] = useState<FQ[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [wrongInfo, setWrongInfo] = useState<{ got: number; q: FQ; chosen: number } | null>(null);
  const [cleared, setCleared] = useState(false);
  const [newBest, setNewBest] = useState(false);
  const [revealFlash, setRevealFlash] = useState<number | null>(null);
  const [deadline, setDeadline] = useState(0);
  const seedRef = useRef(randomSeed());
  const now = useNow(500);
  const [best, submitBest] = useBest('fragments', false);

  const nextSeed = () => {
    seedRef.current = (Math.imul(seedRef.current || 1, 1664525) + 1013904223) >>> 0;
    return seedRef.current;
  };

  const begin = () => {
    const wSeed = nextSeed();
    const w = makeWard(wSeed);
    setWard(w);
    setQuestions(makeQuestions(w, wSeed ^ 0x5f3759df));
    setQIdx(0);
    setWrongInfo(null);
    setCleared(false);
    setNewBest(false);
    setRevealFlash(null);
    setDeadline(Date.now() + STUDY_MS);
    setStage('study');
  };

  const startQuiz = () => {
    if (stage === 'study') setStage('quiz');
  };

  // study clock runs out
  useEffect(() => {
    if (stage === 'study' && now >= deadline) setStage('quiz');
  }, [stage, now, deadline]);

  const answer = (optIdx: number) => {
    if (stage !== 'quiz' || !ward || revealFlash !== null) return;
    const q = questions[qIdx];
    if (optIdx === q.correct) {
      setRevealFlash(optIdx);
      window.setTimeout(() => {
        setRevealFlash(null);
        if (qIdx + 1 >= TOTAL_Q) {
          setCleared(true);
          setNewBest(submitBest(TOTAL_Q));
          setStage('done');
        } else {
          setQIdx(qIdx + 1);
        }
      }, 260);
    } else {
      setWrongInfo({ got: qIdx, q, chosen: optIdx });
      submitBest(qIdx);
      setStage('done');
    }
  };

  if (stage === 'intro') {
    return (
      <SoloFrame title="Fragments of Memory" sub="Season 1 · Day 2 · Prize match" onBack={onBack} onRules={onRules}>
        <IntroCard stamp="Prize match" tone="b" title="Fragments of Memory">
          <p className="setup-lede">{meta.brief}</p>
          <ol className="intro-steps">
            <li>A hospital ward is shown for up to 20 minutes. Every patient has a name, a bed number, a gown colour and something in their hands.</li>
            <li>The wall holds a clock and a notice board. Today’s date is never written — only yesterday’s.</li>
            <li>Then the ward hides for good and ten questions follow, getting harder.</li>
            <li>One wrong answer ends the round. Your best is the number of right answers in a row.</li>
          </ol>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 14 }} onClick={begin}>
            Bring in the ward
          </button>
          {best !== null && <p className="best-line">Best on this device: {best} of {TOTAL_Q} right</p>}
        </IntroCard>
      </SoloFrame>
    );
  }

  if (stage === 'done') {
    const got = cleared ? TOTAL_Q : (wrongInfo?.got ?? 0);
    return (
      <SoloFrame title="Fragments of Memory" sub="Season 1 · Day 2 · Prize match" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp={cleared ? 'Ward cleared' : 'One wrong answer'}
          tone={cleared ? 'cure' : 'v'}
          title={cleared ? 'All ten, still standing.' : `${got} right before the wrong one.`}
          reason={
            cleared
              ? `Ten questions on one ward, all correct.${newBest ? ' A new best on this device.' : ''}`
              : `${wrongInfo ? `Question ${got + 1} asked: “${wrongInfo.q.q}”` : ''} You chose “${wrongInfo ? wrongInfo.q.options[wrongInfo.chosen] : ''}”. The ward was right: ${wrongInfo ? wrongInfo.q.options[wrongInfo.q.correct] : ''}.`
          }
          stats={[
            { label: 'Right answers', value: `${got} / ${TOTAL_Q}` },
            { label: 'Best here', value: `${Math.max(best ?? 0, got)} / ${TOTAL_Q}` },
          ]}
          actions={
            <>
              <button className="btn btn-ink" onClick={begin}>
                A new ward
              </button>
              <button className="btn btn-line" onClick={onBack}>
                Back to Day 2
              </button>
            </>
          }
        />
      </SoloFrame>
    );
  }

  if (!ward) return null;

  if (stage === 'study') {
    const remain = Math.max(0, deadline - now);
    return (
      <SoloFrame title="Fragments of Memory" sub="Season 1 · Day 2 · Prize match" onBack={onBack} onRules={onRules}>
        <div className="solo-strip">
          <div className="solo-strip-left">
            <span className="solo-strip-label">Study the ward</span>
            <span className="solo-strip-sub">Ten questions follow · one wrong answer ends it</span>
          </div>
          <span className={cn('solo-clock display num', remain <= 60000 && 'urgent')}>{fmtClock(remain)}</span>
        </div>
        <WardScene ward={ward} />
        <div className="cta-dock dock-block" style={{ paddingTop: 6 }}>
          <div>
            <button className="btn btn-ink btn-lg btn-block" onClick={startQuiz}>
              Hide the ward — I’m ready for the questions
            </button>
            <p className="dock-note">Once it hides, it stays hidden for good.</p>
          </div>
        </div>
      </SoloFrame>
    );
  }

  // quiz
  const q = questions[qIdx];
  return (
    <SoloFrame title="Fragments of Memory" sub="Season 1 · Day 2 · Prize match" onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">
            Question {qIdx + 1} of {TOTAL_Q}
          </span>
          <span className="solo-strip-sub">One wrong answer ends the round</span>
        </div>
        <div className="fm-pips" aria-hidden="true">
          {Array.from({ length: TOTAL_Q }, (_, i) => (
            <span key={i} className={cn('fm-pip', i < qIdx && 'done', i === qIdx && 'now')} />
          ))}
        </div>
      </div>

      <section className="paper fm-qcard">
        <h1 className="display fm-q">{q.q}</h1>
      </section>

      <div className="fm-options" role="group" aria-label="Answers">
        {q.options.map((opt, i) => (
          <button
            key={i}
            type="button"
            className={cn('fm-option', revealFlash === i && 'ok')}
            disabled={revealFlash !== null}
            onClick={() => answer(i)}
          >
            <span className="fm-option-k">{String.fromCharCode(65 + i)}</span>
            <span className="fm-option-t">{opt}</span>
          </button>
        ))}
      </div>
      <p className="eq-feedback muted">Tap an answer. You cannot change it.</p>
    </SoloFrame>
  );
}
