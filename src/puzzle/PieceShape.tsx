import { PIECE_HEX, orientationsOf } from './polyomino';

/** A small preview of a piece in a given orientation. The anchor cell carries a dot. */
export function PieceShape({
  shape,
  orient,
  color,
  cell,
  showAnchor = true,
}: {
  shape: string;
  orient: number;
  color: string;
  cell: number;
  showAnchor?: boolean;
}) {
  const ors = orientationsOf(shape);
  const o = ors[orient] || ors[0];
  const on = new Map<string, boolean>();
  for (const [r, c] of o.cells) on.set(`${r},${c}`, true);
  const hex = PIECE_HEX[color] || '#E2B04A';
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < o.h; r++) {
    for (let c = 0; c < o.w; c++) {
      if (!on.has(`${r},${c}`)) continue;
      const isAnchor = r === o.anchor[0] && c === o.anchor[1];
      cells.push(
        <span
          key={`${r},${c}`}
          className="pshape-cell"
          style={{
            left: c * cell,
            top: r * cell,
            width: cell - 1.5,
            height: cell - 1.5,
            background: hex,
          }}
        >
          {showAnchor && isAnchor && <i className="pshape-dot" />}
        </span>,
      );
    }
  }
  return (
    <span className="pshape" style={{ width: o.w * cell - 1.5, height: o.h * cell - 1.5 }} aria-hidden="true">
      {cells}
    </span>
  );
}
