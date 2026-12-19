import React, { useState, useRef } from 'react';
import { Square, PieceSymbol } from 'chess.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

const PIECE_UNICODE: Record<string, string> = {
  wK: '\u2654', wQ: '\u2655', wR: '\u2656', wB: '\u2657', wN: '\u2658', wP: '\u2659',
  bK: '\u265a', bQ: '\u265b', bR: '\u265c', bB: '\u265d', bN: '\u265e', bP: '\u265f',
};

export type BoardTheme = 'classic' | 'green' | 'blue';

interface ChessboardProps {
  fen: string;
  orientation: 'white' | 'black';
  lastMove?: { from: Square; to: Square } | null;
  legalDestinations?: Square[];
  captureDestinations?: Square[];
  onMove: (from: Square, to: Square, promotion?: PieceSymbol) => void;
  showCoordinates?: boolean;
  inCheck?: boolean;
  turn?: 'w' | 'b';
  selected: Square | null;
  onSelect: (sq: Square | null) => void;
  promotionPending?: { from: Square; to: Square } | null;
  onPromotionChoose?: (piece: PieceSymbol) => void;
  theme?: BoardTheme;
}

export const Chessboard: React.FC<ChessboardProps> = ({
  fen,
  orientation,
  lastMove,
  legalDestinations = [],
  captureDestinations = [],
  onMove,
  showCoordinates = true,
  inCheck = false,
  turn = 'w',
  selected,
  onSelect,
  promotionPending,
  onPromotionChoose,
  theme = 'classic',
}) => {
  const board = fenToBoard(fen);
  const boardRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<{ from: Square; x: number; y: number } | null>(null);

  const files = orientation === 'white' ? FILES : [...FILES].reverse();
  const ranks = orientation === 'white' ? [...RANKS].reverse() : RANKS;

  const squareFromPoint = (clientX: number, clientY: number): Square | null => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return null;
    const fileIdx = Math.floor((x / rect.width) * 8);
    const rankIdx = Math.floor((y / rect.height) * 8);
    const file = files[fileIdx];
    const rank = ranks[rankIdx];
    if (!file || !rank) return null;
    return (file + rank) as Square;
  };

  const handlePointerDown = (e: React.PointerEvent, square: Square) => {
    if (promotionPending) return;
    const piece = board[square];
    const isFriendly = piece && piece[0] === turn;
    if (!isFriendly) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    onSelect(square);
    setDragging({ from: square, x: e.clientX, y: e.clientY });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    e.preventDefault();
    setDragging((d) => d && { ...d, x: e.clientX, y: e.clientY });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragging) return;
    e.preventDefault();
    const to = squareFromPoint(e.clientX, e.clientY);
    const from = dragging.from;
    setDragging(null);
    if (to && to !== from) {
      onMove(from, to);
    }
    // If released on same square, selection remains (click-to-move fallback)
  };

  const handleSquareClick = (square: Square) => {
    if (promotionPending || dragging) return;
    const piece = board[square];
    const isFriendly = piece && piece[0] === turn;

    if (selected) {
      if (selected === square) {
        onSelect(null);
        return;
      }
      if (isFriendly) {
        onSelect(square);
        return;
      }
      onMove(selected, square);
    } else if (isFriendly) {
      onSelect(square);
    }
  };

  const draggedPiece = dragging ? board[dragging.from] : null;

  return (
    <div className={`chessboard-container theme-${theme}`} style={{ touchAction: "none" }}>
      <div
        ref={boardRef}
        className={`chessboard ${orientation} theme-${theme}`}
        role="grid"
        aria-label="Chessboard"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setDragging(null)}
      >
        {ranks.map((rank) =>
          files.map((file) => {
            const square = (file + rank) as Square;
            const piece = board[square];
            const isLight = (FILES.indexOf(file) + parseInt(rank)) % 2 === 0;
            const isSelected = selected === square;
            const isLastMove = lastMove && (lastMove.from === square || lastMove.to === square);
            const isLegal = legalDestinations.includes(square);
            const isCapture = captureDestinations.includes(square);
            const isKingInCheck = inCheck && piece && piece[1] === 'K' && piece[0] === turn;
            const hidePiece = dragging?.from === square;

            return (
              <div
                key={square}
                className={`square ${isLight ? 'light' : 'dark'} ${isSelected ? 'selected' : ''} ${isLastMove ? 'last-move' : ''} ${isKingInCheck ? 'check' : ''}`}
                onClick={() => handleSquareClick(square)}
                onPointerDown={(e) => handlePointerDown(e, square)}
                data-square={square}
                role="gridcell"
              >
                {piece && !hidePiece && <span className="piece">{PIECE_UNICODE[piece] || piece}</span>}
                {isLegal && !isCapture && <div className="legal-dot" />}
                {isCapture && <div className="capture-ring" />}
                {showCoordinates && file === (orientation === 'white' ? 'a' : 'h') && (
                  <span className="coord rank">{rank}</span>
                )}
                {showCoordinates && rank === (orientation === 'white' ? '1' : '8') && (
                  <span className="coord file">{file}</span>
                )}
              </div>
            );
          })
        )}
      </div>

      {dragging && draggedPiece && (
        <div
          className="drag-piece"
          style={{ left: dragging.x, top: dragging.y }}
        >
          {PIECE_UNICODE[draggedPiece]}
        </div>
      )}

      {promotionPending && onPromotionChoose && (
        <div className="promotion-overlay">
          <div className="promotion-dialog">
            <p>Promote to:</p>
            {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((p) => (
              <button key={p} onClick={() => onPromotionChoose(p)} className="promo-btn">
                {PIECE_UNICODE[(turn === 'w' ? 'w' : 'b') + p.toUpperCase()]}
                <span>{p.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

function fenToBoard(fen: string): Record<Square, string | null> {
  const board: Record<string, string | null> = {};
  const rows = fen.split(' ')[0].split('/');
  for (let r = 0; r < 8; r++) {
    let file = 0;
    for (const char of rows[r]) {
      if (isNaN(parseInt(char))) {
        const color = char === char.toUpperCase() ? 'w' : 'b';
        const type = char.toUpperCase();
        const square = FILES[file] + (8 - r);
        board[square] = color + type;
        file++;
      } else {
        file += parseInt(char);
      }
    }
  }
  return board as Record<Square, string | null>;
}
