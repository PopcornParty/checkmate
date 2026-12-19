const STORAGE_KEY = 'checkmate-saved-games';

export type SavedGame = {
  id: string;
  name: string;
  pgn: string;
  fen: string;
  created: number;
  updated: number;
};

export function getSavedGames(): SavedGame[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveGame(game: Omit<SavedGame, 'id' | 'created' | 'updated'> & { id?: string }): SavedGame {
  const games = getSavedGames();
  const now = Date.now();
  const saved: SavedGame = {
    id: game.id || crypto.randomUUID(),
    name: game.name || 'Untitled Study',
    pgn: game.pgn,
    fen: game.fen,
    created: game.id ? games.find((g) => g.id === game.id)?.created || now : now,
    updated: now,
  };
  const idx = games.findIndex((g) => g.id === saved.id);
  if (idx >= 0) games[idx] = saved;
  else games.unshift(saved);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(games.slice(0, 50)));
  } catch (e) {
    throw new Error('Storage quota exceeded or unavailable');
  }
  return saved;
}

export function deleteGame(id: string) {
  try {
    const games = getSavedGames().filter((g) => g.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
  } catch {
    // ignore
  }
}

export function renameGame(id: string, name: string) {
  const games = getSavedGames();
  const g = games.find((x) => x.id === id);
  if (g) {
    g.name = name;
    g.updated = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
    } catch {
      // ignore
    }
  }
}
