import { useEffect } from 'react';
import { ROLE_INFO, ROLE_ORDER } from '../virus/roles';
import { IconX } from './Icons';

export type RuleTab = 'virus' | 'puzzle' | 'day1';

const TEAM_STAMP: Record<string, string> = {
  'Terrorist team': 'stamp-v',
  'Citizen team': 'stamp-cure',
  Neutral: 'stamp-b',
};

function VirusRules() {
  return (
    <div className="rb-content">
      <p className="rb-lede">
        The day’s main match: a hidden-role game for a table of 8 to 12, played on the show with twelve. Two terrorists
        are trying to empty the table. Everyone else is trying to stop them without knowing who to trust.
      </p>

      <h2>The table</h2>
      <p>
        Everyone gets one secret role and one secret number from 1 to the table size. The numbers form a ring, and only
        you know yours. One of the citizens carries antibodies, and nobody is told who — not even them.
      </p>
      <div className="rb-table-wrap">
        <table className="rb-table">
          <thead>
            <tr>
              <th>At a 12-seat table</th>
              <th>Players</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Terrorists</td>
              <td>2</td>
            </tr>
            <tr>
              <td>Citizens (one carries antibodies)</td>
              <td>5</td>
            </tr>
            <tr>
              <td>Researchers</td>
              <td>2</td>
            </tr>
            <tr>
              <td>Journalist</td>
              <td>1</td>
            </tr>
            <tr>
              <td>Investigator</td>
              <td>1</td>
            </tr>
            <tr>
              <td>Fanatic</td>
              <td>1</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="rb-small">
        Smaller table? The citizens shrink first, down to two, and an 8-player table has one researcher instead of two.
        Everything else stays the same.
      </p>

      <h2>A round</h2>
      <ol className="rb-list">
        <li>The host sets the round length: 5, 10, 15 or 30 minutes. The show used 30.</li>
        <li>
          During the round, talk. Face to face, on a call, or in the table talk. Deals, rumours and lies are all fair.
        </li>
        <li>
          On your own phone you may use your role’s move (one per round) and, once for the whole game, secretly test
          whether you are infected right now.
        </li>
        <li>
          When the timer runs out — or the host ends the round early — everything chosen that round resolves together.
          Nobody sees who acted until the report.
        </li>
        <li>The next round opens with that report: who died, how many are infected, how the cure is going.</li>
      </ol>

      <h2>Your move</h2>
      <div className="rb-roles">
        {ROLE_ORDER.map((r) => {
          const info = ROLE_INFO[r];
          return (
            <section key={r} className={`rb-role rb-role-${info.accent}`}>
              <header>
                <h3>{info.label}</h3>
                <span className={`stamp ${TEAM_STAMP[info.team] || 'stamp-ink'}`}>{info.team}</span>
              </header>
              <p className="rb-role-tag">{info.tagline}</p>
              <p>{info.how}</p>
              <p className="rb-role-goal">{info.goal}</p>
            </section>
          );
        })}
      </div>

      <h2>The virus</h2>
      <ul className="rb-list">
        <li>
          <b>Release.</b> Once per game, the two living terrorists name the same player in the same round. The virus
          starts there. If one of them is already dead, the other can release it alone.
        </li>
        <li>
          <b>Spread.</b> Each round after the outbreak, the last player the virus reached passes it to the next living
          player on each side of the ring. Dead seats are skipped. If that frontier is cured or shot before it spreads,
          that side stops for good.
        </li>
        <li>
          <b>Timing.</b> Infected at the end of round N, dead as round N+2 begins. You still play all of round N+1, so
          there is time to be cured — or to talk your way out.
        </li>
        <li>
          <b>Antibody carrier.</b> Gets infected like anyone, passes the virus on once, recovers a round later and never
          dies of it. They can still be shot.
        </li>
        <li>
          <b>Antidote.</b> Each terrorist carries one for the whole game. Given during a round, it clears an infection
          at the end of that round.
        </li>
      </ul>

      <h2>Winning</h2>
      <p>
        <b>Citizens win</b> when both terrorists are dead, or when the cure is complete. The cure needs two successful
        trials: each round, both living researchers name a player, and when they both name the antibody carrier that is
        one success.
      </p>
      <p>
        <b>Terrorists win</b> when everyone except the antibody carrier is dead and at least one of them is still alive.
        If both sides get there at the same moment, the citizens win.
      </p>
      <p>
        The investigator and the fanatic are neutral. They have their own payouts and don’t count as either side.
      </p>

      <h2>What everyone hears</h2>
      <p>
        When the next round opens, the table is told who died and what role they had (numbers are never revealed), how
        many living players are infected (not who), and whether a trial has succeeded. The first success is announced as
        “cure in preparation”; the second ends the game.
      </p>

      <h2>Pieces</h2>
      <div className="rb-table-wrap">
        <table className="rb-table">
          <thead>
            <tr>
              <th>Role</th>
              <th>Pieces earned</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Terrorists</td>
              <td>4 each, if they win</td>
            </tr>
            <tr>
              <td>Citizen / Journalist</td>
              <td>1, plus 1 if alive at the end</td>
            </tr>
            <tr>
              <td>Researcher</td>
              <td>1, plus 1 if alive at the end, plus 1 if the cure wins it</td>
            </tr>
            <tr>
              <td>Investigator</td>
              <td>Both terrorists dead by round 2: 4. Round 3: 3. Round 4: 2. Round 5: 1. Later: 0.</td>
            </tr>
            <tr>
              <td>Fanatic</td>
              <td>Dead in round 1: 3. Rounds 2–3: 2. Round 4: 1. Later, or alive at the end: 0.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="rb-small">
        A death by bullet counts in the round the bullets landed. A death from the virus counts in the round it begins.
      </p>

      <h2>Ways to play</h2>
      <p>
        <b>Online.</b> Everyone plays on their own phone in one room. The host’s phone runs the table, so keep that tab
        open. The table talk is built in for anyone who isn’t on a call.
      </p>
      <p>
        <b>On one phone.</b> The phone is passed for roles and for moves. Hold-to-reveal and a “hand it to…” gate keep
        each card private; everyone else has to look away. This one is best at a real table.
      </p>
    </div>
  );
}

function PuzzleRules() {
  return (
    <div className="rb-content">
      <p className="rb-lede">
        The day’s prize match: fill every shape exactly from a tray of pieces while the table turns from seat to seat.
        Ten puzzles, three minutes each, and the whole ₩50,000,000 rides on all ten.
      </p>

      <h2>One puzzle</h2>
      <ul className="rb-list">
        <li>An outline is shown on the board and the pieces you need sit on the tray.</li>
        <li>Fill the outline exactly, using every piece once. Pieces may be rotated and flipped, but never overlap or stick out of the outline.</li>
        <li>Each puzzle has a three-minute clock. The moment the shape is filled the clock stops, so quicker solves bank more time.</li>
        <li>Run out of time on any one puzzle and the prize match is lost on the spot.</li>
      </ul>

      <h2>The roundabout</h2>
      <p>
        Players sit in the order they joined. Only the player whose turn it is can touch the board. The turn passes to
        the next seat every few seconds: 6 seconds is the show’s pace; the host can slow it down for a table playing
        over the internet. In the last 1.5 seconds of every turn the table is out of reach — nothing can be placed or
        lifted.
      </p>
      <p className="rb-small">Playing solo? No turns, no out-of-reach window, just the three-minute clock.</p>

      <h2>Placing a piece</h2>
      <ol className="rb-list">
        <li>Tap a piece on the tray to pick it up. The dotted cell on its card is its anchor.</li>
        <li>Use Rotate and Flip until it matches what you need. Small rings light up on every cell where the piece fits in its current shape.</li>
        <li>Tap the cell where the anchor should land. If it fits, it stays.</li>
        <li>Tap a placed piece to lift it back onto the tray, then try again.</li>
      </ol>

      <h2>Scoring</h2>
      <ul className="rb-list">
        <li>
          <b>The prize.</b> Clear all ten puzzles as a table and ₩50,000,000 goes into the prize pot. Fail one and nothing is added.
        </li>
        <li>
          <b>Time banked.</b> Your score is the time left on the clock added up over the ten puzzles. More is better.
        </li>
        <li>
          <b>Pieces.</b> The player whose turn it was when the shape filled is credited with that puzzle. Two puzzles
          solved earns 1 piece; every solve after that earns one more.
        </li>
      </ul>

      <h2>Ways to play</h2>
      <p>
        <b>Online.</b> Everyone plays on their own phone. Turns rotate automatically from seat to seat. A seat that
        drops out is skipped until they come back. The host’s phone runs the table, so keep that tab open.
      </p>
      <p>
        <b>On one phone.</b> The phone is the table: it is passed to the next player when the turn changes. The puzzle
        clock pauses while the phone travels, and the next player’s turn starts when they tap “Start my turn”. To play
        alone, pick one seat and there are no turns at all.
      </p>
      <p className="rb-small">
        A <b>quick match</b> is five puzzles with no prize on the line — handy for learning the pieces. The <b>show
        match</b> is the full ten for ₩50,000,000.
      </p>
    </div>
  );
}

function DayOneRules() {
  return (
    <div className="rb-content">
      <h2>Day 1 in the show</h2>
      <p>
        Twelve players. Seven days. Everyone starts with one piece. Each day has a <b>main match</b> for everyone: the
        players who finish with the fewest pieces are sent to prison. Back in the living quarters, the rest play a{' '}
        <b>prize match</b> that only adds money to the pot if they all succeed together.
      </p>
      <p>
        On Day 1 the main match was the <b>Virus Game</b> and the prize match was the <b>Cooperative Puzzle</b>, played
        for ₩50,000,000. Nobody was eliminated on Day 1. Both games are on this table.
      </p>

      <h2>How this table adapts them</h2>
      <ul className="rb-list">
        <li><b>Virus Game, smaller tables.</b> The show’s twelve roles are the model. With fewer players, citizens are
          trimmed first (never below two) and an 8-player table uses one researcher. Everything else is unchanged.</li>
        <li><b>Virus Game, one move per round.</b> A player uses at most one ability per round, plus their one-time
          infection test. Actions are chosen privately during the round and resolve together when it ends. Terrorists
          and researchers see each other’s current pick so a team can coordinate without whispering.</li>
        <li><b>Virus Game, timing.</b> The host picks the round length (5, 10, 15 or 30 minutes; the show used 30) and
          can end a round early once everyone has had their say.</li>
        <li><b>Cooperative Puzzle, puzzles.</b> Shapes are generated for this table on a 6×6 board, getting bigger as the
          match goes on. Every puzzle is guaranteed to be solvable.</li>
        <li><b>Cooperative Puzzle, the table.</b> Six seconds per seat is the show’s pace; slower turns are offered
          online. In one-phone play the puzzle clock pauses between turns while the phone is handed over. A quick
          five-puzzle match is offered alongside the ten-puzzle show match.</li>
      </ul>

      <h2>Sources</h2>
      <p>
        The rules follow the{' '}
        <a
          href="https://en.namu.wiki/w/%EB%8D%B0%EB%B8%94%EC%8A%A4%20%ED%94%8C%EB%9E%9C(%EC%8B%9C%EC%A6%8C%201)/1%EC%9D%BC%EC%B0%A8"
          target="_blank"
          rel="noreferrer noopener"
        >
          Day 1 page on namu.wiki
        </a>
        , cross-checked against Wikipedia’s episode summaries and other rule write-ups.
      </p>
      <p className="rb-small">
        This is a fan-made table. It is not affiliated with Netflix, TEO or the show.
      </p>
    </div>
  );
}

export function Rulebook({
  open,
  tab,
  onTab,
  onClose,
}: {
  open: boolean;
  tab: RuleTab;
  onTab: (t: RuleTab) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('is-locked');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('is-locked');
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const tabs: { id: RuleTab; label: string }[] = [
    { id: 'virus', label: 'Virus Game' },
    { id: 'puzzle', label: 'Cooperative Puzzle' },
    { id: 'day1', label: 'Day One & sources' },
  ];

  return (
    <div className="rulebook" role="dialog" aria-modal="true" aria-label="Rulebook">
      <div className="rulebook-inner">
        <div className="rb-bar">
          <button className="iconbtn on-paper" onClick={onClose} aria-label="Close rulebook">
            <IconX />
          </button>
          <span className="rb-bar-title">Rulebook</span>
          <span className="rb-bar-spacer" aria-hidden="true" />
        </div>
        <div className="rb-tabs" role="tablist" aria-label="Rulebook sections">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className="rb-tab"
              onClick={() => onTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="rb-body" role="tabpanel">
          <h1 className="rb-title display">
            {tab === 'virus' ? 'The Virus Game' : tab === 'puzzle' ? 'The Cooperative Puzzle' : 'Day One'}
          </h1>
          {tab === 'virus' && <VirusRules />}
          {tab === 'puzzle' && <PuzzleRules />}
          {tab === 'day1' && <DayOneRules />}
        </div>
        <div className="rb-foot">
          <button className="btn btn-ink btn-block" onClick={onClose}>
            Back to the table
          </button>
        </div>
      </div>
    </div>
  );
}
