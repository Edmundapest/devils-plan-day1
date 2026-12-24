import { useEffect, useRef, useState } from 'react';
import { Sheet } from './ui';

export interface ChatMessage {
  id: string;
  from: string;
  name: string;
  text: string;
  at: number;
}

export function ChatSheet({
  open,
  onClose,
  messages,
  meId,
  onSend,
  canSend,
  note,
  sub,
}: {
  open: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  meId: string | null;
  onSend: (text: string) => void;
  canSend: boolean;
  note?: string;
  sub?: string;
}) {
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [open, messages.length]);

  const submit = () => {
    const t = text.trim();
    if (!t || !canSend) return;
    onSend(t);
    setText('');
  };

  return (
    <Sheet open={open} onClose={onClose} title="Table talk" sub={sub || 'Say it out loud, or type it here.'}>
      <div className="chat-list" ref={listRef} aria-live="polite">
        {messages.length === 0 && (
          <p className="chat-empty">No one has said anything yet. Deals, rumours and accusations go here.</p>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`chat-msg ${m.from === meId ? 'mine' : ''}`}>
            <span className="chat-name">{m.from === meId ? 'You' : m.name}</span>
            <p>{m.text}</p>
          </div>
        ))}
      </div>
      {canSend ? (
        <form
          className="chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 240))}
            placeholder="Type a message"
            aria-label="Message"
            enterKeyHint="send"
            autoComplete="off"
          />
          <button className="btn btn-ink" type="submit" disabled={!text.trim()}>
            Send
          </button>
        </form>
      ) : (
        <p className="chat-note">{note || 'You can’t talk right now.'}</p>
      )}
    </Sheet>
  );
}

export function UnreadDot({ count }: { count: number }) {
  if (count <= 0) return null;
  return <span className="badge">{count > 9 ? '9+' : count}</span>;
}
