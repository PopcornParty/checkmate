import React from 'react';
import { Square, PieceSymbol } from 'chess.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

const PIECE_UNICODE: Record<string, string> = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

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
}) => {
  const board = fenToBoard(fen);

  const files = orientation === 'white' ? FILES : [...FILES].reverse();
  const ranks = orientation === 'white' ? [...RANKS].reverse() : RANKS;

  const handleSquareClick = (square: Square) => {
    if (promotionPending) return;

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

  return (
    <div className="chessboard-container">
      <div className={`chessboard ${orientation}`} role="grid" aria-label="Chessboard">
        {ranks.map((rank) =>
          files.map((file) => {
            const square = (file + rank) as Square;
            const piece = board[square];
            const isLight = (FILES.indexOf(file) + parseInt(rank)) % 2 === 0;
            const isSelected = selected === square;
            const isLastMove = lastMove && (lastMove.from === square || lastMove.to === square);
            const isLegal = legalDestinations.includes(square);
            const isCapture = captureDestinations.includes(square);
            const isKingInCheck =
              inCheck && piece && piece[1] === 'K' && piece[0] === turn;

            return (
              <div
                key={square}
                className={`square ${isLight ? 'light' : 'dark'} ${isSelected ? 'selected' : ''} ${isLastMove ? 'last-move' : ''} ${isKingInCheck ? 'check' : ''}`}
                onClick={() => handleSquareClick(square)}
                data-square={square}
                role="gridcell"
              >
                {piece && <span className="piece">{PIECE_UNICODE[piece] || piece}</span>}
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
