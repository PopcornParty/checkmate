import { describe, it, expect, beforeEach } from 'vitest';
import { ChessGame } from './ChessGame';

describe('ChessGame', () => {
  let game: ChessGame;

  beforeEach(() => {
    game = new ChessGame();
  });

  it('starts in the standard position', () => {
    expect(game.getFen()).toContain('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq');
    expect(game.getTurn()).toBe('w');
  });

  it('plays a legal move', () => {
    const m = game.makeMove('e4');
    expect(m).not.toBeNull();
    expect(game.getFen()).toContain('4P3');
    expect(game.getTurn()).toBe('b');
  });

  it('rejects illegal moves', () => {
    expect(game.makeMove('e5')).toBeNull();
    expect(game.makeMove('Qd1')).toBeNull();
  });

  it('supports castling', () => {
    game.makeMove('e4');
    game.makeMove('e5');
    game.makeMove('Nf3');
    game.makeMove('Nc6');
    game.makeMove('Be2');
    game.makeMove('Nf6');
    game.makeMove('O-O');
    expect(game.getFen()).toContain('RK1');
  });

  it('supports en passant', () => {
    game.makeMove('e4');
    game.makeMove('a6');
    game.makeMove('e5');
    game.makeMove('d5');
    const m = game.makeMove('exd6');
    expect(m?.flags).toContain('e');
    expect(game.getFen()).toContain('2P4');
  });

  it('supports promotion', () => {
    game.reset('8/P7/8/8/8/8/8/4k2K w - - 0 1');
    const m = game.makeMove({ from: 'a7', to: 'a8', promotion: 'q' });
    expect(m?.promotion).toBe('q');
    expect(game.getFen()).toContain('Q7');
  });

  it('detects check', () => {
    game.reset('4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1');
    game.makeMove('Qe7');
    expect(game.isCheck()).toBe(true);
  });

  it('detects checkmate', () => {
    game.reset('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4');
    const m = game.makeMove('Qxf7');
    expect(m).not.toBeNull();
    expect(game.isCheckmate()).toBe(true);
  });

  it('detects stalemate', () => {
    game.reset('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(game.isStalemate()).toBe(true);
  });

  it('undo and redo', () => {
    game.makeMove('e4');
    const fen1 = game.getFen();
    game.undo();
    expect(game.getFen()).not.toBe(fen1);
    game.redo();
    expect(game.getFen()).toBe(fen1);
  });

  it('reset', () => {
    game.makeMove('e4');
    game.reset();
    expect(game.getFen()).toContain('rnbqkbnr/pppppppp');
    expect(game.getHistory().length).toBe(0);
  });

  it('loads valid PGN', () => {
    const ok = game.loadPgn('1. e4 e5 2. Nf3 Nc6');
    expect(ok).toBe(true);
    expect(game.getHistory().length).toBe(4);
  });

  it('rejects invalid PGN', () => {
    const ok = game.loadPgn('1. e4 e5 2. Nf3 Nf3');
    expect(ok).toBe(false);
  });

  it('loads valid FEN', () => {
    game.reset('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1');
    expect(game.getTurn()).toBe('b');
  });

  it('rejects invalid FEN', () => {
    expect(() => game.reset('not-a-fen')).toThrow();
  });

  it('converts UCI to SAN', () => {
    const san = game.uciToSan('e2e4');
    expect(san).toBe('e4');
  });

  it('variation exploration does not mutate original game', () => {
    game.makeMove('e4');
    const originalFen = game.getFen();
    const originalHistory = game.getHistory().length;

    const temp = new ChessGame(originalFen);
    temp.makeMove('e5');
    temp.makeMove('Nf3');
    expect(temp.getFen()).not.toBe(originalFen);
    expect(temp.isCheck()).toBe(false);

    expect(game.getFen()).toBe(originalFen);
    expect(game.getHistory().length).toBe(originalHistory);
  });

  it('variation can produce check and checkmate states', () => {
    game.reset('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4');
    const fen = game.getFen();
    const temp = new ChessGame(fen);
    const m = temp.makeMove('Qxf7');
    expect(m).not.toBeNull();
    expect(temp.isCheckmate()).toBe(true);
    expect(game.isCheckmate()).toBe(false);
  });
});
