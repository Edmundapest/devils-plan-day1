import { useEffect, useState } from 'react';
import {
  actPuzzle,
  createLocalPuzzle,
  makePuzzleView,
  tickPuzzle,
  type PState,
  type PuzzleAction,
} from './engine';
import { PuzzleEnd, PuzzleGame, PuzzleLobby } from './PuzzleScreens';

const CTX = { code: 'LOCAL', game: 'puzzle' as const };

export function PuzzleLocal({
  name,
  soloStart,
  onHome,
  onRulebook,
}: {
  name: string;
  soloStart?: boolean;
  onHome: () => void;
  onRulebook: () => void;
}) {
  const [state, setState] = useState<PState>(() => {
    const t = Date.now();
    const s = createLocalPuzzle(name || 'Host', soloStart ? 'solo' : 'local', t);
    return soloStart ? actPuzzle(s, s.hostId, { type: 'start' }, t) : s;
  });

  useEffect(() => {
    const id = window.setInterval(() => setState((s) => tickPuzzle(s, Date.now())), 120);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __dpState?: PState }).__dpState = state;
  }, [state]);

  const hostSend = (a: PuzzleAction) => setState((s) => actPuzzle(s, s.hostId, a, Date.now()));
  const now = Date.now();
  const hostView = makePuzzleView(state, state.hostId, CTX, now);

  if (state.phase === 'lobby') {
    return (
      <PuzzleLobby
        view={hostView}
        send={hostSend}
        code="LOCAL"
        local
        onHome={onHome}
        onRulebook={onRulebook}
        onKick={(id) => hostSend({ type: 'kick', id })}
      />
    );
  }

  if (state.phase === 'ended') {
    return <PuzzleEnd view={hostView} send={hostSend} onHome={onHome} onRulebook={onRulebook} />;
  }

  // In a match the device acts for whoever currently holds the turn.
  const active = state.players[state.activeSeat] || state.players[0];
  const playView = makePuzzleView(state, active.id, CTX, now);
  const playSend = (a: PuzzleAction) =>
    setState((s) => {
      const p = s.players[s.activeSeat] || s.players[0];
      return actPuzzle(s, p.id, a, Date.now());
    });

  return (
    <PuzzleGame
      view={playView}
      send={playSend}
      onHome={onHome}
      onRulebook={onRulebook}
      onResume={() => hostSend({ type: 'resumeTurn' })}
      local
    />
  );
}
