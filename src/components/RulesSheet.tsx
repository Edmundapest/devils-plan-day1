import type { GameDef } from '../catalog';
import { Sheet } from './ui';

export function RulesSheet({ open, onClose, meta }: { open: boolean; onClose: () => void; meta: GameDef }) {
  return (
    <Sheet open={open} onClose={onClose} title={meta.title} sub={`${meta.slot} · ${meta.players}`}>
      <p className="rs-tag">{meta.tagline}</p>
      <p className="rs-brief">{meta.brief}</p>
      <h3 className="rs-h">How it plays</h3>
      <ul className="rs-list">
        {meta.how.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
      {meta.adapted && (
        <p className="pick-note rs-adapted">
          <b>At this table.</b> {meta.adapted}
        </p>
      )}
    </Sheet>
  );
}
