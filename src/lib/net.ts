import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { type DataConnection } from 'peerjs';
import { cleanChat, cleanName, getClientId } from './util';

export type GameKey = 'virus' | 'puzzle';

export interface ClientInfo {
  clientId: string;
  name: string;
}

export interface JoinResult<S> {
  state: S;
  admit: boolean;
  reason?: string;
}

export interface OnlineConfig<S, V, A> {
  game: GameKey;
  create: (code: string, host: ClientInfo, now: number) => S;
  join: (state: S, client: ClientInfo, now: number) => JoinResult<S>;
  leave: (state: S, clientId: string, now: number) => S;
  act: (state: S, clientId: string, action: A, now: number) => S;
  tick: (state: S, now: number) => S;
  view: (state: S, viewer: string, ctx: { code: string; game: GameKey }) => V;
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L, O
const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/;

export function makeCode(): string {
  let out = '';
  for (let i = 0; i < 4; i++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return out;
}

export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .replace(/O/g, 'Q') // people read O for Q rarely; keep simple: strip non alphabet
    .slice(0, 4);
}

export function isCode(s: string): boolean {
  return CODE_RE.test(s);
}

export function peerIdFor(game: GameKey, code: string): string {
  return `dpd1-${game}-${code}`;
}

function describeError(err: any): string {
  const type = err?.type || '';
  if (type === 'browser-incompatible') return 'This browser cannot open a direct connection. Try Chrome or Safari.';
  if (type === 'network') return 'No connection to the room service. Check your internet and try again.';
  if (type === 'server-error') return 'The room service is busy. Try again in a moment.';
  if (type === 'peer-unavailable') return 'No open table with that code.';
  if (type === 'unavailable-id') return 'That room code is already in use.';
  if (type === 'webrtc') return 'The direct connection could not be opened on this network.';
  return 'The connection failed. Check your internet and try again.';
}

export interface HostRoom<S, V, A> {
  status: 'starting' | 'open' | 'error';
  code: string | null;
  error: string | null;
  view: V | null;
  connections: number;
  sendAction: (action: A) => void;
}

export function useHostRoom<S, V, A>(cfg: OnlineConfig<S, V, A>, name: string): HostRoom<S, V, A> {
  const [status, setStatus] = useState<'starting' | 'open' | 'error'>('starting');
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<V | null>(null);
  const [connections, setConnections] = useState(0);

  const stateRef = useRef<S | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const connsRef = useRef<Map<string, DataConnection>>(new Map());
  const connClientRef = useRef<WeakMap<DataConnection, string>>(new WeakMap());
  const codeRef = useRef('');
  const hostRef = useRef<ClientInfo>({ clientId: getClientId(), name: cleanName(name) });
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;
  const nameRef = useRef(name);
  nameRef.current = name;
  const lastBeatRef = useRef(0);
  const stoppedRef = useRef(false);
  hostRef.current.name = cleanName(name);

  const broadcast = useCallback((updateHostView = true) => {
    const s = stateRef.current;
    if (!s) return;
    if (import.meta.env.DEV) (window as unknown as { __dpHostState?: S }).__dpHostState = s;
    const c = cfgRef.current;
    // Guests who are no longer seated in the state (kicked, or dropped by "deal again") lose their seat.
    const seated = (s as unknown as { players?: Array<{ id: string }> }).players;
    if (Array.isArray(seated)) {
      for (const [otherId, otherConn] of Array.from(connsRef.current.entries())) {
        if (seated.some((p) => p.id === otherId)) continue;
        connsRef.current.delete(otherId);
        setConnections(connsRef.current.size);
        try {
          otherConn.send({ t: 'denied', reason: 'You were removed from the table.' });
          window.setTimeout(() => {
            try {
              otherConn.close();
            } catch {
              /* ignore */
            }
          }, 600);
        } catch {
          /* ignore */
        }
      }
    }
    for (const [cid, conn] of connsRef.current) {
      if (conn.open) {
        try {
          conn.send({ t: 'view', view: c.view(s, cid, { code: codeRef.current, game: c.game }) });
        } catch {
          /* the close handler will clean up */
        }
      }
    }
    if (updateHostView) {
      setView(c.view(s, hostRef.current.clientId, { code: codeRef.current, game: c.game }));
    }
  }, []);

  const applyLocal = useCallback(
    (fn: (s: S, now: number) => S) => {
      const s = stateRef.current;
      if (!s) return;
      const next = fn(s, Date.now());
      if (next !== s) {
        stateRef.current = next;
        broadcast();
      }
    },
    [broadcast],
  );

  useEffect(() => {
    stoppedRef.current = false;
    let attempts = 0;

    const openRoom = () => {
      const c = cfgRef.current;
      const codeTry = makeCode();
      codeRef.current = codeTry;
      const peer = new Peer(peerIdFor(c.game, codeTry), { debug: 0 });
      peerRef.current = peer;
      let opened = false;

      peer.on('open', () => {
        if (stoppedRef.current || opened) return;
        opened = true;
        const host: ClientInfo = { clientId: getClientId(), name: cleanName(nameRef.current) };
        hostRef.current = host;
        stateRef.current = c.create(codeTry, host, Date.now());
        setCode(codeTry);
        setStatus('open');
        broadcast();
      });

      peer.on('connection', (conn) => {
        conn.on('data', (raw: any) => {
          const s = stateRef.current;
          if (!s || !raw || typeof raw !== 'object') return;
          const cc = cfgRef.current;
          if (raw.t === 'hello') {
            const client: ClientInfo = { clientId: String(raw.clientId || '').slice(0, 40), name: cleanName(raw.name) };
            if (!client.clientId) return;
            const res = cc.join(s, client, Date.now());
            if (!res.admit) {
              try {
                conn.send({ t: 'denied', reason: res.reason || 'Could not join that table.' });
              } catch {
                /* ignore */
              }
              return;
            }
            const old = connsRef.current.get(client.clientId);
            connsRef.current.set(client.clientId, conn);
            connClientRef.current.set(conn, client.clientId);
            setConnections(connsRef.current.size);
            if (old && old !== conn) {
              try {
                old.close();
              } catch {
                /* ignore */
              }
            }
            stateRef.current = res.state;
            broadcast();
          } else if (raw.t === 'action') {
            const cid = connClientRef.current.get(conn);
            if (!cid || connsRef.current.get(cid) !== conn) return;
            const next = cc.act(stateRef.current as S, cid, raw.action, Date.now());
            if (next !== stateRef.current) {
              stateRef.current = next;
              broadcast();
            }
          }
        });

        const drop = () => {
          const cid = connClientRef.current.get(conn);
          const s = stateRef.current;
          if (!cid || !s) return;
          if (connsRef.current.get(cid) !== conn) return; // already replaced
          connsRef.current.delete(cid);
          setConnections(connsRef.current.size);
          const next = cfgRef.current.leave(s, cid, Date.now());
          if (next !== s) {
            stateRef.current = next;
            broadcast();
          }
        };
        conn.on('close', drop);
        conn.on('error', drop);
      });

      peer.on('disconnected', () => {
        if (!stoppedRef.current && !peer.destroyed) {
          try {
            peer.reconnect();
          } catch {
            /* ignore */
          }
        }
      });

      peer.on('error', (err: any) => {
        if (stoppedRef.current) return;
        if (!opened && err?.type === 'unavailable-id' && attempts < 6) {
          attempts += 1;
          try {
            peer.destroy();
          } catch {
            /* ignore */
          }
          openRoom();
          return;
        }
        if (!opened) {
          setStatus('error');
          setError(describeError(err));
        }
        // Errors after opening (network blips) are handled by PeerJS reconnection.
      });
    };

    openRoom();

    return () => {
      stoppedRef.current = true;
      for (const conn of connsRef.current.values()) {
        try {
          conn.close();
        } catch {
          /* ignore */
        }
      }
      connsRef.current.clear();
      try {
        peerRef.current?.destroy();
      } catch {
        /* ignore */
      }
      peerRef.current = null;
    };
  }, [broadcast]);

  // Engine ticker + heartbeat
  useEffect(() => {
    if (status !== 'open') return;
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (!s) return;
      const now = Date.now();
      const next = cfgRef.current.tick(s, now);
      if (next !== s) {
        stateRef.current = next;
        broadcast();
        lastBeatRef.current = now;
      } else if (now - lastBeatRef.current > 950) {
        lastBeatRef.current = now;
        broadcast(false);
        // keep the host's own clock re-synced cheaply
        setView(cfgRef.current.view(s, hostRef.current.clientId, { code: codeRef.current, game: cfgRef.current.game }));
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [status, broadcast]);

  const sendAction = useCallback(
    (action: A) => {
      applyLocal((s, now) => cfgRef.current.act(s, hostRef.current.clientId, action, now));
    },
    [applyLocal],
  );

  return { status, code, error, view, connections, sendAction };
}

export interface JoinRoom<S, V, A> {
  status: 'connecting' | 'connected' | 'reconnecting' | 'error';
  error: string | null;
  view: V | null;
  sendAction: (action: A) => void;
  retry: () => void;
}

export function useJoinRoom<S, V, A>(cfg: OnlineConfig<S, V, A>, code: string, name: string): JoinRoom<S, V, A> {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'reconnecting' | 'error'>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<V | null>(null);
  const [nonce, setNonce] = useState(0);
  const connRef = useRef<DataConnection | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;
  const clientRef = useRef<ClientInfo>({ clientId: getClientId(), name: cleanName(name) });
  const everConnectedRef = useRef(false);

  useEffect(() => {
    let stopped = false;
    let retryTimer: number | null = null;
    let attempts = 0;
    let peer: Peer | null = null;
    let conn: DataConnection | null = null;
    everConnectedRef.current = false;
    setStatus('connecting');
    setError(null);
    setView(null);
    clientRef.current = { clientId: getClientId(), name: cleanName(name) };

    const cleanupPeer = () => {
      try {
        conn?.close();
      } catch {
        /* ignore */
      }
      try {
        peer?.destroy();
      } catch {
        /* ignore */
      }
      conn = null;
      peer = null;
    };

    const scheduleRetry = () => {
      if (stopped) return;
      if (attempts >= 16) {
        setStatus('error');
        setError('The table went quiet. Check your connection, then retry.');
        cleanupPeer();
        return;
      }
      attempts += 1;
      retryTimer = window.setTimeout(connect, 1600);
    };

    const connect = () => {
      if (stopped) return;
      if (!peer || peer.destroyed) {
        peer = new Peer({ debug: 0 });
        peerRef.current = peer;
        peer.on('error', (err: any) => {
          if (stopped) return;
          const type = err?.type;
          if (type === 'peer-unavailable') {
            if (!everConnectedRef.current) {
              setStatus('error');
              setError(`No open table with the code ${code}. Check the code with whoever is hosting.`);
              cleanupPeer();
            }
            // if we were connected before, the host may be reconnecting: scheduleRetry is already running
          } else if (type === 'network' || type === 'webrtc' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
            if (status !== 'error') setStatus(everConnectedRef.current ? 'reconnecting' : 'connecting');
          } else if (type === 'browser-incompatible') {
            setStatus('error');
            setError(describeError(err));
            cleanupPeer();
          }
        });
        peer.on('open', () => {
          if (stopped) return;
          dial();
        });
      } else if (peer.open) {
        dial();
      } else {
        scheduleRetry();
      }
    };

    const dial = () => {
      if (stopped || !peer || !peer.open) return;
      try {
        conn = peer.connect(peerIdFor(cfgRef.current.game, code), { reliable: true, serialization: 'json' });
      } catch {
        scheduleRetry();
        return;
      }
      connRef.current = conn;
      conn.on('open', () => {
        if (stopped) return;
        try {
          conn!.send({ t: 'hello', clientId: clientRef.current.clientId, name: clientRef.current.name });
        } catch {
          /* ignore */
        }
      });
      conn.on('data', (raw: any) => {
        if (stopped || !raw || typeof raw !== 'object') return;
        if (raw.t === 'view') {
          if (!everConnectedRef.current) {
            everConnectedRef.current = true;
            attempts = 0;
          }
          setStatus('connected');
          setError(null);
          setView(raw.view);
        } else if (raw.t === 'denied') {
          stopped = true;
          setView(null);
          setStatus('error');
          setError(String(raw.reason || 'The host did not let that seat in.'));
          cleanupPeer();
        }
      });
      const onDrop = () => {
        if (stopped) return;
        if (connRef.current !== conn) return;
        conn = null;
        if (everConnectedRef.current) setStatus('reconnecting');
        if (retryTimer == null) scheduleRetry();
      };
      conn.on('close', onDrop);
      conn.on('error', onDrop);
      // If the dial does not open (host offline), peer-unavailable lands on the peer error handler.
    };

    connect();

    return () => {
      stopped = true;
      if (retryTimer != null) window.clearTimeout(retryTimer);
      cleanupPeer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, name, nonce, cfgRef.current.game]);

  const sendAction = useCallback((action: A) => {
    const conn = connRef.current;
    if (conn && conn.open) {
      try {
        conn.send({ t: 'action', action });
      } catch {
        /* drop: auto reconnect */
      }
    }
  }, []);

  return { status, error, view, sendAction, retry: () => setNonce((n) => n + 1) };
}

export function cleanMessage(raw: unknown): string {
  return cleanChat(raw);
}
