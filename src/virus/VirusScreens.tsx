import { useEffect, useRef, useState } from 'react';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  ROUND_PRESETS,
  type PendingKind,
  type ResultRow,
  type Role,
  type VMe,
  type VPublicPlayer,
  type VirusAction,
  type VirusView,
  type VState,
} from './engine';
import { ROLE_INFO } from './roles';
import { fmtClock } from '../lib/util';
import { cn } from '../lib/util';
import { Dialog, Sheet, toast, useServerClock } from '../components/ui';
import { GameTopBar } from '../components/GameTopBar';
import { ChatSheet, type ChatMessage } from '../components/ChatSheet';
import { RoomCode } from '../components/RoomCode';
import { IconCheck, IconCrown, IconLock, IconX } from '../components/Icons';

const MOVE_TITLE: Record<PendingKind, string> = {
  none: '',
  virus: 'Release the virus',
  shoot: 'Shoot',
  cure: 'Give the antidote',
  research: 'Run a trial',
  investigate: 'Investigate a player',
};

const MOVE_DOING: Record<PendingKind, string> = {
  none: '',
  virus: 'releasing the virus on',
  shoot: 'shooting',
  cure: 'giving the antidote to',
  research: 'running a trial on',
  investigate: 'investigating',
};

export function teamStamp(role: Role): string {
  if (role === 'terrorist') return 'stamp-v';
  if (role === 'citizen' || role === 'researcher' || role === 'journalist') return 'stamp-cure';
  return 'stamp-b';
}

export function roleShort(role: Role, immune?: boolean): string {
  const label = ROLE_INFO[role].label;
  return immune ? `${label}, antibody carrier` : label;
}

function cureLabel(progress: number): string {
  if (progress >= 2) return 'Cure complete';
  if (progress === 1) return 'Cure 1 of 2';
  return 'Cure 0 of 2';
}

function eligibleTargets(view: VirusView, kind: PendingKind): VPublicPlayer[] {
  const me = view.me;
  if (!me) return [];
  return view.players.filter((p) => {
    if (!p.alive) return false;
    if (kind === 'shoot' || kind === 'investigate') return p.id !== me.id;
    if (kind === 'research') return p.id !== me.id && !me.partners.some((x) => x.id === p.id);
    return true;
  });
}

/* ------------------------------------------------------------------ */
/* Top-level menu                                                      */
/* ------------------------------------------------------------------ */

export function VirusMenu({
  name,
  onName,
  onHost,
  onJoin,
  onLocal,
  onBack,
  onRulebook,
  initialCode,
}: {
  name: string;
  onName: (v: string) => void;
  onHost: () => void;
  onJoin: (code: string) => void;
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
      <GameTopBar title="The Virus Game" sub="Season 1 · Day 1 · Main match" onBack={onBack} onRules={onRulebook} />
      <div className="wrap screen-body">
        <section className="paper setup-slip">
          <span className="stamp stamp-v">Main match</span>
          <h1 className="display setup-title">The Virus Game</h1>
          <p className="setup-lede">
            A table of 8 to 12. Secret roles, secret numbers, and an outbreak that spreads one seat each way every
            round. Talk, bluff, and try to be alive at the end.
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

          <button className="btn btn-v btn-lg btn-block" onClick={() => needName() && onHost()}>
            Open a room
          </button>
          <p className="setup-note">You host. Friends join from their own phones with the room code or a link.</p>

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
            Play on one phone
          </button>
          <p className="setup-note">
            The phone gets passed around for secret roles and moves. Best with 8–12 people in the same room.
          </p>
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lobby (online)                                                      */
/* ------------------------------------------------------------------ */

export function LobbySeats({
  view,
  onKick,
  local,
}: {
  view: VirusView;
  onKick?: (id: string) => void;
  local?: boolean;
}) {
  const count = view.players.length;
  const need = Math.max(0, MIN_PLAYERS - count);
  return (
    <section className="paper lobby-seats">
      <div className="lobby-head">
        <h2 className="display">Seats at the table</h2>
        <span className="lobby-count num">
          <b>{count}</b> / {MAX_PLAYERS}
        </span>
      </div>
      <ul className="seat-list">
        {view.players.map((p, i) => (
          <li key={p.id} className={cn('seat-row', p.isMe && 'me')}>
            <span className="seat-token display">{i + 1}</span>
            <span className="seat-name">
              {p.name}
              {p.isMe && <em>you</em>}
              {p.isHost && (
                <span className="tiny-tag">
                  <IconCrown width={13} height={13} /> host
                </span>
              )}
            </span>
            {onKick && !p.isHost && (
              <button className="seat-kick" onClick={() => onKick(p.id)} aria-label={`Remove ${p.name} from the table`}>
                <IconX width={17} height={17} />
              </button>
            )}
          </li>
        ))}
        {local && view.players.length < MAX_PLAYERS && (
          <li className="seat-row seat-empty">
            <span className="seat-token display">+</span>
            <span className="seat-name muted">Next seat</span>
          </li>
        )}
      </ul>
      <div className="seat-dots" aria-hidden="true">
        {Array.from({ length: MAX_PLAYERS }, (_, i) => (
          <span key={i} className={cn('seat-dot', i < count && 'on', i < MIN_PLAYERS && 'min')} />
        ))}
      </div>
      <p className="lobby-hint">
        {need > 0
          ? `The table needs at least ${MIN_PLAYERS} players. ${need} more to go.`
          : count >= MAX_PLAYERS
            ? 'Full table. Twelve is the most this game seats.'
            : 'Enough to deal. You can still wait for more, up to twelve.'}
      </p>
    </section>
  );
}

export function RoundLength({
  view,
  send,
}: {
  view: VirusView;
  send: (a: VirusAction) => void;
}) {
  return (
    <section className="paper">
      <h3 className="card-title">Round length</h3>
      {view.isHost ? (
        <>
          <div className="chip-row" role="group" aria-label="Round length">
            {ROUND_PRESETS.map((m) => (
              <button
                key={m}
                className={cn('pick-chip', view.settings.roundMinutes === m && 'on')}
                aria-pressed={view.settings.roundMinutes === m}
                onClick={() => send({ type: 'setMinutes', minutes: m })}
              >
                {m} min
              </button>
            ))}
          </div>
          <p className="card-note">
            Everyone plays at once and resolves together when the timer ends. The show played 30-minute rounds.
          </p>
        </>
      ) : (
        <p className="card-note">
          <b>{view.settings.roundMinutes} minutes</b> per round. The host can change it until the roles are dealt.
        </p>
      )}
    </section>
  );
}

export function VirusLobby({
  view,
  send,
  onHome,
  onRulebook,
  code,
  onKick,
}: {
  view: VirusView;
  send: (a: VirusAction) => void;
  onHome: () => void;
  onRulebook: () => void;
  code: string;
  onKick?: (id: string) => void;
}) {
  const [leave, setLeave] = useState(false);
  const n = view.players.length;
  const canStart = view.isHost && n >= MIN_PLAYERS && n <= MAX_PLAYERS;
  return (
    <div className="screen felt-bg">
      <GameTopBar
        title="The Virus Game"
        sub={`Lobby · room ${code}`}
        onBack={() => setLeave(true)}
        onRules={onRulebook}
      />
      <div className="wrap screen-body stack">
        <RoomCode code={code} game="virus" />
        <LobbySeats view={view} onKick={onKick} />
        <RoundLength view={view} send={send} />
        {view.isHost ? (
          <div className="cta-dock">
            <div className="wrap">
              <button className="btn btn-v btn-lg btn-block" disabled={!canStart} onClick={() => send({ type: 'start' })}>
                Deal the roles
              </button>
              {!canStart && <p className="dock-note">Dealing unlocks at {MIN_PLAYERS} players.</p>}
            </div>
          </div>
        ) : (
          <div className="cta-dock">
            <div className="wrap">
              <p className="dock-note waiting-note">
                <span className="pulse-dot" aria-hidden="true" /> Waiting for the host to deal the roles.
              </p>
            </div>
          </div>
        )}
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
        <p>{view.isHost ? 'This room closes for everyone. The table dissolves.' : 'Your seat will be freed for someone else.'}</p>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Role card (hold to reveal)                                          */
/* ------------------------------------------------------------------ */

export function RoleCard({
  me,
  revealed,
  onReveal,
  footer,
  note,
}: {
  me: VMe;
  revealed: boolean;
  onReveal: () => void;
  footer?: React.ReactNode;
  note?: string;
}) {
  const info = ROLE_INFO[me.role];
  const holdRef = useRef<number | null>(null);
  const [holding, setHolding] = useState(false);

  const startHold = () => {
    if (revealed) return;
    setHolding(true);
    holdRef.current = window.setTimeout(() => {
      setHolding(false);
      onReveal();
    }, 320);
  };
  const stopHold = () => {
    setHolding(false);
    if (holdRef.current) {
      window.clearTimeout(holdRef.current);
      holdRef.current = null;
    }
  };
  useEffect(() => () => stopHold(), []);

  const partnerNames = me.partners.map((p) => p.name).join(' and ');

  return (
    <section className={`rolecard paper seat-${info.accent}`} aria-live="polite">
      <div className="seat-head">
        <span className={`stamp ${teamStamp(me.role)}`}>{info.team}</span>
        <div className="num-token" title="Your secret number on the ring">
          <span>№</span>
          <b className="display">{me.number}</b>
        </div>
      </div>

      {!revealed ? (
        <div className="cover">
          <div className="cover-peek" aria-hidden="true">
            <span>{info.label.split('').map((c) => (c === ' ' ? '\u00a0' : '•')).join('')}</span>
          </div>
          <h2 className="display cover-title">Your role is dealt.</h2>
          <p className="cover-sub">{note || 'Make sure nobody else can see your screen, then hold the button to turn it over.'}</p>
          <button
            className={cn('btn btn-ink btn-block btn-lg hold-btn', holding && 'holding')}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onKeyDown={(e) => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                e.preventDefault();
                onReveal();
              }
            }}
          >
            <IconLock width={19} height={19} />
            {holding ? 'Keep holding…' : 'Hold to reveal'}
          </button>
        </div>
      ) : (
        <div className="role-body">
          <h2 className="seat-role display">{info.label}</h2>
          <p className="seat-tag">{info.tagline}</p>
          {partnerNames && (
            <p className="seat-partner">
              Partner: <b>{partnerNames}</b>
            </p>
          )}
          <hr className="paper-rule" />
          <p className="role-how">{info.how}</p>
          <p className="role-goal">{info.goal}</p>
          <div className="role-ringline">
            <span className="ring-pip" aria-hidden="true" />
            Your number is <b>{me.number}</b>. Number {me.number === 1 ? me.tableSize : me.number - 1} and number{' '}
            {me.number === me.tableSize ? 1 : me.number + 1} sit next to you on the ring, and you don’t know who they are
            yet.
          </div>
          {footer}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Reveal (online)                                                     */
/* ------------------------------------------------------------------ */

export function VirusReveal({
  view,
  send,
  onHome,
  onRulebook,
  code,
}: {
  view: VirusView;
  send: (a: VirusAction) => void;
  onHome: () => void;
  onRulebook: () => void;
  code: string;
}) {
  const [revealed, setRevealed] = useState(false);
  const [leave, setLeave] = useState(false);
  const me = view.me;
  const readyCount = view.players.filter((p) => p.ready).length;
  const allReady = view.players.every((p) => p.ready);
  const isReady = !!me?.ready;

  return (
    <div className="screen felt-bg">
      <GameTopBar
        title="Your role"
        sub={`Round 1 starts when everyone is ready`}
        onBack={() => setLeave(true)}
        onRules={onRulebook}
      />
      <div className="wrap screen-body stack">
        {me ? (
          <RoleCard me={me} revealed={revealed || isReady} onReveal={() => setRevealed(true)} />
        ) : (
          <section className="paper">
            <h2 className="display card-title-big">Watching this table</h2>
            <p className="card-note">You aren’t seated in this match. You’ll see every public report as it happens.</p>
          </section>
        )}

        {me && me.alive && (
          <section className="paper">
            <div className="row-between">
              <h3 className="card-title">The table</h3>
              <span className="muted num">
                {readyCount} of {view.players.length} ready
              </span>
            </div>
            <ul className="ready-list">
              {view.players.map((p) => (
                <li key={p.id} className={cn(p.ready && 'on')}>
                  <span className="ready-mark">{p.ready ? <IconCheck width={15} height={15} /> : null}</span>
                  <span className="grow">
                    {p.name}
                    {p.isMe ? ' (you)' : ''}
                    {!p.connected ? ' · away' : ''}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="cta-dock dock-block">
        <div className="wrap">
          {me && !isReady && (
            <button className="btn btn-v btn-lg btn-block" onClick={() => send({ type: 'ready' })}>
              I’m ready
            </button>
          )}
          {me && isReady && (
            <p className="dock-note waiting-note">
              <span className="pulse-dot" aria-hidden="true" /> You’re ready. Waiting for the rest of the table.
            </p>
          )}
          {view.isHost && !allReady && (
            <button className="btn btn-line-felt btn-block" style={{ marginTop: 10 }} onClick={() => send({ type: 'begin' })}>
              Start round 1 now
            </button>
          )}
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
        <p>
          {view.isHost
            ? 'This room closes for everyone. The table dissolves.'
            : 'Your seat stays at the table, but you will not be able to act.'}
        </p>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Status strip, report slip, roster                                   */
/* ------------------------------------------------------------------ */

export function VirusStrip({
  view,
  now,
  onEndRound,
  showEndRound,
}: {
  view: VirusView;
  now: number;
  onEndRound?: () => void;
  showEndRound?: boolean;
}) {
  const remain = Math.max(0, view.roundEndsAt - now);
  const urgent = remain <= 60000;
  return (
    <section className="vstrip" aria-label={`Round ${view.round}`}>
      <div className="vstrip-top">
        <div className="vstrip-timer">
          <span className="vstrip-label">Round {view.round}</span>
          <span className={cn('vstrip-clock display num', urgent && 'urgent')}>{fmtClock(remain)}</span>
        </div>
        <div className="vstrip-side">
          <span className={cn('chip chip-felt', view.infection.infectedCount > 0 && 'chip-v')}>
            <span className="dot" aria-hidden="true" />
            {view.infection.infectedCount} infected
          </span>
          <span className={cn('chip chip-felt', view.infection.cureProgress > 0 && 'chip-cure')}>
            <span className="dot" aria-hidden="true" />
            {cureLabel(view.infection.cureProgress)}
          </span>
          {!view.infection.launched && <span className="chip chip-felt">No outbreak yet</span>}
        </div>
      </div>
      {showEndRound && onEndRound && (
        <button className="btn btn-line-felt btn-sm vstrip-end" onClick={onEndRound}>
          End round now
        </button>
      )}
    </section>
  );
}

export function ReportSlip({ view }: { view: VirusView }) {
  const reports = view.reports;
  const [openAll, setOpenAll] = useState(false);
  const latest = reports[reports.length - 1];
  if (!latest) return null;
  const older = reports.slice(0, -1).reverse();
  const title = latest.final ? `After round ${latest.round - 1}` : `Round ${latest.round} begins`;
  const notes: string[] = [];
  if (latest.launched) notes.push('The outbreak was released.');
  if (latest.cureProgress >= 2) notes.push('The cure is complete.');
  else if (latest.cureJustAdvanced)
    notes.push(latest.cureProgress === 1 ? 'First trial succeeded. The cure is in preparation.' : 'Second trial succeeded.');
  return (
    <section className="paper report">
      <div className="row-between">
        <h3 className="card-title">{title}</h3>
        <span className="report-counts num">
          {latest.infectedCount} infected · {cureLabel(latest.cureProgress)}
        </span>
      </div>
      {latest.deaths.length === 0 ? (
        <p className="report-line muted">No one died.</p>
      ) : (
        <ul className="report-deaths">
          {latest.deaths.map((d, i) => (
            <li key={i}>
              {d.cause === 'shot' ? (
                <>
                  <b>{d.name}</b> was shot in round {d.deathRound}.
                </>
              ) : (
                <>
                  <b>{d.name}</b> died of the virus as round {d.deathRound} began.
                </>
              )}{' '}
              Role: <b>{ROLE_INFO[d.role].label}</b>
            </li>
          ))}
        </ul>
      )}
      {notes.map((n) => (
        <p key={n} className="report-note">
          {n}
        </p>
      ))}
      {older.length > 0 && (
        <div className="report-old">
          <button className="linkish" onClick={() => setOpenAll((v) => !v)} aria-expanded={openAll}>
            {openAll ? 'Hide earlier rounds' : `Earlier rounds (${older.length})`}
          </button>
          {openAll && (
            <ul>
              {older.map((r) => (
                <li key={r.round}>
                  <b>Round {r.round}</b>: {r.deaths.length ? r.deaths.map((d) => `${d.name} (${d.cause === 'shot' ? 'shot' : 'virus'}, ${ROLE_INFO[d.role].label})`).join(', ') : 'no deaths'}
                  ; {r.infectedCount} infected; cure {r.cureProgress} of 2.
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

export function Roster({ view }: { view: VirusView }) {
  const deadById = new Map(view.deaths.map((d) => [d.id, d]));
  const alive = view.players.filter((p) => p.alive);
  const dead = view.players.filter((p) => !p.alive);
  return (
    <section className="paper roster">
      <div className="row-between">
        <h3 className="card-title">At the table</h3>
        <span className="muted num">{alive.length} alive</span>
      </div>
      <ul className="roster-list">
        {alive.map((p) => (
          <li key={p.id} className={cn('roster-row', p.isMe && 'me', !p.connected && 'away')}>
            <span className="roster-dot" aria-hidden="true" />
            <span className="roster-name">
              {p.name}
              {p.isMe && <em>you</em>}
            </span>
            {p.isHost && <span className="roster-tag">host</span>}
            {!p.connected && <span className="roster-tag away-tag">away</span>}
          </li>
        ))}
        {dead.map((p) => {
          const d = deadById.get(p.id);
          const role = p.role || d?.role;
          return (
            <li key={p.id} className="roster-row dead">
              <span className="roster-cross" aria-hidden="true">
                ✕
              </span>
              <span className="roster-name">
                {p.name}
                {p.isMe && <em>you</em>}
              </span>
              {role && (
                <span className={`roster-role team-${role === 'terrorist' ? 'v' : role === 'fanatic' || role === 'investigator' ? 'n' : 'c'}`}>
                  {ROLE_INFO[role].label}
                  {d ? `, ${d.cause === 'shot' ? 'shot' : 'virus'}, round ${d.deathRound}` : ''}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Seat actions                                                        */
/* ------------------------------------------------------------------ */

function describePending(pending: { kind: PendingKind; targetId: string | null }, nameOf: (id: string | null) => string): string {
  if (pending.kind === 'none') return 'hasn’t chosen a move this round.';
  return `is ${MOVE_DOING[pending.kind]} ${nameOf(pending.targetId)}.`;
}

export function SeatActions({ view, send }: { view: VirusView; send: (a: VirusAction) => void }) {
  const me = view.me!;
  const [pickKind, setPickKind] = useState<PendingKind | null>(null);
  const [confirmTest, setConfirmTest] = useState(false);
  const nameOf = (id: string | null | undefined) => view.players.find((p) => p.id === id)?.name || 'someone';

  if (!me.alive) {
    return (
      <div className="seat-dead">
        <b>You’re out of the game.</b> You can watch the rest of the match from the side, but the dead don’t talk or act.
      </div>
    );
  }

  const pending = me.pending;
  const partner = me.partners[0];
  const partnerTookVirus = partner?.pending && partner.pending.kind === 'virus' && pending?.kind === 'virus';
  const virusMismatch =
    partnerTookVirus && partner.pending!.targetId !== pending!.targetId
      ? `${partner!.name} picked ${nameOf(partner!.pending!.targetId)}. You both have to name the same player for the outbreak to release.`
      : null;
  const researchMismatch =
    pending?.kind === 'research' &&
    partner?.alive &&
    partner.pending?.kind === 'research' &&
    partner.pending.targetId !== pending.targetId
      ? `${partner.name} picked ${nameOf(partner.pending.targetId)}. You both have to name the same player for a trial to run.`
      : null;

  const lastTest = me.tests[me.tests.length - 1];

  return (
    <div className="moves">
      {(me.role === 'terrorist' || me.role === 'researcher') && partner && (
        <div className="partner-line">
          <span className="partner-k">Partner</span>
          <span className="partner-name">{partner.name}</span>
          <span className="partner-say">
            {partner.alive ? describePending(partner.pending || { kind: 'none', targetId: null }, nameOf) : 'is dead.'}
          </span>
        </div>
      )}

      {me.abilities.virus && (
        <div className={cn('move', pending?.kind === 'virus' && 'on')}>
          <div className="move-main">
            <div className="move-title">
              Release the virus <span className="move-left">once per game</span>
            </div>
            {pending?.kind === 'virus' ? (
              <div className="move-chosen">
                Chosen: <b>{nameOf(pending.targetId)}</b>
              </div>
            ) : (
              <div className="move-sub">You and your partner name the same player. That starts the outbreak.</div>
            )}
          </div>
          <div className="move-btns">
            {pending?.kind === 'virus' ? (
              <>
                <button className="btn btn-line btn-sm" onClick={() => setPickKind('virus')}>
                  Change
                </button>
                <button className="btn btn-quiet btn-sm" onClick={() => send({ type: 'pending', kind: 'none' })}>
                  Clear
                </button>
              </>
            ) : (
              <button className="btn btn-ink btn-sm" onClick={() => setPickKind('virus')}>
                Choose
              </button>
            )}
          </div>
        </div>
      )}
      {virusMismatch && <p className="move-warn">{virusMismatch}</p>}

      {me.abilities.shoot && (
        <div className={cn('move', pending?.kind === 'shoot' && 'on')}>
          <div className="move-main">
            <div className="move-title">
              Shoot <span className="move-left">{me.role === 'investigator' ? 'one bullet every round' : 'one bullet for the game'}</span>
            </div>
            {pending?.kind === 'shoot' ? (
              <div className="move-chosen">
                Chosen: <b>{nameOf(pending.targetId)}</b>
              </div>
            ) : (
              <div className="move-sub">Your target dies when the round ends, before the next round opens.</div>
            )}
          </div>
          <div className="move-btns">
            {pending?.kind === 'shoot' ? (
              <>
                <button className="btn btn-line btn-sm" onClick={() => setPickKind('shoot')}>
                  Change
                </button>
                <button className="btn btn-quiet btn-sm" onClick={() => send({ type: 'pending', kind: 'none' })}>
                  Clear
                </button>
              </>
            ) : (
              <button className="btn btn-ink btn-sm" onClick={() => setPickKind('shoot')}>
                Choose
              </button>
            )}
          </div>
        </div>
      )}

      {me.abilities.cure && (
        <div className={cn('move', pending?.kind === 'cure' && 'on')}>
          <div className="move-main">
            <div className="move-title">
              Give the antidote <span className="move-left">once per game</span>
            </div>
            {pending?.kind === 'cure' ? (
              <div className="move-chosen">
                Chosen: <b>{nameOf(pending.targetId)}</b>
              </div>
            ) : (
              <div className="move-sub">Clears an infection at the end of the round. Curing the player the virus last reached stops that side spreading.</div>
            )}
          </div>
          <div className="move-btns">
            {pending?.kind === 'cure' ? (
              <>
                <button className="btn btn-line btn-sm" onClick={() => setPickKind('cure')}>
                  Change
                </button>
                <button className="btn btn-quiet btn-sm" onClick={() => send({ type: 'pending', kind: 'none' })}>
                  Clear
                </button>
              </>
            ) : (
              <button className="btn btn-ink btn-sm" onClick={() => setPickKind('cure')}>
                Choose
              </button>
            )}
          </div>
        </div>
      )}

      {me.abilities.research && (
        <>
          <div className={cn('move', pending?.kind === 'research' && 'on')}>
            <div className="move-main">
              <div className="move-title">
                Run a trial <span className="move-left">every round</span>
              </div>
              {pending?.kind === 'research' ? (
                <div className="move-chosen">
                  Chosen: <b>{nameOf(pending.targetId)}</b>
                </div>
              ) : (
                <div className="move-sub">You and your partner name the same player. It only works if that player is the antibody carrier.</div>
              )}
            </div>
            <div className="move-btns">
              {pending?.kind === 'research' ? (
                <>
                  <button className="btn btn-line btn-sm" onClick={() => setPickKind('research')}>
                    Change
                  </button>
                  <button className="btn btn-quiet btn-sm" onClick={() => send({ type: 'pending', kind: 'none' })}>
                    Clear
                  </button>
                </>
              ) : (
                <button className="btn btn-ink btn-sm" onClick={() => setPickKind('research')}>
                  Choose
                </button>
              )}
            </div>
          </div>
          {researchMismatch && <p className="move-warn">{researchMismatch}</p>}
        </>
      )}

      {me.abilities.investigate && (
        <div className={cn('move', pending?.kind === 'investigate' && 'on')}>
          <div className="move-main">
            <div className="move-title">
              Investigate a player <span className="move-left">every round</span>
            </div>
            {pending?.kind === 'investigate' ? (
              <div className="move-chosen">
                Chosen: <b>{nameOf(pending.targetId)}</b>
              </div>
            ) : (
              <div className="move-sub">You learn their role when the round ends. The antibody carrier reads as an ordinary citizen.</div>
            )}
          </div>
          <div className="move-btns">
            {pending?.kind === 'investigate' ? (
              <>
                <button className="btn btn-line btn-sm" onClick={() => setPickKind('investigate')}>
                  Change
                </button>
                <button className="btn btn-quiet btn-sm" onClick={() => send({ type: 'pending', kind: 'none' })}>
                  Clear
                </button>
              </>
            ) : (
              <button className="btn btn-ink btn-sm" onClick={() => setPickKind('investigate')}>
                Choose
              </button>
            )}
          </div>
        </div>
      )}

      {!me.abilities.virus && !me.abilities.shoot && !me.abilities.cure && !me.abilities.research && !me.abilities.investigate && (
        <p className="no-move">
          {me.role === 'fanatic'
            ? 'You have no move to make. Talk, stir things up, and try to get yourself killed early.'
            : me.role === 'citizen'
              ? 'You have no move to make. Listen, talk, and keep your head.'
              : me.role === 'terrorist'
                ? 'Your abilities are spent. Keep talking.'
                : 'Nothing left to do but talk.'}
        </p>
      )}

      <div className="move move-test">
        <div className="move-main">
          <div className="move-title">
            Check my infection <span className="move-left">{me.abilities.test ? 'once per game' : 'used'}</span>
          </div>
          <div className="move-sub">
            {lastTest
              ? `Round ${lastTest.round}: you were ${lastTest.result ? 'infected' : 'not infected'}.`
              : 'Only you see the answer. It tells you how you are right now.'}
          </div>
        </div>
        {me.abilities.test && (
          <div className="move-btns">
            <button className="btn btn-line btn-sm" onClick={() => setConfirmTest(true)}>
              Test now
            </button>
          </div>
        )}
      </div>
      {lastTest && (
        <div className={cn('test-flag', lastTest.result ? 'bad' : 'ok')}>
          {lastTest.result ? 'Infected' : 'Not infected'} <span>· round {lastTest.round}</span>
        </div>
      )}

      {me.notebook.length > 0 && (
        <div className="notebook">
          <div className="notebook-title">Your notebook</div>
          <ul>
            {me.notebook.map((n, i) => (
              <li key={i}>
                <span className="nb-round">Round {n.round}</span>
                <b>{nameOf(n.targetId)}</b>
                <span className="nb-role">{ROLE_INFO[n.role].label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <TargetPicker
        view={view}
        kind={pickKind}
        onClose={() => setPickKind(null)}
        onPick={(targetId) => {
          if (pickKind) send({ type: 'pending', kind: pickKind, targetId });
          setPickKind(null);
        }}
      />
      <Dialog
        open={confirmTest}
        title="Use your infection test?"
        onClose={() => setConfirmTest(false)}
        actions={
          <>
            <button className="btn btn-line" onClick={() => setConfirmTest(false)}>
              Not yet
            </button>
            <button
              className="btn btn-ink"
              onClick={() => {
                send({ type: 'test' });
                setConfirmTest(false);
              }}
            >
              Test now
            </button>
          </>
        }
      >
        <p>You get one test for the whole game. The answer is private to you.</p>
      </Dialog>
    </div>
  );
}

function TargetPicker({
  view,
  kind,
  onPick,
  onClose,
}: {
  view: VirusView;
  kind: PendingKind | null;
  onPick: (targetId: string) => void;
  onClose: () => void;
}) {
  const me = view.me;
  if (!kind || !me) return null;
  const targets = eligibleTargets(view, kind);
  const partner = me.partners[0];
  const partnerPick = partner && partner.alive && partner.pending && (partner.pending.kind === 'virus' || partner.pending.kind === 'research') ? partner.pending.targetId : null;
  const replacing = me.pending && me.pending.kind !== kind;
  const nameOf = (id: string | null | undefined) => view.players.find((p) => p.id === id)?.name || 'someone';
  const sub =
    kind === 'virus'
      ? 'Your partner must name the same player this round.'
      : kind === 'research'
        ? 'Both of you must name the same player. It only works on the antibody carrier.'
        : kind === 'shoot'
          ? 'They die when the round ends.'
          : kind === 'cure'
            ? 'Anyone alive, including yourself.'
            : 'You learn their role when the round ends.';
  return (
    <Sheet open onClose={onClose} title={MOVE_TITLE[kind]} sub={sub}>
      {replacing && me.pending && (
        <p className="pick-note">
          This replaces your current move: {MOVE_DOING[me.pending.kind]} {nameOf(me.pending.targetId)}.
        </p>
      )}
      <div className="target-list">
        {targets.map((p) => {
          const isPartner = me.partners.some((x) => x.id === p.id);
          const isPartnerPick = partnerPick === p.id;
          return (
            <button key={p.id} className="target-row" onClick={() => onPick(p.id)}>
              <span className="target-name">
                {p.name}
                {p.id === me.id ? ' (you)' : ''}
              </span>
              {isPartner && <span className="chip chip-sm">partner</span>}
              {isPartnerPick && <span className="chip chip-sm chip-v">{partner?.name}’s pick</span>}
            </button>
          );
        })}
        {targets.length === 0 && <p className="muted">No one is eligible.</p>}
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* My seat card                                                        */
/* ------------------------------------------------------------------ */

export function SeatCard({ view, send }: { view: VirusView; send: (a: VirusAction) => void }) {
  const me = view.me!;
  const info = ROLE_INFO[me.role];
  const prevTests = useRef(me.tests.length);
  useEffect(() => {
    if (me.tests.length > prevTests.current) {
      const t = me.tests[me.tests.length - 1];
      toast(t.result ? 'Test result: infected' : 'Test result: not infected', t.result ? 'v' : 'good');
    }
    prevTests.current = me.tests.length;
  }, [me.tests.length]);

  const partnerNames = me.partners.map((p) => `${p.name}${p.alive ? '' : ' (dead)'}`).join(', ');
  return (
    <section className={`paper seatcard seat-${info.accent}`}>
      <div className="seat-head">
        <span className={`stamp ${teamStamp(me.role)}`}>{info.team}</span>
        <div className="num-token" title="Your secret number on the ring">
          <span>№</span>
          <b className="display">{me.number}</b>
        </div>
      </div>
      <h2 className="seat-role display">{info.label}</h2>
      <p className="seat-tag">{info.tagline}</p>
      {partnerNames && (
        <p className="seat-partner">
          Partner: <b>{partnerNames}</b>
        </p>
      )}
      <hr className="paper-rule" />
      <SeatActions view={view} send={send} />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Round (online)                                                      */
/* ------------------------------------------------------------------ */

export function VirusRound({
  view,
  send,
  onHome,
  onRulebook,
  code,
}: {
  view: VirusView;
  send: (a: VirusAction) => void;
  onHome: () => void;
  onRulebook: () => void;
  code: string;
}) {
  const { now } = useServerClock(view.now, 200);
  const [leave, setLeave] = useState(false);
  const [endRound, setEndRound] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [abort, setAbort] = useState(false);
  const [unread, setUnread] = useState(0);
  const lastChat = useRef(view.chat.length);

  useEffect(() => {
    const total = view.chat.length;
    if (total > lastChat.current && !chatOpen) {
      const added = view.chat.slice(lastChat.current).filter((m) => m.from !== view.viewerId).length;
      if (added > 0) setUnread((u) => u + added);
    }
    lastChat.current = total;
  }, [view.chat.length, chatOpen, view.viewerId]);

  const me = view.me;
  const canChat = view.phase === 'round' && (me ? me.alive : false);
  const chatNote = !me
    ? 'You’re watching this table, so you can’t join the talk.'
    : !me.alive
      ? 'The dead don’t talk. You can read along, though.'
      : '';

  const messages: ChatMessage[] = view.chat;

  return (
    <div className="screen felt-bg">
      <GameTopBar
        title={`Round ${view.round}`}
        sub={`The Virus Game · room ${code}`}
        onBack={() => setLeave(true)}
        onRules={onRulebook}
        onChat={() => {
          setChatOpen(true);
          setUnread(0);
        }}
        unread={unread}
      />
      <div className="wrap screen-body stack">
        <VirusStrip view={view} now={now} showEndRound={view.isHost} onEndRound={() => setEndRound(true)} />
        <ReportSlip view={view} />

        {me ? (
          <SeatCard view={view} send={send} />
        ) : (
          <section className="paper">
            <h3 className="card-title">You’re watching this table</h3>
            <p className="card-note">You aren’t seated in this match, but every public report shows up here as it happens.</p>
          </section>
        )}

        <Roster view={view} />

        {view.isHost && (
          <button className="btn btn-quiet danger-quiet" onClick={() => setAbort(true)}>
            End the whole match
          </button>
        )}
      </div>

      <ChatSheet
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        messages={messages}
        meId={view.viewerId}
        onSend={(text) => send({ type: 'chat', text })}
        canSend={canChat}
        note={chatNote}
        sub="Say it out loud, or type it here. Everyone alive can read it."
      />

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
          {view.isHost
            ? 'You are hosting. Leaving closes the room for everyone.'
            : 'Your seat stays in the match as “away”. You can come back with the same link.'}
        </p>
      </Dialog>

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
        <p>Everything chosen this round resolves straight away and the next round opens.</p>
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
        <p>The roles are revealed and no one earns pieces. Use this only if the match can’t go on.</p>
      </Dialog>
    </div>
  );
}

function incoming_count(list: { from: string }[], meId: string | null): number {
  return list.filter((m) => m.from !== meId).length;
}

/* ------------------------------------------------------------------ */
/* Ending                                                              */
/* ------------------------------------------------------------------ */

export function ResultRowView({ row, rank, meId }: { row: ResultRow; rank: number; meId: string | null }) {
  const info = ROLE_INFO[row.role];
  return (
    <li className={cn('pay-row', row.id === meId && 'me')}>
      <span className="pay-rank num">{rank}</span>
      <div className="pay-main">
        <div className="pay-name">
          {row.name}
          {row.id === meId && <em>you</em>}
        </div>
        <div className="pay-meta">
          <span className={`team-${row.role === 'terrorist' ? 'v' : row.role === 'fanatic' || row.role === 'investigator' ? 'n' : 'c'}`}>
            {info.label}
            {row.immune ? ', antibody carrier' : ''}
          </span>
          <span className="pay-fate">
            №{row.number} · {row.fate}
          </span>
        </div>
      </div>
      <div className={cn('pay-pieces', row.pieces === 0 && 'zero')}>
        <b className="display num">{row.pieces}</b>
        <span>pieces</span>
      </div>
    </li>
  );
}

export function VirusEnd({
  view,
  send,
  onHome,
  onRulebook,
}: {
  view: VirusView;
  send: (a: VirusAction) => void;
  onHome: () => void;
  onRulebook: () => void;
  code?: string;
  local?: boolean;
}) {
  const ended = view.ended;
  if (!ended) return null;
  const winner = ended.winner;
  const stampText = 'Verdict';
  const headline = winner === 'citizens' ? 'The citizens win.' : winner === 'terrorists' ? 'The terrorists win.' : 'The match was ended.';
  return (
    <div className="screen felt-bg">
      <GameTopBar title="The verdict" sub="The Virus Game" onBack={onHome} onRules={onRulebook} />
      <div className="wrap screen-body stack">
        <section className={`paper verdict verdict-${winner}`}>
          <span className={`stamp stamp-big ${winner === 'citizens' ? 'stamp-cure' : winner === 'terrorists' ? 'stamp-v' : 'stamp-ink'}`}>
            {stampText}
          </span>
          <h1 className="display verdict-title">{headline}</h1>
          <p className="verdict-reason">{ended.reason}</p>
        </section>

        <section className="paper">
          <div className="row-between">
            <h3 className="card-title">Pieces earned</h3>
            <span className="muted">full reveal</span>
          </div>
          <ol className="pay-list">
            {ended.rows.map((r, i) => (
              <ResultRowView key={r.id} row={r} rank={i + 1} meId={view.viewerId} />
            ))}
          </ol>
          <p className="card-note">
            Pieces are this game’s score, as on the show. In the show they are also the currency of the whole week.
          </p>
        </section>

        {view.isHost ? (
          <div className="stack-sm">
            <button className="btn btn-v btn-lg btn-block" onClick={() => send({ type: 'again' })}>
              Deal again at the same table
            </button>
            <button className="btn btn-line-felt btn-block" onClick={onHome}>
              Back to the front door
            </button>
          </div>
        ) : (
          <div className="stack-sm">
            <p className="dock-note waiting-note">
              <span className="pulse-dot" aria-hidden="true" /> The host can deal another match at this table.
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
