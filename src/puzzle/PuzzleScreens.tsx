import { useEffect, useRef, useState } from 'react';
import {
  MAX_PUZZLE_PLAYERS,
  MIN_PLAYERS_ONLINE,
  PRIZE_SHOW,
  TURN_PRESETS,
  type PuzzleAction,
  type PuzzleView,
} from './engine';
import { cn, fmtClock, fmtWon } from '../lib/util';
import { Dialog, InlineNameEditor, Sheet, toast, useServerClock } from '../components/ui';
import { GameTopBar } from '../components/GameTopBar';
import { ChatSheet, type ChatMessage } from '../components/ChatSheet';
import { RoomCode } from '../components/RoomCode';
import { IconCheck, IconCrown, IconX } from '../components/Icons';
import { PuzzlePlay } from './PuzzlePlay';

/* ------------------------------------------------------------------ */
/* Menu                                                                */
/* ------------------------------------------------------------------ */

export function PuzzleMenu({
  name,
  onName,
  onHost,
  onJoin,
  onSolo,
  onLocal,
  onBack,
  onRulebook,
  initialCode,
}: {
  name: string;
  onName: (v: string) => void;
  onHost: () => void;
  onJoin: (code: string) => void;
  onSolo: () => void;
  onLocal: () => void;
  onBack: () => void;
  onRulebook: () => void;
  initialCode?: string | null;
}) {
  const [code, setCode] = useState((initialCode || '').toUpperCase());
  const nameRef = useRef<HTMLInputElement>(null);
  const needName = () => {
    if (!name.trim()) {
      toast('Add your name first', 'v');
      nameRef.current?.focus();
      return false;
    }
    return true;
  };
  return (
    <div className="screen felt-bg">
      <GameTopBar title="The Cooperative Puzzle" sub="Season 1 · Day 1 · Prize match" onBack={onBack} onRules={onRulebook} />
      <div className="wrap screen-body">
        <section className="paper setup-slip">
          <span className="stamp stamp-b">Prize match</span>
          <h1 className="display setup-title">The Cooperative Puzzle</h1>
          <p className="setup-lede">
            Ten shapes to fill from a tray of pieces while the table turns to the next seat every few seconds. Three
            minutes a puzzle. One timeout and the fifty million won is gone.
          </p>

          <div className="field">
            <label htmlFor="player-name">Your name</label>
            <input
              id="player-name"
              ref={nameRef}
              className="input"
              value={name}
              onChange={(e) => onName(e.target.value.slice(0, 16))}
              placeholder="What should the table call you?"
              autoComplete="nickname"
              autoCapitalize="words"
              enterKeyHint="done"
              maxLength={16}
            />
          </div>

          <div className="btn-row">
            <button className="btn btn-ink btn-lg" onClick={() => needName() && onHost()}>
              Open a room
            </button>
            <button className="btn btn-line btn-lg" onClick={() => onSolo()}>
              Play solo
            </button>
          </div>
          <p className="setup-note">Open a room to play with friends on their own phones. Everyone joins in seat order.</p>

          <div className="or-rule" aria-hidden="true">
            <span>or join a table</span>
          </div>

          <form
            className="join-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!needName()) return;
              if (code.length !== 4) {
                toast('Room codes have four letters', 'v');
                return;
              }
              onJoin(code);
            }}
          >
            <input
              className="input code-input"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
              placeholder="CODE"
              aria-label="Room code"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
            />
            <button className="btn btn-ink btn-lg" type="submit" disabled={code.length !== 4}>
              Join
            </button>
          </form>

          <div className="or-rule" aria-hidden="true">
            <span>or on one device</span>
          </div>

          <button className="btn btn-line btn-block" onClick={() => onLocal()}>
            Pass one phone around
          </button>
          <p className="setup-note">
            Two to ten people share the phone, passing it on as the table turns. Only the player whose turn it is touches
            the board.
          </p>
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lobby                                                               */
/* ------------------------------------------------------------------ */

export function PuzzleLobby({
  view,
  send,
  code,
  onHome,
  onRulebook,
  onKick,
  local,
}: {
  view: PuzzleView;
  send: (a: PuzzleAction) => void;
  code: string;
  onHome: () => void;
  onRulebook: () => void;
  onKick?: (id: string) => void;
  local?: boolean;
}) {
  const [leave, setLeave] = useState(false);
  const [newName, setNewName] = useState('');
  const n = view.players.length;
  const online = view.mode === 'online';
  const needMore = online && n < MIN_PLAYERS_ONLINE;
  const canStart = view.isHost && !needMore && n >= 1 && n <= MAX_PUZZLE_PLAYERS;
  const turns = n > 1 || online;

  const addLocal = () => {
    const nm = newName.trim();
    if (!nm) {
      toast('Type a name for the next seat', 'v');
      return;
    }
    if (view.players.some((p) => p.name.toLowerCase() === nm.toLowerCase())) {
      toast('That name is already at the table', 'v');
      return;
    }
    send({ type: 'addLocal', name: nm });
    setNewName('');
  };

  const turnNote =
    view.settings.turnMs === 6000
      ? 'Six seconds is the show’s pace. Over the internet, 9 or 12 gives everyone room to breathe.'
      : `${view.settings.turnMs / 1000} seconds per seat. The last 1.5 seconds are out of reach while the table turns.`;

  return (
    <div className="screen felt-bg">
      <GameTopBar title="The Cooperative Puzzle" sub={`Lobby · room ${code}`} onBack={() => setLeave(true)} onRules={onRulebook} />
      <div className="wrap screen-body stack">
        {!local && <RoomCode code={code} game="puzzle" />}

        <section className="paper lobby-seats">
          <div className="lobby-head">
            <h2 className="display">Seats at the roundabout</h2>
            <span className="lobby-count num">
              <b>{n}</b> / {MAX_PUZZLE_PLAYERS}
            </span>
          </div>
          <ul className="seat-list">
            {view.players.map((p, i) => (
              <li key={p.id} className={cn('seat-row', p.isMe && 'me')}>
                <span className="seat-token display">{i + 1}</span>
                <span className="seat-name">
                  {p.name}
                  {p.isMe && <em>you</em>}
                  {view.isHost && p.id === view.viewerId && (
                    <span className="tiny-tag">
                      <IconCrown width={13} height={13} /> host
                    </span>
                  )}
                </span>
                {onKick && p.id !== view.viewerId && (
                  <button className="seat-kick" onClick={() => onKick(p.id)} aria-label={`Remove ${p.name} from the table`}>
                    <IconX width={17} height={17} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="lobby-hint">
            {online
              ? needMore
                ? 'The roundabout needs at least two players. Share the code or the link to bring someone in.'
                : n >= MAX_PUZZLE_PLAYERS
                  ? 'Ten seats is the most the roundabout holds.'
                  : 'Seats turn in the order people joined. Late arrivals take the next seat.'
              : n === 1
                ? 'One seat is solo play: no turns, no out-of-reach window, just you and the clock. Add more seats to pass the phone around.'
                : 'Seats turn in the order listed. When the phone reaches the last seat, it comes back to the first.'}
          </p>
        </section>

        {local && (
          <section className="paper host-name-card">
            <InlineNameEditor
              inputId="local-host-name"
              label="Your name (you keep seat 1)"
              value={view.players[0]?.name || 'Host'}
              onCommit={(nm) => {
                if (view.players.some((p, i) => i > 0 && p.name.toLowerCase() === nm.toLowerCase())) {
                  toast('That name is already at the table', 'v');
                  return false;
                }
                send({ type: 'rename', name: nm });
                return true;
              }}
            />
          </section>
        )}

        {local && n < MAX_PUZZLE_PLAYERS && (
          <form
            className="paper add-seat"
            onSubmit={(e) => {
              e.preventDefault();
              addLocal();
            }}
          >
            <label className="field-label" htmlFor="add-seat-name">
              Add the next player
            </label>
            <div className="join-row">
              <input
                id="add-seat-name"
                className="input"
                value={newName}
                onChange={(e) => setNewName(e.target.value.slice(0, 16))}
                placeholder="Name"
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="done"
                maxLength={16}
              />
              <button className="btn btn-ink" type="submit">
                Add seat
              </button>
            </div>
          </form>
        )}

        <section className="paper">
          <h3 className="card-title">The match</h3>
          <div className="seg-row">
            <button
              className={cn('seg-opt', view.settings.totalPuzzles === 10 && 'on')}
              disabled={!view.isHost}
              onClick={() => send({ type: 'setTotal', total: 10 })}
            >
              <b>Show match</b>
              <span>10 puzzles, {fmtWon(PRIZE_SHOW)}</span>
            </button>
            <button
              className={cn('seg-opt', view.settings.totalPuzzles === 5 && 'on')}
              disabled={!view.isHost}
              onClick={() => send({ type: 'setTotal', total: 5 })}
            >
              <b>Quick match</b>
              <span>5 puzzles, no prize</span>
            </button>
          </div>
          <p className="card-note">
            {view.settings.totalPuzzles === 10
              ? 'All ten shapes must be filled to add ₩50,000,000 to the prize pot. Every puzzle gives you 3:00.'
              : 'A shorter run for learning the pieces. Each puzzle still gives you 3:00.'}
          </p>

          {turns ? (
            <>
              <h3 className="card-title" style={{ marginTop: 18 }}>
                Turn speed
              </h3>
              {view.isHost ? (
                <div className="chip-row" role="group" aria-label="Turn speed">
                  {TURN_PRESETS.map((ms) => (
                    <button
                      key={ms}
                      className={cn('pick-chip', view.settings.turnMs === ms && 'on')}
                      aria-pressed={view.settings.turnMs === ms}
                      onClick={() => send({ type: 'setTurnMs', turnMs: ms })}
                    >
                      {ms / 1000} seconds
                    </button>
                  ))}
                </div>
              ) : (
                <p className="card-note">
                  <b>{view.settings.turnMs / 1000} seconds</b> per seat.
                </p>
              )}
              <p className="card-note">{turnNote}</p>
            </>
          ) : (
            <p className="card-note">Solo play has no turns. Fill each shape at your own pace inside its three minutes.</p>
          )}
        </section>
      </div>

      {view.isHost ? (
        <div className="cta-dock dock-block">
          <div className="wrap">
            <button className="btn btn-ink btn-lg btn-block" disabled={!canStart} onClick={() => send({ type: 'start' })}>
              {local && n === 1 ? 'Start solo practice' : 'Start the match'}
            </button>
            {needMore && <p className="dock-note">Waiting for at least one more player to take a seat.</p>}
          </div>
        </div>
      ) : (
        <p className="dock-note waiting-note">
          <span className="pulse-dot" aria-hidden="true" /> Waiting for the host to start the match.
        </p>
      )}

      <Dialog
        open={leave}
        title="Leave the table?"
        onClose={() => setLeave(false)}
        actions={
          <>
            <button className="btn btn-line" onClick={() => setLeave(false)}>
              Stay
            </button>
            <button className="btn btn-ink" onClick={onHome}>
              Leave
            </button>
          </>
        }
      >
        <p>
          {view.isHost && !local
            ? 'This room closes for everyone. The table dissolves.'
            : 'Your seat will be given up.'}
        </p>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Game (online; local reuses it with onResume)                        */
/* ------------------------------------------------------------------ */

export function PuzzleGame({
  view,
  send,
  onHome,
  onRulebook,
  onResume,
  local,
  code,
}: {
  view: PuzzleView;
  send: (a: PuzzleAction) => void;
  onHome: () => void;
  onRulebook: () => void;
  onResume?: () => void;
  local?: boolean;
  code?: string;
}) {
  const { now } = useServerClock(view.now, 100);
  const [leave, setLeave] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const lastChat = useRef(view.chat.length);

  useEffect(() => {
    const n = view.chat.length;
    if (n > lastChat.current && !chatOpen) {
      const added = view.chat.slice(lastChat.current).filter((m) => m.from !== view.viewerId).length;
      if (added > 0) setUnread((u) => u + added);
    }
    lastChat.current = n;
  }, [view.chat.length, chatOpen, view.viewerId]);

  const messages: ChatMessage[] = view.chat;

  return (
    <div className="screen felt-bg pz-screen">
      <GameTopBar
        title={`Puzzle ${view.puzzleIndex + 1} of ${view.totalPuzzles}`}
        sub={local ? 'The Cooperative Puzzle · one phone' : `The Cooperative Puzzle · room ${code || view.code}`}
        onBack={() => setLeave(true)}
        onRules={onRulebook}
        onChat={local ? undefined : () => { setChatOpen(true); setUnread(0); }}
        unread={unread}
      />
      <div className="wrap pz-wrap">
        <PuzzlePlay view={view} now={now} send={send} onResume={onResume} />
      </div>

      {!local && (
        <ChatSheet
          open={chatOpen}
          onClose={() => setChatOpen(false)}
          messages={messages}
          meId={view.viewerId}
          onSend={(text) => send({ type: 'chat', text })}
          canSend={!!view.me}
          note={view.me ? '' : 'You’re watching this table, so you can’t join the talk.'}
          sub="For planning out loud when you can’t hear each other."
        />
      )}

      <Dialog
        open={leave}
        title="Leave the table?"
        onClose={() => setLeave(false)}
        actions={
          <>
            <button className="btn btn-line" onClick={() => setLeave(false)}>
              Stay
            </button>
            <button className="btn btn-ink" onClick={onHome}>
              Leave
            </button>
          </>
        }
      >
        <p>
          {local
            ? 'This match will be lost.'
            : view.isHost
              ? 'You are hosting. Leaving closes the room for everyone.'
              : 'Your seat stays in the rotation as away. You can come back with the same link.'}
        </p>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Results                                                             */
/* ------------------------------------------------------------------ */

export function PuzzleEnd({
  view,
  send,
  onHome,
  onRulebook,
}: {
  view: PuzzleView;
  send: (a: PuzzleAction) => void;
  onHome: () => void;
  onRulebook: () => void;
}) {
  const r = view.results;
  if (!r) return null;
  const full = r.prize > 0;
  const stamp = r.success ? (full ? 'stamp-b' : 'stamp-cure') : 'stamp-v';
  const stampText = r.success ? (full ? 'Prize secured' : 'Quick match cleared') : 'Out of time';
  const title = r.success ? (full ? 'Fifty million won.' : 'Quick match cleared.') : 'The prize slipped away.';
  const reason = r.success
    ? full
      ? 'Every one of the ten puzzles was filled. ₩50,000,000 goes into the prize pot.'
      : 'All five shapes were filled. A quick match carries no prize, only pieces.'
    : `Puzzle ${r.failedAt} of ${view.totalPuzzles} ran out of time. With one puzzle missed, no money is added to the pot.`;
  const seats = r.seats.slice().sort((a, b) => b.pieces - a.pieces || b.solved - a.solved || a.seat - b.seat);
  const maxBar = view.settings.puzzleMs;
  const solvedCount = r.puzzleTimes.length;

  return (
    <div className="screen felt-bg">
      <GameTopBar title="The result" sub="The Cooperative Puzzle" onBack={onHome} onRules={onRulebook} />
      <div className="wrap screen-body stack">
        <section className={`paper verdict verdict-${r.success ? 'citizens' : 'terrorists'}`}>
          <span className={`stamp stamp-big ${stamp}`}>{stampText}</span>
          <h1 className="display verdict-title">{title}</h1>
          <p className="verdict-reason">{reason}</p>
          {full && (
            <div className="prize-plate">
              <span className="prize-label">Added to the prize pot</span>
              <b className="display num">₩50,000,000</b>
            </div>
          )}
        </section>

        <section className="paper">
          <div className="row-between">
            <h3 className="card-title">Time banked</h3>
            <span className="muted num">{solvedCount} of {view.totalPuzzles} solved</span>
          </div>
          <div className="bank-row">
            <b className="display num">{fmtClock(r.totalTimeLeftMs)}</b>
            <span>left on the clocks, added up</span>
          </div>
          <div className="bars" aria-hidden="true">
            {Array.from({ length: view.totalPuzzles }, (_, i) => {
              const t = r.puzzleTimes[i];
              const failed = !r.success && r.failedAt === i + 1;
              const px = t !== undefined ? 8 + Math.round((t / maxBar) * 64) : failed ? 6 : 0;
              return (
                <div className="bar-col" key={i}>
                  <div className={cn('bar', t !== undefined && 'done', failed && 'fail')} style={{ height: `${px}px` }} />
                  <span className="bar-n">{i + 1}</span>
                </div>
              );
            })}
          </div>
          <p className="card-note">Each bar is the time left on that puzzle when the shape was filled. Taller is better.</p>
        </section>

        <section className="paper">
          <div className="row-between">
            <h3 className="card-title">Pieces earned</h3>
            <span className="muted">second solve earns 1, each later solve one more</span>
          </div>
          <ol className="pay-list">
            {seats.map((s, i) => (
              <li key={s.id} className={cn('pay-row', s.id === view.viewerId && 'me')}>
                <span className="pay-rank num">{i + 1}</span>
                <div className="pay-main">
                  <div className="pay-name">
                    {s.name}
                    {s.id === view.viewerId && <em>you</em>}
                  </div>
                  <div className="pay-meta">
                    <span>
                      Seat {s.seat + 1}, {s.solved} puzzle{s.solved === 1 ? '' : 's'} filled
                    </span>
                  </div>
                </div>
                <div className={cn('pay-pieces', s.pieces === 0 && 'zero')}>
                  <b className="display num">{s.pieces}</b>
                  <span>pieces</span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {view.isHost ? (
          <div className="stack-sm">
            <button className="btn btn-ink btn-lg btn-block" onClick={() => send({ type: 'again' })}>
              Play again at the same table
            </button>
            <button className="btn btn-line-felt btn-block" onClick={onHome}>
              Back to the front door
            </button>
          </div>
        ) : (
          <div className="stack-sm">
            <p className="dock-note waiting-note">
              <span className="pulse-dot" aria-hidden="true" /> The host can set up another match at this table.
            </p>
            <button className="btn btn-line-felt btn-block" onClick={onHome}>
              Leave the table
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
