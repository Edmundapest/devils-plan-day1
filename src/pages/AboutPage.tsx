import { GAMES, SEASONS, gamesOfDay, type GameDef } from '../catalog';
import { IconArrow, IconBack } from '../components/Icons';
import { goToGame, navigate } from '../lib/nav';

function PlayableRow({ g }: { g: GameDef }) {
  const modes = g.modes || [];
  return (
    <li>
      <button className="about-game" onClick={() => navigate(`/s${g.season}/day${g.day}/${g.id}`)}>
        <span className="about-game-main">
          <b>{g.title}</b>
          <span>
            Season {g.season} · Day {g.day} · {g.slot}
            {modes.length ? ` · ${modes.map((m) => (m === 'online' ? 'online' : m === 'device' ? 'one device' : 'solo')).join(', ')}` : ''}
          </span>
        </span>
        <IconArrow width={17} height={17} />
      </button>
    </li>
  );
}

export function AboutPage() {
  const playable = GAMES.filter((g) => g.playable);
  const total = GAMES.length;
  return (
    <div className="page felt-bg">
      <header className="topbar">
        <button className="iconbtn" onClick={() => navigate('/')} aria-label="Back to all seasons">
          <IconBack />
        </button>
        <div className="topbar-mid grow">
          <div className="topbar-title">How this table works</div>
          <div className="topbar-sub">Every season, every day, one page each</div>
        </div>
      </header>

      <div className="wrap screen-body stack about-body">
        <section className="paper about-hero">
          <span className="stamp stamp-v">About</span>
          <h1 className="display about-title">Every day of every season, dealt again.</h1>
          <p className="setup-lede">
            Three seasons of <em>The Devil’s Plan</em> are laid out as {SEASONS.length} seasons × 7 day pages. Every game
            from every day is on its day page with a plain-English rules summary. {total} entries in all, and{' '}
            <b>all {playable.length} of them are playable here</b>.
          </p>
        </section>

        <section className="paper">
          <h2 className="card-title display about-h">Playable right now</h2>
          <ul className="about-games">
            {playable.map((g) => (
              <PlayableRow key={g.id} g={g} />
            ))}
          </ul>
          <p className="card-note">
            Online rooms connect phones directly (web RTC); the host’s tab runs the table. Two-player board games also
            work as “two on one device”, and solo games run on the phone in your hand.
          </p>
        </section>

        <section className="paper">
          <h2 className="card-title display about-h">How faithful are they?</h2>
          <p className="card-note">
            The Virus Game and the Cooperative Puzzle follow the show’s rules closely (scaled tables of 8–11, one move
            per round and generated 6×6 puzzles are the only changes). Games from later days are mostly <b>single-device
            editions</b>: where the show needed a dealer, a room of rivals or a live judge, you play against the house
            or the clock, and where free text was the game (Rules Race, Hidden Word) the game is rebuilt around clear
            choices. Each intro card says what changed. The originals keep their core engine:
          </p>
          <ul className="about-list">
            <li>
              <b>Fragments of Memory</b> and <b>Spot the Difference</b> are solo versions: generated wards and scenes,
              same question structure, same five-change hunt.
            </li>
            <li>
              <b>Word Tower</b> uses real theme word lists with many valid splits; three rounds against a 10-minute
              clock. <b>Scale Game</b> is the show’s seven-seat cooperative weighing, played on one screen.
            </li>
            <li>
              <b>Montage</b> shows generated faces every three seconds, one repeat per round, ten penalties and a missed
              repeat both end the match. <b>Knight’s Tour</b> is the 6×6 → 7×7 → 8×8 run on one 10-minute clock.
            </li>
            <li>
              <b>Equation Pyramid</b> is a solo race version: find every three-tile expression that hits the target.
              <b> Count the Cubes</b>, <b>Count the Rectangles</b>, <b>Blind Gomoku</b> and <b>Loop Fence Puzzle</b> are
              solo challenges built to the show’s briefs.
            </li>
            <li>
              <b>Nine Men’s Morris</b>, <b>Wall Go</b>, <b>Wall Go II</b> and <b>Bagh Chal</b> are full two-player
              implementations of the rules on their day pages, with online rooms and hot-seat play. Rematches alternate
              who starts.
            </li>
            <li>
              <b>Everything else is now playable too.</b> Against the house: Rules Race (clear rule cards instead of free
              text), Secret Number (a deduction case file), Zoo, Laying Grass, Equation High-Low, 4 Player 3 in a Row,
              Crooked Cops (solo pursuit), Remove One, Unknown, Time Auction, Halloween Monster, Sniper Hold’em, Triple
              Dice, Balance Mancala, Doubt and Bet, Big Small, Questions and Truth, Either Or, Heavy 13, Russian
              Roulette, Gem Black Market, Piggy Bank, Auction Bingo, Hidden Word (hand-written clue sets), Hit Stay,
              Gradation, Point Gomoku, Card Janggi, Equation Traffic Light and the exile mini-games. Solo puzzles:
              Hexagon, Montage, The Well, Treasure Island, Mystery Stock Market, Secret Code, Memory Poker, Lay the
              Grass, Piece Puzzle, Symmetrical Puzzle, Tower of Equations, Flags Around the World and Color Link.
            </li>
          </ul>
        </section>

        <section className="paper">
          <h2 className="card-title display about-h">Sources</h2>
          <p className="card-note">
            Day structure, rules and results follow the day pages on <b>namu.wiki</b> (the Day 1 page was the starting
            point for this project), Wikipedia’s season-by-season episode summaries, and published rule write-ups
            (Devil’s Table and others) used as cross-checks. Where sources describe a show format loosely, the summary
            here stays at the level they support.
          </p>
          <p className="card-note">
            This is a fan-made table. It is not affiliated with Netflix, TEO or the show.
          </p>
          <div className="btn-row" style={{ marginTop: 12 }}>
            {SEASONS.map((s) => (
              <button key={s.number} className="btn btn-ink btn-sm" onClick={() => navigate(`/s${s.number}`)}>
                Season {s.number}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
