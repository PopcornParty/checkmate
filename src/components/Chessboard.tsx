import React, { useState } from 'react';
import { Square } from '../lib/chess.js';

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
  legalMoves?: Square[];
  onMove: (from: Square, to: Square) => void;
  showCoordinates?: boolean;
  inCheck?: boolean;
}

export const Chessboard: React.FC<ChessboardProps> = ({
  fen,
  orientation,
  lastMove,
  legalMoves = [],
  onMove,
  showCoordinates = true,
  inCheck = false,
}) => {
  const [selected, setSelected] = useState<Square | null>(null);
  const board = fenToBoard(fen);

  const files = orientation === 'white' ? FILES : [...FILES].reverse();
  const ranks = orientation === 'white' ? [...RANKS].reverse() : RANKS;

  const handleSquareClick = (square: Square) => {
    if (selected) {
      if (selected === square) {
        setSelected(null);
      } else {
        onMove(selected, square);
        setSelected(null);
      }
    } else {
      const piece = board[square];
      if (piece) {
        setSelected(square);
      }
    }
  };

  return (
    <div className="chessboard-container">
      <div className={`chessboard ${orientation}`}>
        {ranks.map((rank) =>
          files.map((file) => {
            const square = (file + rank) as Square;
            const piece = board[square];
            const isLight = (FILES.indexOf(file) + parseInt(rank)) % 2 === 0;
            const isSelected = selected === square;
            const isLastMove = lastMove && (lastMove.from === square || lastMove.to === square);
            const isLegal = legalMoves.includes(square);
            const isKingInCheck = inCheck && piece && piece[1] === 'K' && piece[0] === (orientation === 'white' ? 'w' : 'b');

            return (
              <div
                key={square}
                className={`square ${isLight ? 'light' : 'dark'} ${isSelected ? 'selected' : ''} ${isLastMove ? 'last-move' : ''} ${isKingInCheck ? 'check' : ''}`}
                onClick={() => handleSquareClick(square)}
                data-square={square}
              >
                {piece && <span className="piece">{PIECE_UNICODE[piece] || piece}</span>}
                {isLegal && <div className="legal-dot" />}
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
