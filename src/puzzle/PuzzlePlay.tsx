import { useEffect, useMemo, useRef, useState } from 'react';
import { BOARD_CELLS, cellsAt, flippedIndex, orientationsOf, rotatedIndex } from './polyomino';
import { cn, fmtClock, fmtSeconds } from '../lib/util';
import type { PuzzleAction, PuzzleView } from './engine';
import { PieceShape } from './PieceShape';
import { IconFlip, IconRotate } from '../components/Icons';

export function clientCells(view: PuzzleView, pieceIdx: number, orient: number, anchor: number): number[] | null {
  const piece = view.puzzle?.pieces[pieceIdx];
  if (!piece) return null;
  const o = orientationsOf(piece.shape)[orient];
  if (!o) return null;
  return cellsAt(o, anchor);
}

export function PuzzlePlay({
  view,
  now,
  send,
  onResume,
}: {
  view: PuzzleView;
  now: number;
  send: (a: PuzzleAction) => void;
  onResume?: () => void;
}) {
  const puzzle = view.puzzle!;
  const [sel, setSel] = useState<{ piece: number; orient: number } | null>(null);
  const [miss, setMiss] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const autoSelRef = useRef<{ piece: number; orient: number } | null>(null);
  const missTimer = useRef<number | null>(null);

  const isMyTurn = !view.turnsOn || (!!view.me && view.activePlayerId === view.me.id);
  const turnLeft = Math.max(0, view.clock.turnEndsAt - now);
  const locked = view.phase === 'solving' && view.turnsOn && turnLeft <= view.lockMs;
  const canAct = view.phase === 'solving' && isMyTurn && !locked && !!view.me && view.me.connected;

  const owners = useMemo(() => {
    const arr = new Array<number>(BOARD_CELLS).fill(-1);
    view.placements.forEach((pl, i) => {
      if (!pl) return;
      const cells = clientCells(view, pl.piece, pl.orient, pl.anchor);
      if (cells) for (const c of cells) arr[c] = i;
    });
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.placements, puzzle]);

  // Selection bookkeeping: a lifted piece becomes selected once the lift lands; a placed piece drops the selection.
  useEffect(() => {
    const auto = autoSelRef.current;
    if (auto && !view.placements[auto.piece]) {
      autoSelRef.current = null;
      setSel(auto);
      return;
    }
    setSel((cur) => {
      if (!cur) return cur;
      if (view.placements[cur.piece]) return null;
      return cur;
    });
  }, [view.placements]);

  useEffect(() => {
    if (!canAct) {
      autoSelRef.current = null;
      setSel((cur) => (cur ? null : cur));
    }
  }, [canAct]);

  useEffect(() => {
    setSel(null);
    autoSelRef.current = null;
    setHover(null);
    setMiss(null);
  }, [view.puzzleIndex]);

  const validAnchors = useMemo(() => {
    const set = new Set<number>();
    if (!sel || !canAct) return set;
    if (view.placements[sel.piece]) return set;
    const taken = new Set<number>();
    view.placements.forEach((pl, i) => {
      if (!pl || i === sel.piece) return;
      const cs = clientCells(view, pl.piece, pl.orient, pl.anchor);
      cs?.forEach((c) => taken.add(c));
    });
    for (let a = 0; a < BOARD_CELLS; a++) {
      const cs = clientCells(view, sel.piece, sel.orient, a);
      if (!cs) continue;
      if (cs.every((c) => puzzle.cells[c] && !taken.has(c))) set.add(a);
    }
    return set;
  }, [sel, canAct, view, puzzle]);

  const ghost = useMemo(() => {
    const set = new Set<number>();
    if (!sel || hover == null || !canAct || !validAnchors.has(hover)) return set;
    const cs = clientCells(view, sel.piece, sel.orient, hover);
    cs?.forEach((c) => set.add(c));
    return set;
  }, [sel, hover, canAct, validAnchors, view]);

  const selectTray = (i: number) => {
    if (!canAct || view.placements[i]) return;
    setSel((cur) => (cur?.piece === i ? null : { piece: i, orient: 0 }));
  };

  const rotate = () => {
    if (!sel || !canAct) return;
    setSel({ ...sel, orient: rotatedIndex(puzzle.pieces[sel.piece].shape, sel.orient) });
  };
  const flip = () => {
    if (!sel || !canAct) return;
    setSel({ ...sel, orient: flippedIndex(puzzle.pieces[sel.piece].shape, sel.orient) });
  };

  const tapCell = (cellIdx: number) => {
    const owner = owners[cellIdx];
    if (owner >= 0) {
      if (!canAct) return;
      const pl = view.placements[owner];
      if (!pl) return;
      autoSelRef.current = { piece: owner, orient: pl.orient };
      send({ type: 'lift', piece: owner });
      return;
    }
    if (!sel || !canAct) return;
    if (validAnchors.has(cellIdx)) {
      send({ type: 'place', piece: sel.piece, orient: sel.orient, anchor: cellIdx });
    } else {
      setMiss(cellIdx);
      if (missTimer.current) window.clearTimeout(missTimer.current);
      missTimer.current = window.setTimeout(() => setMiss(null), 320);
    }
  };

  useEffect(() => {
    if (!canAct || !sel) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'r' || e.key === 'R') {
        setSel((s) => (s ? { ...s, orient: rotatedIndex(puzzle.pieces[s.piece].shape, s.orient) } : s));
      } else if (e.key === 'f' || e.key === 'F') {
        setSel((s) => (s ? { ...s, orient: flippedIndex(puzzle.pieces[s.piece].shape, s.orient) } : s));
      } else if (e.key === 'Escape') {
        setSel(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canAct, sel, puzzle]);

  const countdownLeft = view.clock.countdownEndsAt - now;
  const puzzleLeft = Math.max(0, view.clock.puzzleEndsAt - now);
  const shownPuzzleMs =
    view.phase === 'solving'
      ? puzzleLeft
      : view.phase === 'handoff'
        ? (view.clock.pausedRemainingMs ?? view.settings.puzzleMs)
        : view.settings.puzzleMs;
  const urgent = view.phase === 'solving' && puzzleLeft <= 30000;

  const cols = puzzle.pieces.length <= 3 ? puzzle.pieces.length : puzzle.pieces.length === 4 ? 4 : 3;
  const solvedCount = view.puzzleTimes.length;

  return (
    <div className="pz-play">
      <div className="pz-head">
        <div className="pz-head-left">
          <div className="pz-count">
            Puzzle <b>{view.puzzleIndex + 1}</b> of {view.totalPuzzles}
          </div>
          <div className="pz-pips" aria-hidden="true">
            {Array.from({ length: view.totalPuzzles }, (_, i) => (
              <span
                key={i}
                className={cn(
                  'pz-pip',
                  i < solvedCount && 'done',
                  i === view.puzzleIndex && view.phase !== 'ended' && 'now',
                  view.results && !view.results.success && view.results.failedAt === i + 1 && 'fail',
                )}
              />
            ))}
          </div>
        </div>
        <div className="pz-head-right">
          <span className={cn('pz-clock display num', urgent && 'urgent')}>{fmtClock(shownPuzzleMs)}</span>
          <span className="pz-clock-label">{view.phase === 'handoff' ? 'clock paused' : 'this puzzle'}</span>
        </div>
      </div>

      {view.turnsOn && (
        <div className={cn('turnbar', isMyTurn && view.phase === 'solving' && 'mine', locked && 'locked')}>
          <div className="turn-row">
            <div className="seat-pips" aria-hidden="true">
              {view.players.map((p, i) => (
                <span
                  key={p.id}
                  className={cn(
                    'seat-pip',
                    i === view.activeSeat && view.phase !== 'ended' && 'on',
                    p.id === view.me?.id && 'me',
                    !p.connected && 'off',
                  )}
                >
                  {i + 1}
                  {p.solved > 0 && <i className="seat-solved">{p.solved}</i>}
                </span>
              ))}
            </div>
            <div className="turn-status">
              {view.phase === 'handoff'
                ? `Passing to ${view.activeName}`
                : view.phase === 'countdown'
                  ? `First turn: ${view.activeName}`
                  : view.phase === 'solving'
                    ? isMyTurn
                      ? locked
                        ? 'Hands off, the table is turning'
                        : 'Your turn'
                      : `${view.activeName}’s turn`
                    : `Turn: ${view.activeName}`}
              {view.phase === 'solving' && <span className="turn-count num">{fmtSeconds(turnLeft)}</span>}
            </div>
          </div>
          {view.phase === 'solving' && (
            <div className="turn-progress">
              <span
                className={cn('turn-fill', isMyTurn && 'mine', locked && 'locked')}
                style={{ width: `${Math.min(100, (turnLeft / view.settings.turnMs) * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}

      <div className="pz-boardwrap">
        <div className="pz-board" role="group" aria-label="Puzzle board" onPointerLeave={() => setHover(null)}>
          {Array.from({ length: BOARD_CELLS }, (_, i) => {
            if (!puzzle.cells[i]) return <div key={i} className="pz-cell void" data-cell={i} aria-hidden="true" />;
            const owner = owners[i];
            return (
              <button
                key={i}
                type="button"
                tabIndex={-1}
                data-cell={i}
                className={cn(
                  'pz-cell',
                  owner >= 0 ? `filled pc-${puzzle.pieces[owner].color}` : 'slot',
                  owner >= 0 && sel?.piece === owner && 'sel-owned',
                  validAnchors.has(i) && 'anchor',
                  ghost.has(i) && 'ghost',
                  miss === i && 'miss',
                )}
                onClick={() => tapCell(i)}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse' && canAct && sel) setHover(i);
                }}
                aria-label={
                  owner >= 0
                    ? `Cell ${i + 1}, filled by piece ${owner + 1}`
                    : validAnchors.has(i) && sel
                      ? `Cell ${i + 1}, place piece ${sel.piece + 1} here`
                      : `Cell ${i + 1}, empty`
                }
              >
                {validAnchors.has(i) && <span className="anchor-ring" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {view.phase === 'countdown' && (
          <div className="pz-overlay">
            <div className="ov-countdown">
              <span className="stamp stamp-felt stamp-b">Puzzle {view.puzzleIndex + 1}</span>
              <div className="ov-big display num">{Math.max(1, Math.ceil(countdownLeft / 1000))}</div>
              <p className="ov-line">
                {puzzle.cellCount} cells from {puzzle.pieces.length} piece{puzzle.pieces.length === 1 ? '' : 's'}, 3:00 on the
                clock.
              </p>
              <p className="ov-sub">
                {view.turnsOn ? `First turn: ${view.activeName}. Tap a tray piece, rotate it, tap the shape.` : 'Tap a tray piece, rotate it, tap the shape.'}
              </p>
            </div>
          </div>
        )}

        {view.phase === 'solved' && view.solvedInfo && (
          <div className="pz-overlay">
            <div className="ov-card paper paper-edge">
              <span className="stamp stamp-big stamp-b">Solved</span>
              <h3 className="display">{view.solvedInfo.byName} filled it.</h3>
              <p>
                <b>{fmtClock(view.solvedInfo.timeLeftMs)}</b> left on the clock, banked for the table.
              </p>
            </div>
          </div>
        )}

        {view.phase === 'failed' && (
          <div className="pz-overlay">
            <div className="ov-card paper paper-edge">
              <span className="stamp stamp-big stamp-v">Out of time</span>
              <h3 className="display">Puzzle {view.puzzleIndex + 1} beat the clock.</h3>
              <p>The prize is gone. Counting up what the table banked.</p>
            </div>
          </div>
        )}

        {view.phase === 'handoff' && (
          <div className="pz-overlay handoff">
            <div className="ov-card paper">
              <span className="stamp stamp-ink">Pass the phone</span>
              <h3 className="display">Hand it to {view.activeName}.</h3>
              <p>
                The puzzle clock is paused at <b>{fmtClock(view.clock.pausedRemainingMs ?? 0)}</b>. Everyone else, hands
                off until {view.activeName} taps below.
              </p>
              <button className="btn btn-brass btn-lg btn-block" onClick={onResume}>
                I’m {view.activeName}, start my turn
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="pz-controls">
        <button className="btn btn-brass btn-sm" disabled={!sel || !canAct} onClick={rotate} aria-keyshortcuts="R">
          <IconRotate width={18} height={18} />
          Rotate
        </button>
        <button className="btn btn-brass btn-sm" disabled={!sel || !canAct} onClick={flip} aria-keyshortcuts="F">
          <IconFlip width={18} height={18} />
          Flip
        </button>
        <button className="btn btn-line-felt btn-sm" disabled={!sel} onClick={() => setSel(null)}>
          Deselect
        </button>
      </div>

      <div className="pz-tray" style={{ ['--cols' as string]: cols }}>
        {puzzle.pieces.map((pc, i) => {
          const placed = !!view.placements[i];
          const isSel = sel?.piece === i;
          const ors = orientationsOf(pc.shape);
          const cell = ors[0].w >= 5 ? 10 : 12;
          const size = ors[0].cells.length;
          return (
            <button
              key={i}
              type="button"
              className={cn('tray-piece', placed && 'placed', isSel && 'sel', `pc-${pc.color}`)}
              data-piece={i}
              data-orient={isSel ? sel!.orient : 0}
              disabled={placed || !canAct}
              aria-pressed={isSel}
              aria-label={
                placed
                  ? `Piece ${i + 1} is on the board`
                  : isSel
                    ? `Piece ${i + 1} selected, ${size} cells`
                    : `Pick up piece ${i + 1}, ${size} cells`
              }
              onClick={() => selectTray(i)}
            >
              <PieceShape shape={pc.shape} orient={isSel ? sel!.orient : 0} color={pc.color} cell={cell} />
              {placed && <span className="tray-tag">placed</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
