import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconBook, IconLock, IconX } from './Icons';

/* ------------------------------ toasts ------------------------------ */

type ToastTone = '' | 'v' | 'good';
interface ToastItem {
  id: number;
  text: string;
  tone: ToastTone;
}

let toastSeq = 0;
const toastListeners = new Set<(t: ToastItem) => void>();

export function toast(text: string, tone: ToastTone = ''): void {
  const item: ToastItem = { id: ++toastSeq, text, tone };
  toastListeners.forEach((fn) => fn(item));
}

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const onToast = (t: ToastItem) => {
      setItems((cur) => [...cur.slice(-2), t]);
      window.setTimeout(() => {
        setItems((cur) => cur.filter((x) => x.id !== t.id));
      }, 2600);
    };
    toastListeners.add(onToast);
    return () => {
      toastListeners.delete(onToast);
    };
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ server clock ------------------------------ */

/** Returns a ticking clock aligned to the host's `serverNow` stamps. */
export function useServerClock(serverNow: number | undefined, intervalMs = 200) {
  const offsetRef = useRef(0);
  const [, force] = useState(0);
  useEffect(() => {
    if (typeof serverNow === 'number' && Number.isFinite(serverNow)) {
      offsetRef.current = serverNow - Date.now();
    }
  }, [serverNow]);
  useEffect(() => {
    const id = window.setInterval(() => force((n) => (n + 1) % 100000), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return { now: Date.now() + offsetRef.current, offset: offsetRef.current };
}

/** Simple ticking clock for local modes. */
export function useNow(intervalMs = 200): number {
  const [, force] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => force((n) => (n + 1) % 100000), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return Date.now();
}

function useOverlay(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('is-locked');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('is-locked');
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
}

/* ------------------------------ bottom sheet ------------------------------ */

export function Sheet({
  open,
  onClose,
  title,
  sub,
  children,
  labelledBy,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  sub?: ReactNode;
  children: ReactNode;
  labelledBy?: string;
}) {
  useOverlay(open, onClose);
  if (!open) return null;
  const titleId = labelledBy || 'sheet-title';
  return createPortal(
    <div
      className="sheet-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined}>
        <div className="sheet-grip" aria-hidden="true" />
        {(title || sub) && (
          <div className="sheet-head">
            <div className="grow">
              {title && (
                <h2 className="sheet-title" id={titleId}>
                  {title}
                </h2>
              )}
              {sub && <p className="sheet-sub">{sub}</p>}
            </div>
            <button className="iconbtn on-paper" onClick={onClose} aria-label="Close">
              <IconX />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------ dialog ------------------------------ */

export function Dialog({
  open,
  title,
  children,
  actions,
  onClose,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  actions: ReactNode;
  onClose: () => void;
}) {
  useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title">
        <h2 id="dialog-title">{title}</h2>
        {children && <div className="dialog-body">{children}</div>}
        <div className="btn-row dialog-actions">{actions}</div>
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------ privacy gate (one-phone mode) ------------------------------ */

export function PrivacyGate({
  name,
  confirmLabel,
  onConfirm,
  onCancel,
  hint,
}: {
  name: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  hint?: string;
}) {
  return (
    <div className="screen felt-bg gate">
      <div className="wrap gate-inner">
        <div className="gate-lock" aria-hidden="true">
          <IconLock width={26} height={26} />
        </div>
        <p className="gate-kicker">Pass the phone</p>
        <h1 className="display gate-name">Hand it to {name}.</h1>
        <p className="gate-text">
          {hint || `Everyone else, look away. The next screen is for ${name} only.`}
        </p>
        <button className="btn btn-brass btn-lg btn-block" onClick={onConfirm} autoFocus>
          {confirmLabel}
        </button>
        <button className="btn btn-quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ connection screens ------------------------------ */

export function ConnectingScreen({
  title,
  label,
  error,
  onHome,
  onRulebook,
  onRetry,
}: {
  title: string;
  label?: string;
  error?: string | null;
  onHome: () => void;
  onRulebook?: () => void;
  onRetry?: () => void;
}) {
  return (
    <div className="screen felt-bg">
      <header className="topbar">
        <button className="iconbtn" onClick={onHome} aria-label="Back to the front door">
          <IconX />
        </button>
        <div className="topbar-mid grow">
          <div className="topbar-title">{title}</div>
        </div>
        {onRulebook && (
          <button className="iconbtn" onClick={onRulebook} aria-label="Open the rulebook">
            <IconBook />
          </button>
        )}
      </header>
      <div className="wrap screen-body">
        <div className="conn-card paper">
          {error ? (
            <>
              <h2 className="display card-title-big">That didn’t connect.</h2>
              <p className="card-note">{error}</p>
              <div className="stack-sm" style={{ marginTop: 16 }}>
                {onRetry && (
                  <button className="btn btn-ink btn-block" onClick={onRetry}>
                    Try again
                  </button>
                )}
                <button className="btn btn-line btn-block" onClick={onHome}>
                  Back to the front door
                </button>
              </div>
            </>
          ) : (
            <Spinner label={label || 'Setting the table…'} />
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ inline name editor (local host seat) ------------------------------ */

export function InlineNameEditor({
  value,
  label,
  hint,
  inputId,
  onCommit,
}: {
  value: string;
  label: string;
  hint?: string;
  inputId: string;
  onCommit: (name: string) => boolean;
}) {
  const [v, setV] = useState(value);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setV(value);
  }, [value]);
  const commit = () => {
    const t = v.trim();
    if (!t) {
      setV(value);
      return;
    }
    if (t !== value) {
      const ok = onCommit(t);
      if (!ok) setV(value);
    }
  };
  return (
    <div className="host-name-row">
      <label className="field-label" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        className="input"
        value={v}
        maxLength={16}
        autoComplete="nickname"
        autoCapitalize="words"
        enterKeyHint="done"
        onChange={(e) => setV(e.target.value.slice(0, 16))}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
      />
      {hint && <p className="card-note">{hint}</p>}
    </div>
  );
}

/* ------------------------------ misc ------------------------------ */

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="waiting-block" role="status" aria-live="polite">
      <svg className="spin" width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="rgba(243,231,206,.25)" strokeWidth="3" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="var(--brass)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {label && <p>{label}</p>}
    </div>
  );
}

export function NameField({
  value,
  onChange,
  onFelt,
}: {
  value: string;
  onChange: (v: string) => void;
  onFelt?: boolean;
}) {
  return (
    <div className="field">
      <label htmlFor="player-name">Your name</label>
      <input
        id="player-name"
        className={`input ${onFelt ? 'on-felt' : ''}`}
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 16))}
        placeholder="What should the table call you?"
        autoComplete="nickname"
        autoCapitalize="words"
        enterKeyHint="done"
        maxLength={16}
      />
    </div>
  );
}
