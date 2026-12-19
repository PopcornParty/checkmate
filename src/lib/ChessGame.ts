import { Chess, Square, Move, PieceSymbol, Color } from 'chess.js';

export type GameState = {
  fen: string;
  history: Move[];
  turn: Color;
  inCheck: boolean;
  isGameOver: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isDraw: boolean;
};

export class ChessGame {
  private chess: Chess;
  private history: Move[] = [];
  private redoStack: Move[] = [];

  constructor(fen?: string) {
    this.chess = new Chess(fen);
  }

  getFen(): string {
    return this.chess.fen();
  }

  getHistory(): Move[] {
    return [...this.history];
  }

  getTurn(): Color {
    return this.chess.turn();
  }

  isCheck(): boolean {
    return this.chess.inCheck();
  }

  isCheckmate(): boolean {
    return this.chess.isCheckmate();
  }

  isStalemate(): boolean {
    return this.chess.isStalemate();
  }

  isDraw(): boolean {
    return this.chess.isDraw();
  }

  isGameOver(): boolean {
    return this.chess.isGameOver();
  }

  getLegalMoves(square?: Square): Move[] {
    return this.chess.moves({ square, verbose: true }) as Move[];
  }

  makeMove(move: string | { from: Square; to: Square; promotion?: PieceSymbol }): Move | null {
    try {
      const result = this.chess.move(move);
      if (result) {
        this.history.push(result);
        this.redoStack = [];
        return result;
      }
    } catch {
      // illegal
    }
    return null;
  }

  undo(): Move | null {
    const move = this.chess.undo();
    if (move) {
      this.history.pop();
      this.redoStack.push(move);
      return move;
    }
    return null;
  }

  redo(): Move | null {
    if (this.redoStack.length === 0) return null;
    const move = this.redoStack.pop()!;
    try {
      this.chess.move(move);
      this.history.push(move);
      return move;
    } catch {
      return null;
    }
  }

  reset(fen?: string) {
    this.chess = new Chess(fen);
    this.history = [];
    this.redoStack = [];
  }

  loadPgn(pgn: string): boolean {
    try {
      const temp = new Chess();
      temp.loadPgn(pgn);
      this.chess = temp;
      this.history = this.chess.history({ verbose: true }) as Move[];
      this.redoStack = [];
      return true;
    } catch {
      return false;
    }
  }

  getPgn(): string {
    return this.chess.pgn();
  }

  getState(): GameState {
    return {
      fen: this.getFen(),
      history: this.getHistory(),
      turn: this.getTurn(),
      inCheck: this.isCheck(),
      isGameOver: this.isGameOver(),
      isCheckmate: this.isCheckmate(),
      isStalemate: this.isStalemate(),
      isDraw: this.isDraw(),
    };
  }

  /** Convert UCI move to SAN without modifying the real game */
  uciToSan(uci: string, fen?: string): string {
    try {
      const temp = new Chess(fen ?? this.getFen());
      const from = uci.slice(0, 2) as Square;
      const to = uci.slice(2, 4) as Square;
      const promotion = uci.length > 4 ? (uci[4] as PieceSymbol) : undefined;
      const move = temp.move({ from, to, promotion });
      return move?.san ?? uci;
    } catch {
      return uci;
    }
  }
}
