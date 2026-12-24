import { useEffect, useRef, useState } from 'react';
import { IntroCard, ResultCard, SoloFrame, fmtTotal, useBest, type SoloProps } from './kit';
import { useNow } from '../components/ui';
import { mulberry32, randomSeed, shuffle } from '../lib/rng';
import { cn, fmtClock } from '../lib/util';

const RAW: Record<string, string> = {
  Countries:
    'AFGHANISTAN ALBANIA ALGERIA ANDORRA ANGOLA ARGENTINA ARMENIA AUSTRALIA AUSTRIA BAHRAIN BANGLADESH BELGIUM BOLIVIA BRAZIL BULGARIA CAMBODIA CAMEROON CANADA CHILE CHINA COLOMBIA CROATIA CUBA CYPRUS DENMARK ECUADOR EGYPT ESTONIA ETHIOPIA FIJI FINLAND FRANCE GEORGIA GERMANY GHANA GREECE HUNGARY ICELAND INDIA INDONESIA IRAN IRAQ IRELAND ISRAEL ITALY JAMAICA JAPAN JORDAN KENYA KUWAIT LATVIA LEBANON LIBERIA LIBYA MALAYSIA MALI MALTA MEXICO MOLDOVA MONACO MONGOLIA MOROCCO NAMIBIA NEPAL NIGERIA NORWAY OMAN PAKISTAN PANAMA PARAGUAY PERU POLAND PORTUGAL QATAR ROMANIA RUSSIA RWANDA SENEGAL SERBIA SLOVAKIA SLOVENIA SOMALIA SPAIN SUDAN SWEDEN SYRIA TAIWAN TANZANIA THAILAND TUNISIA TURKEY UGANDA UKRAINE URUGUAY VIETNAM YEMEN ZAMBIA ZIMBABWE',
  Fruit:
    'APPLE APRICOT AVOCADO BANANA BERRY BLACKBERRY BLUEBERRY CHERRY CITRON COCONUT CRANBERRY CURRANT DATE DRAGONFRUIT DURIAN ELDERBERRY FIG GRAPE GRAPEFRUIT GUAVA KIWI KUMQUAT LEMON LIME LYCHEE MANGO MELON MULBERRY NECTARINE OLIVE ORANGE PAPAYA PEACH PEAR PERSIMMON PINEAPPLE PLUM POMEGRANATE QUINCE RASPBERRY STARFRUIT STRAWBERRY TANGERINE WATERMELON',
  Animals:
    'ANT ANTEATER BADGER BAT BEAR BEAVER BISON CAMEL CAT CHEETAH CHICKEN CHIMP COBRA COUGAR COW COYOTE CRAB CRANE CROW DEER DINGO DOG DOLPHIN DONKEY DUCK EAGLE ELEPHANT ELK FALCON FERRET FOX FROG GIRAFFE GOAT GOOSE GORILLA HAMSTER HARE HAWK HEDGEHOG HIPPO HORSE HYENA IGUANA JACKAL JAGUAR KANGAROO KOALA LEOPARD LION LLAMA LOBSTER MONKEY MOOSE OTTER OWL PANDA PANTHER PARROT PEACOCK PELICAN PENGUIN PIG PIGEON PONY PUMA RABBIT RACCOON RAM RAT RAVEN RHINO SALMON SEAL SHARK SHEEP SKUNK SLOTH SNAKE SPIDER SQUIRREL STORK SWAN TIGER TOAD TURKEY TURTLE WALRUS WHALE WOLF WOMBAT ZEBRA',
  Vegetables:
    'ARTICHOKE ARUGULA ASPARAGUS BEET BROCCOLI CABBAGE CARROT CAULIFLOWER CELERY CHARD CHIVE CORN CUCUMBER EGGPLANT ENDIVE GARLIC GINGER KALE LEEK LENTIL LETTUCE MUSHROOM OKRA ONION PARSNIP PEA PEPPER POTATO PUMPKIN RADISH SPINACH SQUASH TOMATO TURNIP YAM ZUCCHINI',
  Sports:
    'ARCHERY BADMINTON BASEBALL BASKETBALL BIATHLON BILLIARDS BOXING CANOEING CHESS CRICKET CROQUET CURLING CYCLING DARTS DISCUS DIVING FENCING FISHING FOOTBALL GOLF HANDBALL HOCKEY HURDLES JAVELIN JUDO KARATE LACROSSE LUGE MARATHON NETBALL POLO ROWING RUGBY SAILING SHOOTING SKATING SKIING SOCCER SOFTBALL SQUASH SURFING SWIMMING TAEKWONDO TENNIS TRIATHLON VOLLEYBALL WRESTLING YACHTING',
};

export const WORDS: Record<string, string[]> = Object.fromEntries(
  Object.entries(RAW).map(([theme, raw]) => [
    theme,
    Array.from(new Set(raw.split(' ').filter((w) => w.length >= 3 && w.length <= 10))).sort(),
  ]),
);

export const THEMES = Object.keys(WORDS);

export interface WordTile {
  id: number;
  ch: string;
}
export interface WordPuzzle {
  theme: string;
  tiles: WordTile[];
  solution: string[];
}

export function makeWordPuzzle(theme: string, seed: number): WordPuzzle {
  const listAll = WORDS[theme];
  const rnd = mulberry32(seed >>> 0 || 1);
  for (let attempt = 0; attempt < 6000; attempt++) {
    const words = shuffle(listAll, rnd).slice(0, 7);
    const total = words.reduce((n, w) => n + w.length, 0);
    const long = words.filter((w) => w.length >= 6).length;
    const short = words.filter((w) => w.length <= 4).length;
    if (total < 34 || total > 48) continue;
    if (long < 2 || short < 1) continue;
    if (new Set(words).size !== 7) continue;
    const chars = shuffle(
      words.join('').split(''),
      rnd,
    );
    return {
      theme,
      tiles: chars.map((ch, id) => ({ id, ch })),
      solution: words,
    };
  }
  // fallback (very unlikely): first seven fitting words, padded
  const words = listAll.slice(0, 7);
  const chars = words.join('').split('');
  return { theme, tiles: chars.map((ch, id) => ({ id, ch })), solution: words };
}

export function checkTowers(
  puzzle: WordPuzzle,
  towers: number[][],
  rackCount: number,
): { ok: boolean; msg: string } {
  const set = new Set(WORDS[puzzle.theme]);
  if (towers.length !== 7) return { ok: false, msg: 'There must be exactly seven towers.' };
  if (rackCount > 0) return { ok: false, msg: `${rackCount} tile${rackCount === 1 ? ' is' : 's are'} still waiting in the pile.` };
  const seen = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const word = towers[i].map((id) => puzzle.tiles[id]?.ch || '').join('');
    if (word.length < 3) return { ok: false, msg: `Tower ${i + 1} needs at least three letters.` };
    if (word.length > 10) return { ok: false, msg: `Tower ${i + 1} has more than ten letters.` };
    if (!set.has(word)) return { ok: false, msg: `“${word}” isn’t on the ${puzzle.theme} list.` };
    if (seen.has(word)) return { ok: false, msg: `“${word}” is up twice. Seven different words, please.` };
    seen.add(word);
  }
  return { ok: true, msg: 'Seven towers, every tile used, all on theme.' };
}

const ROUNDS = 3;
const ROUND_MS = 10 * 60 * 1000;

type Stage = 'intro' | 'play' | 'solved' | 'done';

export function WordTowerGame({ meta, onBack, onRules }: SoloProps) {
  const [stage, setStage] = useState<Stage>('intro');
  const [round, setRound] = useState(0);
  const [themes, setThemes] = useState<string[]>([]);
  const [puzzle, setPuzzle] = useState<WordPuzzle | null>(null);
  const [towers, setTowers] = useState<number[][]>(Array.from({ length: 7 }, () => []));
  const [rack, setRack] = useState<number[]>([]);
  const [active, setActive] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [roundStart, setRoundStart] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [totalUsed, setTotalUsed] = useState(0);
  const [roundsCleared, setRoundsCleared] = useState(0);
  const [endInfo, setEndInfo] = useState<{ failed: boolean; reason: string; shown: string[] } | null>(null);
  const [newBest, setNewBest] = useState(false);
  const seedRef = useRef(randomSeed());
  const now = useNow(500);
  const [best, submitBest] = useBest('word-tower');

  const nextSeed = () => {
    seedRef.current = (Math.imul(seedRef.current || 1, 1664525) + 1013904223) >>> 0;
    return seedRef.current;
  };

  const openRound = (idx: number, themeList: string[], t?: number) => {
    const p = makeWordPuzzle(themeList[idx], nextSeed());
    setPuzzle(p);
    setRound(idx);
    setTowers(Array.from({ length: 7 }, () => []));
    setRack(p.tiles.map((x) => x.id));
    setActive(0);
    setFeedback(null);
    setRoundStart(t ?? Date.now());
    setDeadline((t ?? Date.now()) + ROUND_MS);
    setStage('play');
  };

  const begin = () => {
    const rnd = mulberry32(nextSeed());
    const themeList = shuffle(THEMES, rnd).slice(0, ROUNDS);
    setThemes(themeList);
    setTotalUsed(0);
    setRoundsCleared(0);
    setEndInfo(null);
    setNewBest(false);
    openRound(0, themeList, Date.now());
  };

  const addTile = (id: number) => {
    if (stage !== 'play' || !puzzle) return;
    let target = active;
    if (towers[target].length >= 10) {
      const free = towers.findIndex((t) => t.length < 10);
      if (free < 0) return;
      target = free;
      setActive(free);
    }
    const next = towers.map((t, i) => (i === target ? [...t, id] : t));
    setTowers(next);
    setRack(rack.filter((r) => r !== id));
    setFeedback(null);
  };

  const takeBack = (id: number) => {
    if (stage !== 'play') return;
    setTowers(towers.map((t) => t.filter((x) => x !== id)));
    setRack([...rack, id]);
    setFeedback(null);
  };

  const check = () => {
    if (stage !== 'play' || !puzzle) return;
    const res = checkTowers(puzzle, towers, rack.length);
    if (!res.ok) {
      setFeedback({ ok: false, msg: res.msg });
      return;
    }
    const used = Math.min(ROUND_MS, Date.now() - roundStart);
    const total = totalUsed + used;
    setTotalUsed(total);
    setRoundsCleared((c) => c + 1);
    setFeedback({ ok: true, msg: res.msg });
    if (round + 1 >= ROUNDS) {
      setNewBest(submitBest(total));
      setStage('done');
    } else {
      setStage('solved');
    }
  };

  const giveUp = () => {
    if (stage !== 'play' || !puzzle) return;
    const used = Math.min(ROUND_MS, Date.now() - roundStart);
    submitBest(ROUND_MS * ROUNDS);
    setTotalUsed((t) => t + used);
    setEndInfo({ failed: true, reason: 'You asked to see a solution.', shown: puzzle.solution });
    setStage('done');
  };

  // time out
  useEffect(() => {
    if (stage !== 'play' || !puzzle) return;
    if (now >= deadline) {
      setTotalUsed((t) => t + ROUND_MS);
      setEndInfo({ failed: true, reason: `The ten minutes ran out on round ${round + 1}.`, shown: puzzle.solution });
      setStage('done');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, deadline, stage, puzzle]);

  if (stage === 'intro') {
    return (
      <SoloFrame title="Word Tower" sub="Season 1 · Day 3 · Prize match" onBack={onBack} onRules={onRules}>
        <IntroCard stamp="Prize match" tone="b" title="Word Tower">
          <p className="setup-lede">{meta.brief}</p>
          <ol className="intro-steps">
            <li>Three rounds, three themes. Each round gives you a pile of letter tiles and ten minutes.</li>
            <li>Stack every tile into exactly seven different words on the theme, 3 to 10 letters each.</li>
            <li>Tap a tower to make it active, tap a tile to add it, tap a letter to send it back.</li>
            <li>Check as often as you like — a failed check costs nothing. Your score is total time used.</li>
          </ol>
          <button className="btn btn-ink btn-lg btn-block" style={{ marginTop: 14 }} onClick={begin}>
            Deal the first theme
          </button>
          {best !== null && <p className="best-line">Best on this device: {fmtTotal(best)}</p>}
        </IntroCard>
      </SoloFrame>
    );
  }

  if (stage === 'done') {
    const failed = !!endInfo?.failed;
    return (
      <SoloFrame title="Word Tower" sub="Season 1 · Day 3 · Prize match" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp={failed ? 'Not this time' : 'Three themes cleared'}
          tone={failed ? 'v' : 'cure'}
          title={failed ? `${roundsCleared} round${roundsCleared === 1 ? '' : 's'} cleared.` : 'Three themes, seven towers each.'}
          reason={
            failed
              ? `${endInfo?.reason} A solution for that theme: ${endInfo?.shown.join(', ')}.`
              : `Every tile used, every word on theme, in ${fmtTotal(totalUsed)}.${newBest ? ' A new best on this device.' : ''}`
          }
          stats={[
            { label: 'Rounds cleared', value: `${roundsCleared} / ${ROUNDS}` },
            { label: 'Total time', value: fmtTotal(totalUsed) },
          ]}
          actions={
            <>
              <button className="btn btn-ink" onClick={begin}>
                Three new themes
              </button>
              <button className="btn btn-line" onClick={onBack}>
                Back to Day 3
              </button>
            </>
          }
        />
      </SoloFrame>
    );
  }

  if (!puzzle) return null;

  if (stage === 'solved') {
    const used = totalUsed;
    return (
      <SoloFrame title="Word Tower" sub="Season 1 · Day 3 · Prize match" onBack={onBack} onRules={onRules}>
        <ResultCard
          stamp="Towers standing"
          tone="b"
          title={`${puzzle.theme}: seven towers.`}
          reason={`Every tile used, every word on theme. ${fmtTotal(used)} used so far across ${roundsCleared} round${roundsCleared === 1 ? '' : 's'}.`}
          stats={[
            { label: 'Rounds cleared', value: `${roundsCleared} / ${ROUNDS}` },
            { label: 'Time so far', value: fmtTotal(used) },
          ]}
          actions={
            <button className="btn btn-ink btn-block" onClick={() => openRound(round + 1, themes)}>
              Next theme ({round + 2} of {ROUNDS})
            </button>
          }
        >
          <div className="eq-sollist">
            {towers.map((t, i) => (
              <span className="eq-sol" key={i}>
                {t.map((id) => puzzle.tiles[id].ch).join('')}
              </span>
            ))}
          </div>
        </ResultCard>
      </SoloFrame>
    );
  }

  const remain = Math.max(0, deadline - now);
  const sortedRack = rack.slice().sort((a, b) => puzzle.tiles[a].ch.localeCompare(puzzle.tiles[b].ch) || a - b);

  return (
    <SoloFrame title="Word Tower" sub="Season 1 · Day 3 · Prize match" onBack={onBack} onRules={onRules}>
      <div className="solo-strip">
        <div className="solo-strip-left">
          <span className="solo-strip-label">
            Theme: <b>{puzzle.theme}</b> · round {round + 1} of {ROUNDS}
          </span>
          <span className="solo-strip-sub">
            {rack.length} tile{rack.length === 1 ? '' : 's'} waiting · {7 - towers.filter((t) => t.length > 0).length} towers empty
          </span>
        </div>
        <span className={cn('solo-clock display num', remain <= 60000 && 'urgent')}>{fmtClock(remain)}</span>
      </div>

      <section className="paper wt-card">
        <div className="wt-towers">
          {towers.map((tw, i) => (
            <div key={i} className={cn('wt-col', active === i && 'active')}>
              <button
                type="button"
                className="wt-col-head"
                onClick={() => setActive(i)}
                aria-label={`Tower ${i + 1}${active === i ? ', active' : ''}`}
                aria-pressed={active === i}
              >
                {i + 1}
              </button>
              <div className="wt-col-body">
                {tw.map((id) => (
                  <button type="button" key={id} className="wt-letter" onClick={() => takeBack(id)} aria-label={`Take back ${puzzle.tiles[id].ch}`}>
                    {puzzle.tiles[id].ch}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="wt-hint-line">
          {active >= 0 ? `Tower ${active + 1} is active. Tap a tile below to stack it; tap a letter to take it back.` : ''}
        </p>
      </section>

      {feedback ? (
        <p className={cn('eq-feedback', feedback.ok ? 'ok' : 'bad')} aria-live="polite">
          {feedback.msg}
        </p>
      ) : (
        <p className="eq-feedback muted">Seven different words on theme, every tile used. Failed checks cost nothing.</p>
      )}

      <div className="wt-rack" role="group" aria-label="Letter tiles">
        {sortedRack.map((id) => (
          <button type="button" key={id} className="wt-tile" onClick={() => addTile(id)} aria-label={`Tile ${puzzle.tiles[id].ch}`}>
            {puzzle.tiles[id].ch}
          </button>
        ))}
      </div>

      <div className="btn-row" style={{ marginTop: 10 }}>
        <button className="btn btn-ink btn-sm" onClick={check}>
          Check towers
        </button>
        <button className="btn btn-line-felt btn-sm" onClick={() => { setTowers(towers.map((t, i) => (i === active ? [] : t))); setRack([...rack, ...towers[active]]); }}>
          Empty tower {active + 1}
        </button>
        <button className="btn btn-line-felt btn-sm" onClick={giveUp}>
          Show a solution
        </button>
      </div>
    </SoloFrame>
  );
}
