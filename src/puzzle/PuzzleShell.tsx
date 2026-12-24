import { useState } from 'react';
import { puzzleOnline } from './engine';
import { useHostRoom, useJoinRoom } from '../lib/net';
import { cleanName, getSavedName, saveName } from '../lib/util';
import { PuzzleEnd, PuzzleGame, PuzzleLobby, PuzzleMenu } from './PuzzleScreens';
import { PuzzleLocal } from './PuzzleLocal';
import { ConnectingScreen } from '../components/ui';

export type PuzzleIntent = 'host' | 'join' | 'local' | 'solo' | null;

type PMode =
  | { kind: 'menu'; prefill?: string | null }
  | { kind: 'host' }
  | { kind: 'join'; code: string }
  | { kind: 'local' }
  | { kind: 'solo' };

function HostInner({
  name,
  onHome,
  onRulebook,
  onRetry,
}: {
  name: string;
  onHome: () => void;
  onRulebook: () => void;
  onRetry: () => void;
}) {
  const room = useHostRoom(puzzleOnline, name);
  if (room.status === 'error') {
    return (
      <ConnectingScreen title="The Cooperative Puzzle" error={room.error} onHome={onHome} onRulebook={onRulebook} onRetry={onRetry} />
    );
  }
  if (room.status !== 'open' || !room.view || !room.code) {
    return <ConnectingScreen title="The Cooperative Puzzle" label="Setting the table…" onHome={onHome} onRulebook={onRulebook} />;
  }
  const view = room.view;
  const send = room.sendAction;
  const code = room.code;
  if (view.phase === 'lobby') {
    return (
      <PuzzleLobby
        view={view}
        send={send}
        code={code}
        onHome={onHome}
        onRulebook={onRulebook}
        onKick={(id) => send({ type: 'kick', id })}
      />
    );
  }
  if (view.phase === 'ended') return <PuzzleEnd view={view} send={send} onHome={onHome} onRulebook={onRulebook} />;
  return <PuzzleGame view={view} send={send} code={code} onHome={onHome} onRulebook={onRulebook} />;
}

function GuestInner({
  code,
  name,
  onHome,
  onRulebook,
  onBack,
}: {
  code: string;
  name: string;
  onHome: () => void;
  onRulebook: () => void;
  onBack: () => void;
}) {
  const room = useJoinRoom(puzzleOnline, code, name);
  if (room.status === 'error' && !room.view) {
    return (
      <ConnectingScreen title={`Joining ${code}`} error={room.error} onHome={onBack} onRulebook={onRulebook} onRetry={room.retry} />
    );
  }
  if (!room.view) {
    return (
      <ConnectingScreen title={`Joining ${code}`} label={`Looking for the table ${code}…`} onHome={onBack} onRulebook={onRulebook} />
    );
  }
  const view = room.view;
  const send = room.sendAction;
  return (
    <>
      {room.status === 'reconnecting' && (
        <div className="reconnect-banner" role="status">
          <span className="pulse-dot" aria-hidden="true" /> Reconnecting to the table…
        </div>
      )}
      {view.phase === 'lobby' && (
        <PuzzleLobby view={view} send={send} code={view.code} onHome={onHome} onRulebook={onRulebook} />
      )}
      {view.phase !== 'lobby' && view.phase !== 'ended' && (
        <PuzzleGame view={view} send={send} code={view.code} onHome={onHome} onRulebook={onRulebook} />
      )}
      {view.phase === 'ended' && <PuzzleEnd view={view} send={send} onHome={onHome} onRulebook={onRulebook} />}
    </>
  );
}

export function PuzzleShell({
  intent,
  initialCode,
  onHome,
  onRulebook,
}: {
  intent: PuzzleIntent;
  initialCode?: string | null;
  onHome: () => void;
  onRulebook: () => void;
}) {
  const saved = getSavedName();
  const [name, setNameState] = useState(saved);
  const [nonce, setNonce] = useState(0);
  const [mode, setMode] = useState<PMode>(() => {
    if (intent === 'host') return { kind: 'host' };
    if (intent === 'local') return { kind: 'local' };
    if (intent === 'solo') return { kind: 'solo' };
    if (intent === 'join' && initialCode) {
      return saved.trim() ? { kind: 'join', code: initialCode } : { kind: 'menu', prefill: initialCode };
    }
    return { kind: 'menu' };
  });

  const setName = (v: string) => {
    setNameState(v);
    saveName(v);
  };

  if (mode.kind === 'menu') {
    return (
      <PuzzleMenu
        name={name}
        onName={setName}
        initialCode={mode.prefill}
        onBack={onHome}
        onRulebook={onRulebook}
        onHost={() => setMode({ kind: 'host' })}
        onJoin={(code) => setMode({ kind: 'join', code })}
        onLocal={() => setMode({ kind: 'local' })}
        onSolo={() => setMode({ kind: 'solo' })}
      />
    );
  }

  if (mode.kind === 'host') {
    return (
      <HostInner
        key={nonce}
        name={cleanName(name) || 'Host'}
        onHome={onHome}
        onRulebook={onRulebook}
        onRetry={() => setNonce((n) => n + 1)}
      />
    );
  }

  if (mode.kind === 'join') {
    return (
      <GuestInner
        key={nonce}
        code={mode.code}
        name={cleanName(name)}
        onHome={onHome}
        onRulebook={onRulebook}
        onBack={() => setMode({ kind: 'menu', prefill: mode.code })}
      />
    );
  }

  return (
    <PuzzleLocal
      name={cleanName(name) || 'Host'}
      soloStart={mode.kind === 'solo'}
      onHome={onHome}
      onRulebook={onRulebook}
    />
  );
}
