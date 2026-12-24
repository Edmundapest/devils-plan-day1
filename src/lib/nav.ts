import { gameById, gamePath, type GameDef } from '../catalog';

export type Route =
  | { name: 'home' }
  | { name: 'about' }
  | { name: 'season'; season: number }
  | { name: 'day'; season: number; day: number }
  | { name: 'game'; season: number; day: number; gameId: string };

export type NavIntent = 'host' | 'join' | 'local' | 'device' | 'solo' | null;

interface PendingIntent {
  gameId: string;
  intent: NavIntent;
  code?: string | null;
}

let pending: PendingIntent | null = null;

export function primeGameIntent(gameId: string, intent: NavIntent, code?: string | null): void {
  pending = { gameId, intent, code: code ?? null };
}

export function takeGameIntent(gameId: string): PendingIntent | null {
  if (pending && pending.gameId === gameId) {
    const out = pending;
    pending = null;
    return out;
  }
  return null;
}

export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '').split('?')[0];
  const parts = clean.split('/').filter(Boolean);
  if (parts.length === 0) return { name: 'home' };
  if (parts[0] === 'about') return { name: 'about' };
  const m = /^s([123])$/.exec(parts[0]);
  if (m) {
    const season = Number(m[1]);
    const dm = /^day([1-7])$/.exec(parts[1] || '');
    if (dm) {
      const day = Number(dm[1]);
      if (parts[2]) return { name: 'game', season, day, gameId: parts[2] };
      return { name: 'day', season, day };
    }
    return { name: 'season', season };
  }
  return { name: 'home' };
}

export function navigate(path: string): void {
  const target = '#' + (path.startsWith('/') ? path : '/' + path);
  if (window.location.hash === target) {
    window.scrollTo(0, 0);
    return;
  }
  window.location.hash = target;
}

export function goToGame(g: Pick<GameDef, 'id' | 'season' | 'day'>, intent: NavIntent = null, code?: string | null): void {
  primeGameIntent(g.id, intent, code);
  navigate(gamePath(g));
}

export function gameFromId(id: string): GameDef | undefined {
  return gameById(id);
}

export function backToDay(season: number, day: number): void {
  navigate(`/s${season}/day${day}`);
}
