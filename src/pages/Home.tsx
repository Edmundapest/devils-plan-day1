import { SEASONS, SEASON_TONES, GAMES, gamesOfDay, type SeasonDef, type DayDef } from '../catalog';
import { TableScene } from '../home/TableScene';
import { IconArrow, IconBook } from '../components/Icons';
import { navigate } from '../lib/nav';

function playableCount(season: number, day?: number): number {
  return GAMES.filter((g) => g.season === season && (day === undefined || g.day === day) && g.playable).length;
}

function DayRows({ season, days }: { season: SeasonDef; days: DayDef[] }) {
  return (
    <ul className="day-rows">
      {days.map((d) => {
        const gs = gamesOfDay(d.season, d.day);
        const pc = playableCount(d.season, d.day);
        return (
          <li key={d.day}>
            <button className="day-row" onClick={() => navigate(`/s${d.season}/day${d.day}`)}>
              <span className="day-badge">
                <b className="display">{d.day === 7 ? 'Final' : d.day}</b>
                {d.day !== 7 && <span>Day</span>}
              </span>
              <span className="day-row-main">
                <b>{d.title}</b>
                <span className="day-row-games">
                  {gs.map((g) => g.title).join(' · ')}
                </span>
              </span>
              <span className="day-row-side">
                {pc > 0 && (
                  <span className="play-dot" title={`${pc} playable`}>
                    <i className="dot" aria-hidden="true" />
                    {pc} playable
                  </span>
                )}
                <IconArrow width={18} height={18} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function SeasonCard({ season }: { season: SeasonDef }) {
  const tone = SEASON_TONES[season.number] || 'vermilion';
  const games = GAMES.filter((g) => g.season === season.number).length;
  const pc = playableCount(season.number);
  return (
    <article className={`season-card paper season-tone-${tone}`}>
      <div className="season-head">
        <div className="season-mark">
          <span className="season-mark-label">Season</span>
          <span className="display season-mark-num">{season.number}</span>
        </div>
        <div className="season-head-text">
          <h2 className="display">{season.name}</h2>
          <div className="season-meta">
            {season.year} · {season.tagline}
          </div>
        </div>
        <span className="stamp stamp-ink season-days-stamp">{season.days.length} days</span>
      </div>
      <p className="season-blurb">{season.blurb}</p>
      <DayRows season={season} days={season.days} />
      <div className="season-foot">
        <span className="season-stats">
          {games} entries · {pc} playable now
        </span>
        <button className="btn btn-ink btn-sm" onClick={() => navigate(`/s${season.number}`)}>
          Open season
        </button>
      </div>
    </article>
  );
}

export function Home() {
  return (
    <div className="home felt-bg">
      <header className="home-top wrap">
        <div className="brand">
          <span className="seal" aria-hidden="true">
            1
          </span>
          <span className="brand-text">
            <span className="brand-title">The Devil’s Plan</span>
            <span className="brand-sub">Every season · the dealer’s table</span>
          </span>
        </div>
        <button className="btn btn-line-felt btn-sm" onClick={() => navigate('/about')}>
          <IconBook width={18} height={18} />
          How it works
        </button>
      </header>

      <section className="hero wrap">
        <div className="hero-art">
          <TableScene />
        </div>
        <div className="hero-copy">
          <h1 className="display">Every day. Every season.</h1>
          <p>
            All three seasons of <em>The Devil’s Plan</em>, day by day: what was played and how each game works, with{' '}
            <strong>16 games playable</strong> right here on your phone — with friends online or on one shared device.
          </p>
          <div className="hero-actions">
            <button className="btn btn-v btn-lg" onClick={() => document.getElementById('seasons')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              Pick a season
            </button>
            <button className="btn btn-line-felt btn-lg" onClick={() => navigate('/about')}>
              What’s playable
            </button>
          </div>
        </div>
      </section>

      <main id="seasons" className="wrap seasons-list">
        {SEASONS.map((s) => (
          <SeasonCard key={s.number} season={s} />
        ))}
      </main>

      <section className="wrap dayone">
        <div className="dayone-slip paper">
          <span className="stamp stamp-ink">How it works</span>
          <p>
            Every day has its own page. Each game on it gets a plain-English rules summary; where a fair phone version
            exists, it has a Play button. Online rooms connect phones directly — no accounts, no install — and everything
            also runs on one shared device.
          </p>
          <button className="linkish" onClick={() => navigate('/about')}>
            What’s playable, what’s adapted, and where the rules come from
          </button>
        </div>
      </section>

      <footer className="home-foot wrap">
        <p>
          A fan-made table for <em>The Devil’s Plan</em> (Seasons 1–3). Not affiliated with Netflix or TEO. Rules follow
          namu.wiki’s day pages, Wikipedia’s episode summaries and published rule write-ups.
        </p>
        <button className="foot-link" onClick={() => navigate('/about')}>
          About this table <IconArrow width={15} height={15} />
        </button>
      </footer>
    </div>
  );
}
