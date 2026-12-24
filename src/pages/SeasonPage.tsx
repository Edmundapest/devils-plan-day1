import { seasonByNumber, gamesOfDay, SEASON_TONES } from '../catalog';
import { IconArrow, IconBack, IconBook } from '../components/Icons';
import { navigate } from '../lib/nav';

export function SeasonPage({ season: seasonNumber }: { season: number }) {
  const season = seasonByNumber(seasonNumber);
  if (!season) return null;
  const tone = SEASON_TONES[season.number] || 'vermilion';
  const pc = season.days.reduce((n, d) => n + gamesOfDay(d.season, d.day).filter((g) => g.playable).length, 0);
  const total = season.days.reduce((n, d) => n + gamesOfDay(d.season, d.day).length, 0);
  return (
    <div className="page felt-bg">
      <header className="topbar">
        <button className="iconbtn" onClick={() => navigate('/')} aria-label="All seasons">
          <IconBack />
        </button>
        <div className="topbar-mid grow">
          <div className="topbar-title">Season {season.number}</div>
          <div className="topbar-sub">
            {season.year} · {season.name}
          </div>
        </div>
        <button className="iconbtn" onClick={() => navigate('/about')} aria-label="How this table works">
          <IconBook />
        </button>
      </header>

      <div className="wrap screen-body stack">
        <section className={`paper season-intro season-tone-${tone}`}>
          <div className="season-head">
            <div className="season-mark">
              <span className="season-mark-label">Season</span>
              <span className="display season-mark-num">{season.number}</span>
            </div>
            <div className="season-head-text">
              <span className="stamp stamp-ink">{season.year}</span>
              <h1 className="display">{season.name}</h1>
              <div className="season-meta">{season.tagline}</div>
            </div>
          </div>
          <p className="season-blurb">{season.blurb}</p>
          <div className="season-stats-row">
            <span>{season.days.length} days</span>
            <span>{total} game entries</span>
            <span>{pc} playable now</span>
          </div>
        </section>

        <ul className="day-rows day-rows-lg">
          {season.days.map((d) => {
            const gs = gamesOfDay(d.season, d.day);
            const p = gs.filter((g) => g.playable).length;
            return (
              <li key={d.day}>
                <button className="paper day-ticket" onClick={() => navigate(`/s${d.season}/day${d.day}`)}>
                  <span className="day-ticket-num display">{d.day === 7 ? 'F' : d.day}</span>
                  <span className="day-ticket-main">
                    <span className="day-ticket-top">
                      <b>{d.label}</b>
                      {d.episode && <span className="day-ticket-ep">{d.episode}</span>}
                    </span>
                    <span className="day-ticket-title">{d.title}</span>
                    <span className="day-ticket-games">{gs.map((g) => g.title).join(' · ')}</span>
                    {p > 0 && (
                      <span className="play-dot">
                        <i className="dot" aria-hidden="true" />
                        {p} playable
                      </span>
                    )}
                  </span>
                  <IconArrow width={18} height={18} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
