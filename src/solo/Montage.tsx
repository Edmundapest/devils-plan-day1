import { useEffect, useRef, useState } from 'react';
import { IntroCard, ResultCard, SoloFrame, useBest, type SoloProps } from './kit';
import { useNow } from '../components/ui';
import { mulberry32, randomSeed, type Rnd } from '../lib/rng';
import { cn } from '../lib/util';

export interface Face {
  face: number; // 0 oval, 1 round, 2 square
  hair: number; // 0 short, 1 curly, 2 long, 3 bald
  eyes: number; // 0 dots, 1 wide, 2 sleepy
  mouth: number; // 0 smile, 1 flat, 2 open, 3 frown
  extra: number; // 0 none, 1 glasses, 2 moustache, 3 hat
}

function faceFeatures(f: Face): number[] {
  return [f.face, f.hair, f.eyes, f.mouth, f.extra];
}

function diffCount(a: Face, b: Face): number {
  const fa = faceFeatures(a);
  const fb = faceFeatures(b);
  let n = 0;
  for (let i = 0; i < fa.length; i++) if (fa[i] !== fb[i]) n++;
  return n;
}

export function randomFace(rnd: Rnd, avoid: Face[] = []): Face {
  for (let i = 0; i < 200; i++) {
    const f: Face = {
      face: Math.floor(rnd() * 3),
      hair: Math.floor(rnd() * 4),
      eyes: Math.floor(rnd() * 3),
      mouth: Math.floor(rnd() * 4),
      extra: Math.floor(rnd() * 4),
    };
    if (avoid.every((a) => diffCount(f, a) >= 3)) return f;
  }
  return { face: 2, hair: 3, eyes: 2, mouth: 1, extra: 3 };
}

export interface MontageRound {
  faces: Face[];
  repeatAt: number;
  repeatOf: number;
}

export function makeMontageRound(seed: number): MontageRound {
  const rnd = mulberry32(seed >>> 0 || 1);
  const len = 6 + Math.floor(rnd() * 3); // 6..8 faces, the repeat is last
  const faces: Face[] = [];
  for (let i = 0; i < len - 1; i++) faces.push(randomFace(rnd, faces));
  const repeatOf = Math.floor(rnd() * (len - 1));
  faces.push(faces[repeatOf]);
  return { faces, repeatAt: len - 1, repeatOf };
}

export function FaceSvg({ face, size = 220 }: { face: Face; size?: number }) {
  const ink = '#1E2A24';
  const skin = '#F1D9B5';
  const stroke = 'rgba(21,32,27,.55)';
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="A cartoon face">
      {/* long hair behind */}
      {face.hair === 2 && (
        <>
          <rect x="30" y="58" width="24" height="96" rx="11" fill={ink} />
          <rect x="146" y="58" width="24" height="96" rx="11" fill={ink} />
        </>
      )}
      {/* head */}
      {face.face === 0 && <ellipse cx="100" cy="104" rx="56" ry="64" fill={skin} stroke={stroke} strokeWidth="3" />}
      {face.face === 1 && <circle cx="100" cy="104" r="62" fill={skin} stroke={stroke} strokeWidth="3" />}
      {face.face === 2 && <rect x="42" y="44" width="116" height="122" rx="34" fill={skin} stroke={stroke} strokeWidth="3" />}
      {/* hair on top */}
      {face.hair === 0 && (
        <path d="M 46 88 Q 50 34 100 34 Q 150 34 154 88 Q 130 58 100 58 Q 70 58 46 88 Z" fill={ink} />
      )}
      {face.hair === 1 && (
        <>
          <circle cx="66" cy="56" r="22" fill={ink} />
          <circle cx="100" cy="42" r="26" fill={ink} />
          <circle cx="134" cy="56" r="22" fill={ink} />
        </>
      )}
      {face.hair === 2 && <path d="M 46 90 Q 50 34 100 34 Q 150 34 154 90 Q 128 60 100 60 Q 72 60 46 90 Z" fill={ink} />}
      {/* eyes */}
      {face.eyes === 0 && (
        <>
          <circle cx="82" cy="104" r="7" fill={ink} />
          <circle cx="118" cy="104" r="7" fill={ink} />
        </>
      )}
      {face.eyes === 1 && (
        <>
          <circle cx="82" cy="104" r="12" fill="#FFF8E7" stroke={ink} strokeWidth="3" />
          <circle cx="118" cy="104" r="12" fill="#FFF8E7" stroke={ink} strokeWidth="3" />
          <circle cx="82" cy="104" r="5" fill={ink} />
          <circle cx="118" cy="104" r="5" fill={ink} />
        </>
      )}
      {face.eyes === 2 && (
        <>
          <path d="M 70 104 q 12 10 24 0" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" />
          <path d="M 106 104 q 12 10 24 0" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" />
        </>
      )}
      {/* mouth */}
      {face.mouth === 0 && <path d="M 80 138 Q 100 160 120 138" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" />}
      {face.mouth === 1 && <line x1="84" y1="146" x2="116" y2="146" stroke={ink} strokeWidth="5" strokeLinecap="round" />}
      {face.mouth === 2 && <ellipse cx="100" cy="146" rx="11" ry="14" fill="#7A2410" stroke={ink} strokeWidth="3" />}
      {face.mouth === 3 && <path d="M 80 152 Q 100 134 120 152" fill="none" stroke={ink} strokeWidth="5" strokeLinecap="round" />}
      {/* extras */}
      {face.extra === 1 && (
        <>
          <circle cx="82" cy="104" r="18" fill="none" stroke={ink} strokeWidth="4" />
          <circle cx="118" cy="104" r="18" fill="none" stroke={ink} strokeWidth="4" />
          <line x1="100" y1="104" x2="100" y2="104" stroke={ink} strokeWidth="4" />
          <path d="M 100 102 h 0 M 99 102 h 2" stroke={ink} strokeWidth="4" />
          <line x1="100" y1="103" x2="100" y2="103" stroke={ink} strokeWidth="4" />
          <line x1="99" y1="104" x2="101" y2="104" stroke={ink} strokeWidth="4" />
        </>
      )}
      {face.extra === 2 && (
        <path d="M 100 130 q -16 -12 -30 0 q 14 -2 30 8 q 16 -10 30 -8 q -14 -12 -30 0 z" fill={ink} />
      )}
      {face.extra === 3 && (
        <>
          <polygon points="100,14 138,64 62,64" fill="#C6411D" stroke="rgba(0,0,0,.35)" strokeWidth="3" strokeLinejoin="round" />
          <rect x="62" y="58" width="76" height="10" rx="4" fill="#E2B04A" stroke="rgba(0,0,0,.35)" strokeWidth="2" />
        </>
      )}
    </svg>
  );
}

const ROUNDS = 5;
const FACE_MS = 3000;
const MAX_PENALTIES = 10;

type Stage = 'intro' | 'play' | 'caught' | 'fail' | 'done';

export function MontageGame({ meta, onBack, onRules }: SoloProps) {
  const [stage, setStage] = useState<Stage>('intro');
  const [round, setRound] = useState(0);
  const [roundData, setRoundData] = useState<MontageRound | null>(null);
  const [faceIdx, setFaceIdx] = useState(0);
  const [faceStart, setFaceStart] = useState(0);
  const [buzzed, setBuzzed] = useState(false);
  const [penalties, setPenalties] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const [failInfo, setFailInfo] = useState<{ reason: 'missed' | 'penalties'; round: number } | null>(null);
  const [newBest, setNewBest] = useState(false);
  const seedRef = useRef(randomSeed());
  const now = useNow(100);
  const [best, submitBest] = useBest('montage');

  const nextSeed = () => {
    seedRef.current = (Math.imul(seedRef.current || 1, 1664525) + 1013904223) >>> 0;
    return seedRef.current;
  };

  const startRound = (idx: number, t?: number) => {
    const data = makeMontageRound(nextSeed());
    setRoundData(data);
    setRound(idx);
    setFaceIdx(0);
    setFaceStart(t ?? Date.now());
    setBuzzed(false);
    setFlash(null);
    setStage('play');
  };

  const begin = () => {
    setPenalties(0);
    setFailInfo(null);
    setNewBest(false);
    startRound(0);
  };

  // face clock
  useEffect(() => {
    if (stage !== 'play' || !roundData) return;
    const elapsed = now - faceStart;
    if (elapsed >= FACE_MS) {
      if (faceIdx >= roundData.repeatAt) {
        setFailInfo({ reason: 'missed', round });
        setStage('fail');
      } else {
        setFaceIdx(faceIdx + 1);
        setFaceStart(now);
        setBuzzed(false);
        setFlash(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, stage, roundData, faceIdx, faceStart]);

  const caughtRound = () => {
    if (round + 1 >= ROUNDS) {
      const nb = submitBest(penalties);
      setNewBest(nb);
      setStage('done');
    } else {
      setStage('caught');
    }
  };

  // auto-advance after a catch
  useEffect(() => {
    if (stage !== 'caught') return;
    const id = window.setTimeout(() => {
      startRound(round + 1);
    }, 1500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, round]);

  const buzz = () => {
    if (stage !== 'play' || !roundData || buzzed) return;
    setBuzzed(true);
    if (faceIdx === roundData.repeatAt) {
      caughtRound();
    } else {
      const p = penalties + 1;
      setPenalties(p);
      if (p >= MAX_PENALTIES) {
        setFailInfo({ reason: 'penalties', round });
        setStage('fail');
      } else {
        setFlash(`Penalty ${p} of ${MAX_PENALTIES}. That face was new.`);
      }
    }
  };

  useEffect(() => {
    if (stage !== 'play') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        buzz();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (stage === 'intro') {
    return (
      <SoloFrame title="Montage" sub="Season 1 · Day 5 · Prize match" onBack={onBack} onRules={onRules}>
        <IntroCard stamp="Prize match" tone="b" title="Montage">
          <p className="setup-lede">{meta.brief}</p>
          <div className="mg-intro-face">
            <FaceSvg face={{ face: 0, hair: 1, eyes: 1, mouth: 0, extra: 0 }} size={150} />
          </div>
          <ol className="intro-steps">
            <li>A new face appears every three seconds. Remember every one of them.</li>
            <li>Each round hides exactly one repeat. Buzz while it is on screen — not before, not after.</li>
            <li>Buzz on a new face: one penalty. Ten penalties and the match is gone.</li>
            <li>Let the repeat leave without buzzing and the match is lost on the spot.</li>
          </ol>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 14 }} onClick={begin}>
            Start the slideshow
          </button>
          {best !== null && <p className="best-line">Best on this device: {best} penalties</p>}
        </IntroCard>
      </SoloFrame>
    );
  }

  if (stage === 'fail' && failInfo) {
    const missedFace = roundData ? roundData.faces[roundData.repeatAt] : null;
    return (
      <SoloFrame title="Montage" sub="Season 1 · Day 5 · Prize match" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp={failInfo.reason === 'missed' ? 'Repeat missed' : 'Ten penalties'}
          tone="v"
          title={failInfo.reason === 'missed' ? 'The repeat slipped past.' : 'Ten wrong buzzes.'}
          reason={
            failInfo.reason === 'missed'
              ? `Round ${failInfo.round + 1} showed this face twice, and the second time left the screen without a buzz.`
              : `The match ends at ten penalties. You were in round ${failInfo.round + 1}.`
          }
          stats={[
            { label: 'Round reached', value: `${failInfo.round + 1} / ${ROUNDS}` },
            { label: 'Penalties', value: String(penalties) },
          ]}
          actions={
            <>
              <button className="btn btn-ink" onClick={begin}>
                Try the slideshow again
              </button>
              <button className="btn btn-line" onClick={onBack}>
                Back to Day 5
              </button>
            </>
          }
        >
          {failInfo.reason === 'missed' && missedFace && (
            <div className="mg-fail-face">
              <FaceSvg face={missedFace} size={132} />
            </div>
          )}
        </ResultCard>
      </SoloFrame>
    );
  }

  if (stage === 'done') {
    return (
      <SoloFrame title="Montage" sub="Season 1 · Day 5 · Prize match" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp="Five rounds caught"
          tone="b"
          title={penalties === 0 ? 'Not one wrong buzz.' : 'Every repeat caught.'}
          reason={`Five rounds, five repeats, ${penalties} penalt${penalties === 1 ? 'y' : 'ies'}.${newBest ? ' A new best on this device.' : ''}`}
          stats={[
            { label: 'Rounds cleared', value: `${ROUNDS} / ${ROUNDS}` },
            { label: 'Penalties', value: String(penalties) },
          ]}
          actions={
            <>
              <button className="btn btn-ink" onClick={begin}>
                Five new rounds
              </button>
              <button className="btn btn-line" onClick={onBack}>
                Back to Day 5
              </button>
            </>
          }
        />
      </SoloFrame>
    );
  }

  if (!roundData) return null;
  const face = roundData.faces[faceIdx];
  const faceLeft = Math.max(0, FACE_MS - (now - faceStart));

  return (
    <SoloFrame title="Montage" sub="Season 1 · Day 5 · Prize match" onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">
            Round {round + 1} of {ROUNDS} · Face {faceIdx + 1}
          </span>
          <span className="solo-strip-sub">One repeat hides in this round</span>
        </div>
        <div className="mg-pens" aria-label={`${penalties} of ${MAX_PENALTIES} penalties`}>
          {Array.from({ length: MAX_PENALTIES }, (_, i) => (
            <span key={i} className={cn('mg-pen', i < penalties && 'on')} />
          ))}
        </div>
      </div>

      <section className="paper mg-stage">
        <FaceSvg face={face} size={216} />
        <div className="mg-progress" aria-hidden="true">
          <span style={{ width: `${(faceLeft / FACE_MS) * 100}%` }} />
        </div>
        {stage === 'caught' && (
          <div className="mg-caught">
            <span className="stamp stamp-big stamp-b">Caught it</span>
            <p>Round {round + 1} cleared. {round + 2} of {ROUNDS} is coming up…</p>
          </div>
        )}
      </section>

      <p className={cn('eq-feedback', flash ? 'bad' : 'muted')} aria-live="polite">
        {flash || (buzzed ? 'You buzzed on this face. Wait for the next one.' : 'Buzz only when the face has been shown before in this round.')}
      </p>

      <div className="cta-dock dock-block" style={{ paddingTop: 4 }}>
        <div>
          <button className="btn btn-v btn-lg btn-block mg-buzz" onClick={buzz} disabled={buzzed || stage !== 'play'}>
            BUZZ
          </button>
          <p className="dock-note">Or press the space bar.</p>
        </div>
      </div>
    </SoloFrame>
  );
}
