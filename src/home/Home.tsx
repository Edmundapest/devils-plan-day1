import { TableScene } from './TableScene';
import { IconBook, IconArrow } from '../components/Icons';

export type PlayMode = 'host' | 'local';

interface HomeProps {
  onPlay: (game: 'virus' | 'puzzle', mode: PlayMode) => void;
  onRulebook: (tab?: 'virus' | 'puzzle' | 'day1') => void;
}

function VirusVignette() {
  const dots = Array.from({ length: 12 }, (_, i) => {
    const a = ((-90 + i * 30) * Math.PI) / 180;
    const x = 32 + 23 * Math.cos(a);
    const y = 32 + 23 * Math.sin(a);
    const hot = i === 9;
    const next = i === 8 || i === 10;
    return (
      <g key={i}>
        {next && <circle cx={x} cy={y} r="6.2" fill="none" stroke="#C6411D" strokeWidth="1.3" strokeDasharray="2.4 2.4" />}
        <circle cx={x} cy={y} r="4.4" fill={hot ? '#EA5A36' : 'none'} stroke={hot ? '#7A2410' : '#15201B'} strokeWidth="1.6" />
      </g>
    );
  });
  return (
    <svg className="invite-vignette" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      {dots}
    </svg>
  );
}

function PuzzleVignette() {
  const c = 11;
  const x0 = 4;
  const y0 = 9;
  return (
    <svg className="invite-vignette" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      <g transform="rotate(6 32 32)">
        <rect x={x0} y={y0} width={c - 1.5} height={c - 1.5} rx="2" fill="#EA5A36" stroke="rgba(0,0,0,.3)" strokeWidth="1" />
        <rect x={x0 + c} y={y0} width={c - 1.5} height={c - 1.5} rx="2" fill="#EA5A36" stroke="rgba(0,0,0,.3)" strokeWidth="1" />
        <rect x={x0 + c} y={y0 + c} width={c - 1.5} height={c - 1.5} rx="2" fill="#EA5A36" stroke="rgba(0,0,0,.3)" strokeWidth="1" />
        <rect x={x0 + 2 * c} y={y0} width={c - 1.5} height={c - 1.5} rx="2" fill="#3F9488" stroke="rgba(0,0,0,.3)" strokeWidth="1" />
        <rect x={x0 + 2 * c} y={y0 + c} width={c - 1.5} height={c - 1.5} rx="2" fill="#3F9488" stroke="rgba(0,0,0,.3)" strokeWidth="1" />
        <rect x={x0 + 3 * c} y={y0} width={c - 1.5} height={c - 1.5} rx="2" fill="#3F9488" stroke="rgba(0,0,0,.3)" strokeWidth="1" />
        <rect x={x0 + 3 * c} y={y0 + c} width={c - 1.5} height={c - 1.5} rx="2" fill="#3F9488" stroke="rgba(0,0,0,.3)" strokeWidth="1" />
        <rect x={x0 + c} y={y0 + 2 * c} width={c - 1.5} height={c - 1.5} rx="2" fill="none" stroke="#15201B" strokeWidth="1.4" strokeDasharray="2.6 2.4" />
        <rect x={x0 + 2 * c} y={y0 + 2 * c} width={c - 1.5} height={c - 1.5} rx="2" fill="none" stroke="#15201B" strokeWidth="1.4" strokeDasharray="2.6 2.4" />
        <rect x={x0} y={y0 + 2 * c} width={c - 1.5} height={c - 1.5} rx="2" fill="#E2B04A" stroke="rgba(0,0,0,.3)" strokeWidth="1" />
      </g>
    </svg>
  );
}

function InviteCard({
  tone,
  stamp,
  title,
  blurb,
  facts,
  primaryLabel,
  onPrimary,
  onLocal,
  onRules,
  vignette,
}: {
  tone: 'virus' | 'puzzle';
  stamp: string;
  title: string;
  blurb: string;
  facts: string[];
  primaryLabel: string;
  onPrimary: () => void;
  onLocal: () => void;
  onRules: () => void;
  vignette: React.ReactNode;
}) {
  return (
    <article className={`invite invite-${tone} paper paper-edge`}>
      <div className="invite-top">
        <span className={`stamp ${tone === 'virus' ? 'stamp-v' : 'stamp-b'}`}>{stamp}</span>
        {vignette}
      </div>
      <h2 className="invite-title display">{title}</h2>
      <p className="invite-blurb">{blurb}</p>
      <div className="invite-facts">
        {facts.map((f) => (
          <span className="chip" key={f}>
            {f}
          </span>
        ))}
      </div>
      <div className="invite-actions">
        <button className={`btn ${tone === 'virus' ? 'btn-v' : 'btn-ink'} btn-block btn-lg`} onClick={onPrimary}>
          {primaryLabel}
        </button>
        <div className="invite-sub-actions">
          <button className="btn btn-line btn-sm" onClick={onLocal}>
            On one phone
          </button>
          <button className="linkish invite-rules" onClick={onRules}>
            Read the rules
          </button>
        </div>
      </div>
    </article>
  );
}

export function Home({ onPlay, onRulebook }: HomeProps) {
  return (
    <div className="home felt-bg">
      <header className="home-top wrap">
        <div className="brand">
          <span className="seal" aria-hidden="true">
            1
          </span>
          <span className="brand-text">
            <span className="brand-title">The Devil’s Plan</span>
            <span className="brand-sub">Day One · the dealer’s table</span>
          </span>
        </div>
        <button className="btn btn-line-felt btn-sm" onClick={() => onRulebook('day1')}>
          <IconBook width={18} height={18} />
          Rulebook
        </button>
      </header>

      <section className="hero wrap">
        <div className="hero-art">
          <TableScene />
        </div>
        <div className="hero-copy">
          <h1 className="display">The table is set.</h1>
          <p>
            Both games from Day 1 of <em>The Devil’s Plan</em>. Play them here on one shared phone, or open a room and
            deal your friends in from theirs.
          </p>
        </div>
      </section>

      <main className="invites wrap">
        <InviteCard
          tone="virus"
          stamp="Main match"
          title="The Virus Game"
          blurb="Hidden roles, secret numbers, and an outbreak that jumps one seat each way every round. Talk, bluff, and stay alive."
          facts={['8–12 players', 'Rounds of 5–30 minutes']}
          primaryLabel="Open a room"
          onPrimary={() => onPlay('virus', 'host')}
          onLocal={() => onPlay('virus', 'local')}
          onRules={() => onRulebook('virus')}
          vignette={<VirusVignette />}
        />
        <InviteCard
          tone="puzzle"
          stamp="Prize match"
          title="The Cooperative Puzzle"
          blurb="Ten shapes to fill from a tray of pieces while the table turns to the next seat. One timeout and the ₩50,000,000 is gone."
          facts={['1–10 players', '10 puzzles, 3:00 each']}
          primaryLabel="Open a room"
          onPrimary={() => onPlay('puzzle', 'host')}
          onLocal={() => onPlay('puzzle', 'local')}
          onRules={() => onRulebook('puzzle')}
          vignette={<PuzzleVignette />}
        />
      </main>

      <section className="dayone wrap">
        <div className="dayone-slip paper">
          <span className="stamp stamp-ink">In the show</span>
          <p>
            Twelve players started with one piece each. By day they played a main match, by night a prize match. On Day
            One that meant the Virus Game, then the Cooperative Puzzle for ₩50,000,000. Everything here follows those
            two games.
          </p>
          <button className="linkish" onClick={() => onRulebook('day1')}>
            Read how Day 1 works
          </button>
        </div>
      </section>

      <footer className="home-foot wrap">
        <p>
          A fan-made table for <em>The Devil’s Plan</em> Season 1, Day 1. Not affiliated with Netflix or TEO. Rules follow
          the{' '}
          <a
            href="https://en.namu.wiki/w/%EB%8D%B0%EB%B8%94%EC%8A%A4%20%ED%94%8C%EB%9E%9C(%EC%8B%9C%EC%A6%8C%201)/1%EC%9D%BC%EC%B0%A8"
            target="_blank"
            rel="noreferrer noopener"
          >
            Day 1 page on namu.wiki
          </a>
          .
        </p>
        <button className="foot-link" onClick={() => onRulebook('day1')}>
          Rulebook <IconArrow width={15} height={15} />
        </button>
      </footer>
    </div>
  );
}
