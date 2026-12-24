import type { ComponentType } from 'react';
import type { OnlineConfig } from '../lib/net';

export interface DuelPlayer {
  id: string;
  name: string;
}

export interface DuelViewBase {
  game: string;
  code: string;
  now: number;
  started: boolean;
  players: DuelPlayer[];
  turn: 0 | 1;
  winner: 0 | 1 | null;
  draw: boolean;
  you: 0 | 1 | null;
  isHost: boolean;
}

export interface DuelAdapter<S, V extends DuelViewBase, A> {
  key: string;
  online: OnlineConfig<S, V, A>;
  local: {
    create(first: string, second: string, now: number): S;
    view(s: S, now: number): V;
    act(s: S, a: A, now: number): S;
    again(s: S, now: number): S;
  };
  Board: ComponentType<{ view: V; send: (a: A) => void }>;
  headline: (v: V) => string;
  hint?: (v: V) => string;
}

export function viewBase(
  s: { code: string; hostId: string; started: boolean; players: DuelPlayer[]; turn: 0 | 1; winner: 0 | 1 | null; draw: boolean },
  viewerId: string | null,
  game: string,
  now: number,
): DuelViewBase {
  const idx = viewerId ? s.players.findIndex((p) => p.id === viewerId) : -1;
  return {
    game,
    code: s.code,
    now,
    started: s.started,
    players: s.players.map((p) => ({ id: p.id, name: p.name })),
    turn: s.turn,
    winner: s.winner,
    draw: s.draw,
    you: idx === 0 ? 0 : idx === 1 ? 1 : null,
    isHost: !!viewerId && viewerId === s.hostId,
  };
}
