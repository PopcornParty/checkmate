import { describe, it, expect } from 'vitest';
import { ChessGame } from './ChessGame';

function validatePgn(pgn: string): { ok: true } | { ok: false; error: string } {
  try {
    const g = new ChessGame();
    if (!g.loadPgn(pgn)) return { ok: false, error: 'Invalid or illegal PGN. No moves were loaded.' };
    if (g.getHistory().length === 0 && !pgn.includes('[')) {
      return { ok: false, error: 'PGN contained no playable moves.' };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Failed to parse PGN' };
  }
}

function validateFen(fen: string): { ok: true } | { ok: false; error: string } {
  try {
    const g = new ChessGame();
    g.reset(fen);
    g.getLegalMoves();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Invalid FEN' };
  }
}

describe('home-page validation', () => {
  it('accepts a valid PGN', () => {
    const r = validatePgn('1. e4 e5 2. Nf3 Nc6');
    expect(r.ok).toBe(true);
  });

  it('rejects an illegal PGN', () => {
    const r = validatePgn('1. e4 e5 2. Nf3 Nf3');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('Invalid');
  });

  it('rejects empty or malformed PGN', () => {
    const r = validatePgn('not a game');
    expect(r.ok).toBe(false);
  });

  it('accepts a valid FEN', () => {
    const r = validateFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1');
    expect(r.ok).toBe(true);
  });

  it('rejects an invalid FEN', () => {
    const r = validateFen('not-a-fen');
    expect(r.ok).toBe(false);
  });

  it('rejects a FEN with an impossible board', () => {
    const r = validateFen('8/8/8/8/8/8/8/8 w - - 0 1');
    expect(r.ok).toBe(false);
  });
});
