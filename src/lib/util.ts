import { gameByPlayable, gamePath } from '../catalog';

export function uid(prefix = ''): string {
  return prefix + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/** m:ss from milliseconds (rounded up so a running clock never shows 0:00 before it ends) */
export function fmtClock(ms: number, ceil = true): string {
  const clamped = Math.max(0, ms);
  const total = ceil ? Math.ceil(clamped / 1000) : Math.floor(clamped / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function fmtSeconds(ms: number): string {
  return (Math.max(0, ms) / 1000).toFixed(1) + 's';
}

export function fmtMinutesLabel(min: number): string {
  if (min === 1) return '1 minute';
  if (min % 1 !== 0) return `${min} min`;
  return `${min} minutes`;
}

export function fmtTotal(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function fmtWon(n: number): string {
  return '₩' + n.toLocaleString('en-US');
}

export function cleanName(raw: unknown): string {
  const s = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);
  return s || 'Guest';
}

export function cleanChat(raw: unknown): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
}

export function saveName(n: string): void {
  try {
    localStorage.setItem('dpd1-name', n.trim().slice(0, 16));
  } catch {
    /* private mode */
  }
}

export function getSavedName(): string {
  try {
    return localStorage.getItem('dpd1-name') || '';
  } catch {
    return '';
  }
}

export function getClientId(): string {
  try {
    let id = sessionStorage.getItem('dpd1-cid');
    if (!id) {
      id = 'c' + uid();
      sessionStorage.setItem('dpd1-cid', id);
    }
    return id;
  } catch {
    return 'c' + uid();
  }
}

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export function roomUrl(code: string, game?: string): string {
  const u = new URL(window.location.href);
  u.search = `?room=${encodeURIComponent(code)}${game ? `&game=${encodeURIComponent(game)}` : ''}`;
  const meta = game ? gameByPlayable(game) : undefined;
  u.hash = meta ? `#${gamePath(meta)}` : '';
  return u.toString();
}

export function entryFromUrl(): { code: string; game: string | null } | null {
  try {
    const p = new URLSearchParams(window.location.search);
    const c = (p.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (c.length !== 4) return null;
    const g = p.get('game');
    return { code: c, game: g && /^[a-z-]+$/.test(g) ? g : null };
  } catch {
    return null;
  }
}

export function clearRoomFromUrl(): void {
  try {
    const u = new URL(window.location.href);
    if (u.searchParams.has('room')) {
      u.searchParams.delete('room');
      const q = u.searchParams.toString();
      window.history.replaceState(null, '', u.pathname + (q ? '?' + q : '') + u.hash);
    }
  } catch {
    /* ignore */
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export async function shareLink(title: string, text: string, url: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return 'shared';
    }
  } catch (e: any) {
    if (e && e.name === 'AbortError') return 'failed';
  }
  return (await copyText(url)) ? 'copied' : 'failed';
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}
