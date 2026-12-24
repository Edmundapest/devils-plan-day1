import { useEffect, useState } from 'react';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  actVirus,
  createLocalVirus,
  makeVirusView,
  tickVirus,
  type VState,
  type VirusAction,
  type VirusView,
} from './engine';
import {
  LobbySeats,
  ReportSlip,
  RoleCard,
  Roster,
  RoundLength,
  SeatCard,
  VirusEnd,
  VirusStrip,
} from './VirusScreens';
import { ROLE_INFO } from './roles';
import { cn } from '../lib/util';
import { Dialog, InlineNameEditor, PrivacyGate, Sheet, toast, useServerClock } from '../components/ui';
import { GameTopBar } from '../components/GameTopBar';
import { IconCheck, IconLock } from '../components/Icons';

const CTX = { code: 'LOCAL', game: 'virus' as const };

/* ------------------------------------------------------------------ */
/* Lobby                                                               */
/* ------------------------------------------------------------------ */

function LocalLobby({
  state,
  send,
  onHome,
  onRulebook,
}: {
  state: VState;
  send: (a: VirusAction) => void;
  onHome: () => void;
  onRulebook: () => void;
}) {
  const hostView = makeVirusView(state, state.hostId, CTX);
  const [newName, setNewName] = useState('');
  const [leave, setLeave] = useState(false);
  const n = state.players.length;
  const canStart = n >= MIN_PLAYERS && n <= MAX_PLAYERS;

  const addSeat = () => {
    const nm = newName.trim();
    if (!nm) {
      toast('Type a name for the next seat', 'v');
      return;
    }
    if (state.players.some((p) => p.name.toLowerCase() === nm.toLowerCase())) {
      toast('That name is already at the table', 'v');
      return;
    }
    send({ type: 'addLocal', name: nm });
    setNewName('');
  };

  return (
    <div className="screen felt-bg">
      <GameTopBar title="The Virus Game" sub="On one phone" onBack={() => setLeave(true)} onRules={onRulebook} />
      <div className="wrap screen-body stack">
        <section className="paper setup-slip">
          <span className="stamp stamp-v">Main match</span>
          <h1 className="display setup-title">One phone, one table.</h1>
          <p className="setup-lede">
            Add 8 to 12 seats in the order people sit. The phone gets passed for secret roles and secret moves — hold to
            reveal, hide, pass on.
          </p>
        </section>

        <LobbySeats view={hostView} onKick={(id) => send({ type: 'kick', id })} local />

        <section className="paper host-name-card">
          <InlineNameEditor
            inputId="local-host-name"
            label="Your name (you keep seat 1)"
            value={state.players[0]?.name || 'Host'}
            onCommit={(nm) => {
              if (state.players.some((p, i) => i > 0 && p.name.toLowerCase() === nm.toLowerCase())) {
                toast('That name is already at the table', 'v');
                return false;
              }
              send({ type: 'rename', name: nm });
              return true;
            }}
          />
        </section>

        {n < MAX_PLAYERS && (
          <form
            className="paper add-seat"
            onSubmit={(e) => {
              e.preventDefault();
              addSeat();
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

        <RoundLength view={hostView} send={send} />
      </div>

      <div className="cta-dock dock-block">
        <div className="wrap">
          <button className="btn btn-v btn-lg btn-block" disabled={!canStart} onClick={() => send({ type: 'start' })}>
            Deal the roles
          </button>
          {!canStart && <p className="dock-note">{MIN_PLAYERS - n} more seat{MIN_PLAYERS - n === 1 ? '' : 's'} needed before the deal.</p>}
        </div>
      </div>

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
        <p>This clears the seats you have set up.</p>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reveal (pass the phone)                                             */
/* ------------------------------------------------------------------ */

function LocalReveal({
  state,
  act,
  onHome,
  onRulebook,
}: {
  state: VState;
  act: (playerId: string, a: VirusAction) => void;
  onHome: () => void;
  onRulebook: () => void;
}) {
  const [gateId, setGateId] = useState<string | null>(null);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [leave, setLeave] = useState(false);

  const pubView = makeVirusView(state, null, CTX);
  const next = state.players.find((p) => !p.ready);
  const seen = state.players.filter((p) => p.ready).length;

  if (gateId) {
    const p = state.players.find((x) => x.id === gateId)!;
    return (
      <PrivacyGate
        name={p.name}
        confirmLabel={`I’m ${p.name}, show my role`}
        hint={`Everyone else, look away. The next screen shows ${p.name}’s role and secret number.`}
        onConfirm={() => {
          setViewerId(gateId);
          setGateId(null);
          setRevealed(false);
        }}
        onCancel={() => setGateId(null)}
      />
    );
  }

  if (viewerId) {
    const view = makeVirusView(state, viewerId, CTX);
    const me = view.me!;
    const hide = () => {
      setViewerId(null);
      setRevealed(false);
    };
    return (
      <div className="screen felt-bg">
        <GameTopBar title={`${me.name}’s seat`} sub="Private · only you should be looking" onBack={hide} onRules={onRulebook} />
        <div className="wrap screen-body stack">
          <RoleCard
            me={me}
            revealed={revealed}
            onReveal={() => setRevealed(true)}
            note={`Only ${me.name} should be looking. Everyone else, look away. Hold the button to turn the card over.`}
          />
        </div>
        <div className="cta-dock dock-block">
          <div className="wrap">
            <button
              className="btn btn-v btn-lg btn-block"
              disabled={!revealed}
              onClick={() => {
                act(me.id, { type: 'ready' });
                setViewerId(null);
                setRevealed(false);
              }}
            >
              I’m ready, hide my role
            </button>
            {!revealed && <p className="dock-note">Hold the card button first to see your role.</p>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="screen felt-bg">
      <GameTopBar title="Deal the roles" sub="On one phone · pass it around" onBack={() => setLeave(true)} onRules={onRulebook} />
      <div className="wrap screen-body stack">
        <section className="paper reveal-hand">
          {next ? (
            <>
              <span className="stamp stamp-ink">Hand over the phone</span>
              <h1 className="display card-title-big">{next.name}, your role is next.</h1>
              <p className="card-note">
                Tap below and hand the phone to {next.name}. Everyone else, look away while the role card is open. The
                phone comes back here when {next.name} taps “I’m ready”.
              </p>
              <button className="btn btn-v btn-lg btn-block" style={{ marginTop: 16 }} onClick={() => setGateId(next.id)}>
                Pass the phone to {next.name}
              </button>
            </>
          ) : (
            <>
              <h1 className="display card-title-big">Everyone has seen their role.</h1>
              <p className="card-note">Round 1 is starting…</p>
            </>
          )}
        </section>

        <section className="paper">
          <div className="row-between">
            <h3 className="card-title">The table</h3>
            <span className="muted num">
              {seen} of {pubView.players.length} have seen their card
            </span>
          </div>
          <ul className="ready-list">
            {pubView.players.map((p, i) => (
              <li key={p.id} className={cn(p.ready && 'on')}>
                <span className="ready-mark">{p.ready ? <IconCheck width={15} height={15} /> : null}</span>
                <span className="grow">
                  {i + 1}. {p.name}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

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
        <p>This match will be lost for everyone.</p>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Round                                                               */
/* ------------------------------------------------------------------ */

function LocalRoundPublic({
  view,
  onOpenSeat,
  send,
  onLeave,
  onRulebook,
  onHome,
}: {
  view: VirusView;
  onOpenSeat: (id: string) => void;
  send: (a: VirusAction) => void;
  onLeave: () => void;
  onRulebook: () => void;
  onHome: () => void;
}) {
  const { now } = useServerClock(view.now, 200);
  const [picker, setPicker] = useState(false);
  const [endRound, setEndRound] = useState(false);
  const [abort, setAbort] = useState(false);
  const [leave, setLeave] = useState(false);
  const alive = view.players.filter((p) => p.alive);

  return (
    <div className="screen felt-bg">
      <GameTopBar title={`Round ${view.round}`} sub="The Virus Game · one phone" onBack={() => setLeave(true)} onRules={onRulebook} />
      <div className="wrap screen-body stack">
        <VirusStrip view={view} now={now} showEndRound onEndRound={() => setEndRound(true)} />
        <ReportSlip view={view} />
        <Roster view={view} />
        <button className="btn btn-quiet danger-quiet" onClick={() => setAbort(true)}>
          End the whole match
        </button>
      </div>

      <div className="cta-dock dock-block">
        <div className="wrap">
          <button className="btn btn-brass btn-lg btn-block" onClick={() => setPicker(true)} disabled={alive.length === 0}>
            <IconLock width={18} height={18} />
            Open my seat
          </button>
          <p className="dock-note">Tap your name, make your move, then hide it and pass the phone on.</p>
        </div>
      </div>

      <Sheet
        open={picker}
        onClose={() => setPicker(false)}
        title="Who is holding the phone?"
        sub="The next screen is private. Only open your own seat."
      >
        <div className="target-list">
          {alive.map((p) => (
            <button
              key={p.id}
              className="target-row"
              onClick={() => {
                setPicker(false);
                onOpenSeat(p.id);
              }}
            >
              <span className="target-name">{p.name}</span>
              <span className="chip chip-sm">open seat</span>
            </button>
          ))}
        </div>
      </Sheet>

      <Dialog
        open={endRound}
        title={`End round ${view.round} now?`}
        onClose={() => setEndRound(false)}
        actions={
          <>
            <button className="btn btn-line" onClick={() => setEndRound(false)}>
              Keep playing
            </button>
            <button
              className="btn btn-v"
              onClick={() => {
                send({ type: 'endRound' });
                setEndRound(false);
              }}
            >
              End round
            </button>
          </>
        }
      >
        <p>Everything chosen this round resolves straight away and the next round opens. Make sure everyone who wanted to act has had the phone.</p>
      </Dialog>

      <Dialog
        open={abort}
        title="End the whole match?"
        onClose={() => setAbort(false)}
        actions={
          <>
            <button className="btn btn-line" onClick={() => setAbort(false)}>
              Keep playing
            </button>
            <button
              className="btn btn-ink"
              onClick={() => {
                send({ type: 'abort' });
                setAbort(false);
              }}
            >
              End match
            </button>
          </>
        }
      >
        <p>The roles are revealed and no one earns pieces.</p>
      </Dialog>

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
        <p>This match will be lost for everyone at the table.</p>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */

export function VirusLocal({
  name,
  onHome,
  onRulebook,
}: {
  name: string;
  onHome: () => void;
  onRulebook: () => void;
}) {
  const [state, setState] = useState<VState>(() => createLocalVirus(name || 'Host', Date.now()));
  const [holder, setHolder] = useState<string | null>(null);
  const [gateId, setGateId] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setState((s) => tickVirus(s, Date.now())), 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __dpState?: VState }).__dpState = state;
  }, [state]);

  useEffect(() => {
    setHolder((h) => {
      if (!h) return null;
      const p = state.players.find((x) => x.id === h);
      return state.phase === 'round' && p && p.alive ? h : null;
    });
  }, [state.phase, state.round]);

  const now = Date.now();
  const hostSend = (a: VirusAction) => setState((s) => actVirus(s, s.hostId, a, Date.now()));
  const act = (playerId: string, a: VirusAction) => setState((s) => actVirus(s, playerId, a, Date.now()));

  if (state.phase === 'lobby') {
    return <LocalLobby state={state} send={hostSend} onHome={onHome} onRulebook={onRulebook} />;
  }

  if (state.phase === 'reveal') {
    return <LocalReveal state={state} act={act} onHome={onHome} onRulebook={onRulebook} />;
  }

  if (state.phase === 'ended') {
    const pubView = makeVirusView(state, null, CTX, now);
    return <VirusEnd view={pubView} send={hostSend} onHome={onHome} onRulebook={onRulebook} local />;
  }

  // round (or ended handled above)
  if (gateId) {
    const p = state.players.find((x) => x.id === gateId)!;
    return (
      <PrivacyGate
        name={p.name}
        confirmLabel={`I’m ${p.name}, open my seat`}
        hint={`Everyone else, look away. The next screen shows ${p.name}’s role, secret number and moves.`}
        onConfirm={() => {
          setHolder(gateId);
          setGateId(null);
        }}
        onCancel={() => setGateId(null)}
      />
    );
  }

  if (holder) {
    const view = makeVirusView(state, holder, CTX, now);
    const me = view.me;
    if (me) {
      const info = ROLE_INFO[me.role];
      return (
        <div className="screen felt-bg">
          <GameTopBar
            title={`${me.name}’s seat`}
            sub="Private · only you should be looking"
            onBack={() => setHolder(null)}
            onRules={onRulebook}
          />
          <div className="wrap screen-body stack">
            <SeatCard key={holder + ':' + state.round} view={view} send={(a) => act(holder, a)} />
            <p className={cn('priv-note', info.accent)}>
              <IconLock width={16} height={16} /> Your move is saved on this phone. Nobody sees it until the round resolves.
            </p>
          </div>
          <div className="cta-dock dock-block">
            <div className="wrap">
              <button className="btn btn-brass btn-lg btn-block" onClick={() => setHolder(null)}>
                Done, hide and pass the phone
              </button>
            </div>
          </div>
        </div>
      );
    }
  }

  const pubView = makeVirusView(state, null, CTX, now);
  return (
    <LocalRoundPublic
      view={pubView}
      onOpenSeat={(id) => setGateId(id)}
      send={hostSend}
      onLeave={onHome}
      onRulebook={onRulebook}
      onHome={onHome}
    />
  );
}
