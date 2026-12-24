import { dayByNumber, gamesOfDay, seasonByNumber, type GameDef, type Slot } from '../catalog';
import { IconArrow, IconBack, IconBook } from '../components/Icons';
import { navigate, goToGame } from '../lib/nav';

function slotStamp(slot: Slot): string {
  if (slot === 'Main match' || slot === 'Final match') return 'stamp-v';
  if (slot === 'Prize match' || slot === 'Mini-game') return 'stamp-b';
  if (slot === 'Hidden stage') return 'stamp-cure';
  return 'stamp-ink';
}

function primaryClass(season: number): string {
  return season === 1 ? 'btn-v' : 'btn-ink';
}

function deviceLabel(g: GameDef): string {
  if (g.modes?.includes('online')) return 'Two on one phone';
  return 'On this phone';
}

function Chapter({ g, onOpenFullRules }: { g: GameDef; onOpenFullRules?: (tab: 'virus' | 'puzzle' | 'day1') => void }) {
  const modes = g.modes || [];
  const prim = primaryClass(g.season);
  return (
    <article className="paper chapter" id={g.id}>
      <header className="chapter-head">
        <span className={`stamp ${slotStamp(g.slot)}`}>{g.slot}</span>
        <span className="chapter-players">
          {g.players}
          {g.meta ? ` · ${g.meta}` : ''}
        </span>
      </header>
      <h2 className="display chapter-title">{g.title}</h2>
      {g.korean && <div className="chapter-kr">{g.korean}</div>}
      <p className="chapter-tag">{g.tagline}</p>
      <p className="chapter-brief">{g.brief}</p>
      <div className="chapter-rules">
        <h3 className="chapter-h">How it plays</h3>
        <ul>
          {g.how.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
        {g.adapted && (
          <p className="chapter-adapted">
            <b>At this table.</b> {g.adapted}
          </p>
        )}
      </div>
      <footer className="chapter-foot">
        {g.playable ? (
          <div className="btn-row chapter-actions">
            {modes.includes('online') && (
              <button className={`btn ${prim}`} onClick={() => goToGame(g, 'host')}>
                Open a room
              </button>
            )}
            {modes.includes('device') && (
              <button className={`btn ${modes.includes('online') ? 'btn-line' : prim}`} onClick={() => goToGame(g, 'device')}>
                {deviceLabel(g)}
              </button>
            )}
            {!modes.includes('online') && modes.includes('solo') && (
              <button className={`btn ${prim}`} onClick={() => goToGame(g, 'solo')}>
                Play
              </button>
            )}
            {(g.playable === 'virus' || g.playable === 'puzzle') && onOpenFullRules && (
              <button className="btn btn-line" onClick={() => onOpenFullRules(g.playable as 'virus' | 'puzzle')}>
                Full rulebook
              </button>
            )}
          </div>
        ) : (
          <p className="chapter-soon">
            <span className="dot" aria-hidden="true" /> Rules only for now — this one is not playable on the table yet.
          </p>
        )}
      </footer>
    </article>
  );
}

export function DayPage({
  season: seasonNumber,
  day: dayNumber,
  onOpenFullRules,
}: {
  season: number;
  day: number;
  onOpenFullRules?: (tab: 'virus' | 'puzzle' | 'day1') => void;
}) {
  const season = seasonByNumber(seasonNumber);
  const day = dayByNumber(seasonNumber, dayNumber);
  if (!season || !day) return null;
  const games = gamesOfDay(seasonNumber, dayNumber);
  const prev = dayNumber > 1 ? dayByNumber(seasonNumber, dayNumber - 1) : null;
  const next = dayNumber < 7 ? dayByNumber(seasonNumber, dayNumber + 1) : null;
  const playable = games.filter((g) => g.playable).length;

  return (
    <div className="page felt-bg">
      <header className="topbar">
        <button className="iconbtn" onClick={() => navigate(`/s${seasonNumber}`)} aria-label={`Back to Season ${seasonNumber}`}>
          <IconBack />
        </button>
        <div className="topbar-mid grow">
          <div className="topbar-title">
            {day.label} · {season.name}
          </div>
          <div className="topbar-sub">
            Season {season.number} · {season.year}
            {day.episode ? ` · ${day.episode}` : ''}
          </div>
        </div>
        <button className="iconbtn" onClick={() => navigate('/about')} aria-label="How this table works">
          <IconBook />
        </button>
      </header>

      <div className="wrap screen-body stack">
        <section className={`paper day-head season-tone-${season.number === 1 ? 'vermilion' : season.number === 2 ? 'brass' : 'cure'}`}>
          <div className="day-head-top">
            <span className="stamp stamp-ink">
              Season {season.number} · {day.label}
            </span>
            <span className="day-head-count">
              {games.length} game{games.length === 1 ? '' : 's'}
              {playable > 0 ? ` · ${playable} playable` : ''}
            </span>
          </div>
          <h1 className="display day-head-title">{day.title}</h1>
          <p className="day-head-blurb">{day.blurb}</p>
        </section>

        {games.map((g) => (
          <Chapter key={g.id} g={g} onOpenFullRules={onOpenFullRules} />
        ))}

        <nav className="day-pager" aria-label="Days">
          {prev ? (
            <button className="btn btn-line-felt" onClick={() => navigate(`/s${seasonNumber}/day${prev.day}`)}>
              <IconBack width={17} height={17} />
              {prev.label}
            </button>
          ) : (
            <span />
          )}
          {next ? (
            <button className="btn btn-line-felt" onClick={() => navigate(`/s${seasonNumber}/day${next.day}`)}>
              {next.label}
              <IconArrow width={17} height={17} />
            </button>
          ) : (
            <button className="btn btn-line-felt" onClick={() => navigate(`/s${seasonNumber}`)}>
              All of Season {seasonNumber}
            </button>
          )}
        </nav>
      </div>
    </div>
  );
}
