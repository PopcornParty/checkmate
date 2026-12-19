import { describe, it, expect, beforeEach } from 'vitest';
import { getSavedGames, saveGame, deleteGame, renameGame } from './storage';

const store: Record<string, string> = {};

beforeEach(() => {
  Object.keys(store).forEach((k) => delete store[k]);
  // Minimal localStorage mock
  const mock = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => { store[k] = v; },
    removeItem: (k: string) => { delete store[k]; },
    clear: () => { Object.keys(store).forEach((k) => delete store[k]); },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: mock, writable: true });
});

describe('storage', () => {
  it('saves and retrieves a study', () => {
    const saved = saveGame({ name: 'Test', pgn: '1. e4', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1' });
    const all = getSavedGames();
    expect(all.length).toBe(1);
    expect(all[0].id).toBe(saved.id);
    expect(all[0].name).toBe('Test');
  });

  it('updates an existing study instead of duplicating', () => {
    const first = saveGame({ name: 'A', pgn: '1. e4', fen: 'fen1' });
    saveGame({ id: first.id, name: 'A updated', pgn: '1. e4 e5', fen: 'fen2' });
    const all = getSavedGames();
    expect(all.length).toBe(1);
    expect(all[0].name).toBe('A updated');
    expect(all[0].pgn).toBe('1. e4 e5');
  });

  it('renames a study', () => {
    const saved = saveGame({ name: 'Old', pgn: '', fen: 'start' });
    renameGame(saved.id, 'New name');
    const all = getSavedGames();
    expect(all[0].name).toBe('New name');
  });

  it('deletes a study', () => {
    const saved = saveGame({ name: 'To delete', pgn: '', fen: 'x' });
    deleteGame(saved.id);
    expect(getSavedGames().length).toBe(0);
  });

  it('returns empty list when storage is unavailable', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: { getItem: () => { throw new Error('denied'); } },
      writable: true,
    });
    expect(getSavedGames()).toEqual([]);
  });
});
