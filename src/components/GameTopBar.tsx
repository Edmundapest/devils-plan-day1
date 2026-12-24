import { IconBack, IconBook, IconChat } from './Icons';
import { UnreadDot } from './ChatSheet';

export function GameTopBar({
  title,
  sub,
  onBack,
  onRules,
  onChat,
  unread = 0,
}: {
  title: string;
  sub?: string;
  onBack: () => void;
  onRules: () => void;
  onChat?: () => void;
  unread?: number;
}) {
  return (
    <header className="topbar">
      <button className="iconbtn" onClick={onBack} aria-label="Back">
        <IconBack />
      </button>
      <div className="topbar-mid grow">
        <div className="topbar-title">{title}</div>
        {sub && <div className="topbar-sub">{sub}</div>}
      </div>
      {onChat && (
        <button className="iconbtn" onClick={onChat} aria-label="Table talk">
          <IconChat />
          <UnreadDot count={unread} />
        </button>
      )}
      <button className="iconbtn" onClick={onRules} aria-label="Open the rulebook">
        <IconBook />
      </button>
    </header>
  );
}
