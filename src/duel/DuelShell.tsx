import { useState } from 'react';
import type { GameDef } from '../catalog';
import { useHostRoom, useJoinRoom } from '../lib/net';
import { cleanName, getSavedName, saveName } from '../lib/util';
import { cn } from '../lib/util';
import { GameTopBar } from '../components/GameTopBar';
import { RoomCode } from '../components/RoomCode';
import { ConnectingScreen, toast } from '../components/ui';
import type { DuelAdapter, DuelViewBase } from './common';

export type DuelIntent = 'host' | 'join' | 'local' | null;

function DuelMenu({
  meta,
  onHost,
  onJoin,
  onLocal,
  onBack,
  onRules,
}: {
  meta: GameDef;
  onHost: () => void;
  onJoin: (code: string) => void;
  onLocal: () => void;
  onBack: () => void;
  onRules: () => void;
}) {
  const [name, setNameState] = useState(getSavedName());
  const [code, setCode] = useState('');
  const setName = (v: string) => {
    setNameState(v);
    saveName(v);
  };
  const needName = () => {
    if (!name.trim()) {
      toast('Add your name first', 'v');
      return false;
    }
    return true;
  };
  return (
    <div className="screen felt-bg">
      <GameTopBar title={meta.title} sub={`${meta.slot} · Season ${meta.season}, Day ${meta.day}`} onBack={onBack} onRules={onRules} />
      <div className="wrap screen-body">
        <section className="paper setup-slip">
          <span className={`stamp ${meta.season === 1 ? 'stamp-v' : 'stamp-b'}`}>{meta.slot}</span>
          <h1 className="display setup-title">{meta.title}</h1>
          <p className="setup-lede">{meta.brief}</p>
          <div className="field">
            <label htmlFor="duel-name">Your name</label>
            <input
              id="duel-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 16))}
              placeholder="What should the table call you?"
              autoComplete="nickname"
              autoCapitalize="words"
              enterKeyHint="done"
              maxLength={16}
            />
          </div>
          <button className="btn btn-ink btn-lg btn-block" onClick={() => needName() && onHost()}>
            Open a room
          </button>
          <p className="setup-note">You host. Your rival joins with the code or the link — the board opens the moment they sit down.</p>
          <div className="or-rule" aria-hidden="true">
            <span>or join a duel</span>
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
            />
            <button className="btn btn-ink btn-lg" type="submit" disabled={code.length !== 4}>
              Join
            </button>
          </form>
          <div className="or-rule" aria-hidden="true">
            <span>or share one screen</span>
          </div>
          <button className="btn btn-line btn-block" onClick={() => onLocal()}>
            Two players, one device
          </button>
        </section>
      </div>
    </div>
  );
}

function DuelLobby({
  meta,
  adapterKey,
  view,
  code,
  waitingLine,
  onBack,
  onRules,
}: {
  meta: GameDef;
  adapterKey: string;
  view: DuelViewBase;
  code: string;
  waitingLine: string;
  onBack: () => void;
  onRules: () => void;
}) {
  return (
    <div className="screen felt-bg">
      <GameTopBar title={meta.title} sub={`Lobby · room ${code}`} onBack={onBack} onRules={onRules} />
      <div className="wrap screen-body stack">
        <RoomCode code={code} game={adapterKey} />
        <section className="paper lobby-seats">
          <div className="lobby-head">
            <h2 className="display">The two seats</h2>
            <span className="lobby-count num">
              <b>{view.players.length}</b> / 2
            </span>
          </div>
          <ul className="seat-list">
            {view.players.map((p, i) => (
              <li key={p.id} className="seat-row">
                <span className="seat-token display">{i + 1}</span>
                <span className="seat-name">
                  {p.name}
                  {i === 0 ? <span className="tiny-tag">host</span> : null}
                </span>
              </li>
            ))}
            {view.players.length < 2 && (
              <li className="seat-row seat-empty">
                <span className="seat-token display">+</span>
                <span className="seat-name muted">Waiting for a rival</span>
              </li>
            )}
          </ul>
          <p className="lobby-hint">{waitingLine}</p>
        </section>
      </div>
    </div>
  );
}

function DuelGame<V extends DuelViewBase>({
  adapter,
  meta,
  view,
  send,
  local,
  onAgain,
  canRematch,
  onBack,
  onRules,
}: {
  adapter: DuelAdapter<unknown, V, unknown>;
  meta: GameDef;
  view: V;
  send: (a: unknown) => void;
  local: boolean;
  onAgain?: () => void;
  canRematch: boolean;
  onBack: () => void;
  onRules: () => void;
}) {
  const Board = adapter.Board as React.ComponentType<{ view: V; send: (a: unknown) => void }>;
  const finished = view.winner !== null || view.draw;
  const youWon = view.you !== null && view.winner === view.you;
  const title = view.draw ? 'A draw.' : `${view.players[view.winner ?? 0]?.name || 'Player'} takes it.`;
  return (
    <div className="screen felt-bg">
      <GameTopBar
        title={meta.title}
        sub={`${meta.slot} · ${view.players.map((p) => p.name).join(' vs ')}`}
        onBack={onBack}
        onRules={onRules}
      />
      <div className="wrap screen-body stack duel-body">
        <section className={cn('duel-bar', !finished && 'live', finished && (youWon ? 'won' : view.you !== null ? 'lost' : ''))} aria-live="polite">
          <div className="duel-headline display">{finished ? (view.draw ? 'A draw.' : `${view.players[view.winner ?? 0]?.name || 'Player'} wins.`) : adapter.headline(view)}</div>
          {!finished && adapter.hint && <p className="duel-hint">{adapter.hint(view)}</p>}
        </section>

        <Board view={view} send={send} />

        {finished && (
          <section className="paper duel-result">
            <span className={`stamp stamp-big ${view.draw ? 'stamp-ink' : youWon ? 'stamp-cure' : 'stamp-v'}`}>
              {view.draw ? 'Drawn' : view.you !== null ? (youWon ? 'You win' : 'You lose') : 'Game over'}
            </span>
            <h4 className="display duel-result-title">{title}</h4>
            {canRematch ? (
              <div className="btn-row" style={{ marginTop: 12 }}>
                {local && onAgain && (
                  <button className="btn btn-ink" onClick={onAgain}>
                    Rematch
                  </button>
                )}
                {!local && (
                  <button className="btn btn-ink" onClick={() => send({ type: 'again' })}>
                    Rematch
                  </button>
                )}
              </div>
            ) : (
              <p className="dock-note">Waiting for the host to start a rematch.</p>
            )}
            <button className="btn btn-line btn-block" style={{ marginTop: 10 }} onClick={onBack}>
              Back to {meta.day === 7 ? 'the final' : `Day ${meta.day}`}
            </button>
          </section>
        )}
      </div>
    </div>
  );
}

/* Online wrappers are tiny components so the room hooks stay unconditional. */

function HostInner({
  adapter,
  meta,
  name,
  onBack,
  onRules,
  onRetry,
}: {
  adapter: DuelAdapter<unknown, DuelViewBase, unknown>;
  meta: GameDef;
  name: string;
  onBack: () => void;
  onRules: () => void;
  onRetry: () => void;
}) {
  const room = useHostRoom(adapter.online, name);
  if (room.status === 'error') return <ConnectingScreen title={meta.title} error={room.error} onHome={onBack} onRetry={onRetry} />;
  if (room.status !== 'open' || !room.view || !room.code) return <ConnectingScreen title={meta.title} label="Setting the table…" onHome={onBack} />;
  const view = room.view;
  if (!view.started) {
    return (
      <DuelLobby
        meta={meta}
        adapterKey={adapter.key}
        view={view}
        code={room.code}
        waitingLine="Share the code or the link. The board opens the moment your rival joins."
        onBack={onBack}
        onRules={onRules}
      />
    );
  }
  return (
    <DuelGame
      adapter={adapter}
      meta={meta}
      view={view}
      send={room.sendAction}
      local={false}
      canRematch={view.isHost}
      onBack={onBack}
      onRules={onRules}
    />
  );
}

function GuestInner({
  adapter,
  meta,
  code,
  name,
  onBack,
  onRules,
}: {
  adapter: DuelAdapter<unknown, DuelViewBase, unknown>;
  meta: GameDef;
  code: string;
  name: string;
  onBack: () => void;
  onRules: () => void;
}) {
  const room = useJoinRoom(adapter.online, code, name);
  if (room.status === 'error' && !room.view) return <ConnectingScreen title={`Joining ${code}`} error={room.error} onHome={onBack} onRetry={room.retry} />;
  if (!room.view) return <ConnectingScreen title={`Joining ${code}`} label={`Looking for the duel ${code}…`} onHome={onBack} />;
  return (
    <>
      {room.status === 'reconnecting' && (
        <div className="reconnect-banner" role="status">
          <span className="pulse-dot" aria-hidden="true" /> Reconnecting to the duel…
        </div>
      )}
      <DuelGame adapter={adapter} meta={meta} view={room.view} send={room.sendAction} local={false} canRematch={false} onBack={onBack} onRules={onRules} />
    </>
  );
}

export function DuelShell<S, V extends DuelViewBase, A2>({
  adapter,
  meta,
  intent,
  initialCode,
  onBack,
  onRules,
}: {
  adapter: DuelAdapter<S, V, A2>;
  meta: GameDef;
  intent: DuelIntent;
  initialCode?: string | null;
  onBack: () => void;
  onRules: () => void;
}) {
  const saved = getSavedName();
  const [name, setNameState] = useState(saved);
  const [code, setCode] = useState(initialCode || '');
  const [nonce, setNonce] = useState(0);
  const [mode, setMode] = useState<'menu' | 'host' | 'join' | 'local'>(() => {
    if (intent === 'host') return 'host';
    if (intent === 'local') return 'local';
    if (intent === 'join' && initialCode && saved.trim()) return 'join';
    return 'menu';
  });
  const [localState, setLocalState] = useState<unknown>(null);
  const [p1, setP1] = useState(saved.trim() || 'Player 1');
  const [p2, setP2] = useState('Player 2');

  const A = adapter as unknown as DuelAdapter<unknown, DuelViewBase, unknown>;
  const setName = (v: string) => {
    setNameState(v);
    saveName(v);
  };

  if (mode === 'menu') {
    return (
      <DuelMenu
        meta={meta}
        onBack={onBack}
        onRules={onRules}
        onHost={() => setMode('host')}
        onJoin={(c) => {
          setCode(c);
          setMode('join');
        }}
        onLocal={() => {
          setLocalState(null);
          setMode('local');
        }}
      />
    );
  }

  if (mode === 'host') {
    return (
      <HostInner key={nonce} adapter={A} meta={meta} name={cleanName(name) || 'Host'} onBack={onBack} onRules={onRules} onRetry={() => setNonce((n) => n + 1)} />
    );
  }

  if (mode === 'join') {
    return <GuestInner key={nonce} adapter={A} meta={meta} code={code} name={cleanName(name)} onBack={onBack} onRules={onRules} />;
  }

  // local hot-seat
  if (localState === null) {
    return (
      <div className="screen felt-bg">
        <GameTopBar title={meta.title} sub="Two players, one device" onBack={() => setMode('menu')} onRules={onRules} />
        <div className="wrap screen-body">
          <section className="paper setup-slip">
            <span className="stamp stamp-ink">One device</span>
            <h1 className="display setup-title">Two players, one device.</h1>
            <p className="setup-lede">Sit side by side and take turns tapping. The board is public — no peeking issues here.</p>
            <div className="field">
              <label htmlFor="p1-name">First player</label>
              <input id="p1-name" className="input" value={p1} onChange={(e) => setP1(e.target.value.slice(0, 16))} maxLength={16} />
            </div>
            <div className="field">
              <label htmlFor="p2-name">Second player</label>
              <input id="p2-name" className="input" value={p2} onChange={(e) => setP2(e.target.value.slice(0, 16))} maxLength={16} />
            </div>
            <button
              className="btn btn-ink btn-lg btn-block"
              style={{ marginTop: 6 }}
              onClick={() => setLocalState(A.local.create(p1.trim() || 'Player 1', p2.trim() || 'Player 2', Date.now()))}
            >
              Start the duel
            </button>
          </section>
        </div>
      </div>
    );
  }

  const state = localState;
  const view = A.local.view(state, Date.now());
  const send = (a: unknown) => setLocalState(A.local.act(state, a, Date.now()));
  const again = () => setLocalState(A.local.again(state, Date.now()));
  return <DuelGame adapter={A} meta={meta} view={view} send={send} local canRematch onAgain={again} onBack={onBack} onRules={onRules} />;
}
