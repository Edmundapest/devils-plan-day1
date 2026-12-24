import { useState } from 'react';
import { virusOnline, type VirusAction } from './engine';
import { useHostRoom, useJoinRoom } from '../lib/net';
import { cleanName, getSavedName, saveName } from '../lib/util';
import { VirusEnd, VirusLobby, VirusMenu, VirusReveal, VirusRound } from './VirusScreens';
import { VirusLocal } from './VirusLocal';
import { ConnectingScreen } from '../components/ui';

export type VirusIntent = 'host' | 'join' | 'local' | null;

type VMode = { kind: 'menu'; prefill?: string | null } | { kind: 'host' } | { kind: 'join'; code: string } | { kind: 'local' };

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
  const room = useHostRoom(virusOnline, name);
  if (room.status === 'error') {
    return (
      <ConnectingScreen
        title="The Virus Game"
        error={room.error}
        onHome={onHome}
        onRulebook={onRulebook}
        onRetry={onRetry}
      />
    );
  }
  if (room.status !== 'open' || !room.view || !room.code) {
    return <ConnectingScreen title="The Virus Game" label="Setting the table…" onHome={onHome} onRulebook={onRulebook} />;
  }
  const view = room.view;
  const send = room.sendAction;
  const code = room.code;
  if (view.phase === 'lobby') {
    return (
      <VirusLobby
        view={view}
        send={send}
        code={code}
        onHome={onHome}
        onRulebook={onRulebook}
        onKick={(id) => send({ type: 'kick', id })}
      />
    );
  }
  if (view.phase === 'reveal') return <VirusReveal view={view} send={send} code={code} onHome={onHome} onRulebook={onRulebook} />;
  if (view.phase === 'round') return <VirusRound view={view} send={send} code={code} onHome={onHome} onRulebook={onRulebook} />;
  return <VirusEnd view={view} send={send} code={code} onHome={onHome} onRulebook={onRulebook} />;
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
  const room = useJoinRoom(virusOnline, code, name);
  if (room.status === 'error' && !room.view) {
    return (
      <ConnectingScreen
        title={`Joining ${code}`}
        error={room.error}
        onHome={onBack}
        onRulebook={onRulebook}
        onRetry={room.retry}
      />
    );
  }
  if (!room.view) {
    return (
      <ConnectingScreen
        title={`Joining ${code}`}
        label={`Looking for the table ${code}…`}
        onHome={onBack}
        onRulebook={onRulebook}
      />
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
      {view.phase === 'lobby' && <VirusLobby view={view} send={send} code={view.code} onHome={onHome} onRulebook={onRulebook} />}
      {view.phase === 'reveal' && <VirusReveal view={view} send={send} code={view.code} onHome={onHome} onRulebook={onRulebook} />}
      {view.phase === 'round' && <VirusRound view={view} send={send} code={view.code} onHome={onHome} onRulebook={onRulebook} />}
      {view.phase === 'ended' && <VirusEnd view={view} send={send} code={view.code} onHome={onHome} onRulebook={onRulebook} />}
    </>
  );
}

export function VirusShell({
  intent,
  initialCode,
  onHome,
  onRulebook,
}: {
  intent: VirusIntent;
  initialCode?: string | null;
  onHome: () => void;
  onRulebook: () => void;
}) {
  const saved = getSavedName();
  const [name, setNameState] = useState(saved);
  const [nonce, setNonce] = useState(0);
  const [mode, setMode] = useState<VMode>(() => {
    if (intent === 'host') return { kind: 'host' };
    if (intent === 'local') return { kind: 'local' };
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
      <VirusMenu
        name={name}
        onName={setName}
        initialCode={mode.prefill}
        onBack={onHome}
        onRulebook={onRulebook}
        onHost={() => setMode({ kind: 'host' })}
        onJoin={(code) => setMode({ kind: 'join', code })}
        onLocal={() => setMode({ kind: 'local' })}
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

  return <VirusLocal name={cleanName(name) || 'Host'} onHome={onHome} onRulebook={onRulebook} />;
}

export type { VirusAction };
