import React, { useState, useEffect } from 'react';
import { Analysis } from './components/Analysis';
import { getSavedGames, deleteGame, type SavedGame } from './lib/storage';
import './App.css';

type Page = 'home' | 'analysis' | 'settings' | 'help';

type Settings = {
  depth: number;
  multipv: number;
  autoAnalyze: boolean;
  showCoords: boolean;
  theme: 'classic' | 'green' | 'blue';
  evalPerspective: 'white' | 'side';
};

const DEFAULT_SETTINGS: Settings = {
  depth: 15,
  multipv: 3,
  autoAnalyze: true,
  showCoords: true,
  theme: 'classic',
  evalPerspective: 'white',
};

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem('checkmate-settings');
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [page, setPage] = useState<Page>('home');
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [saved, setSaved] = useState<SavedGame[]>([]);
  const [analysisKey, setAnalysisKey] = useState(0);
  const [startFen, setStartFen] = useState<string | undefined>();
  const [startPgn, setStartPgn] = useState<string | undefined>();
  const [importOpen, setImportOpen] = useState<'pgn' | 'fen' | null>(null);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');

  useEffect(() => {
    setSaved(getSavedGames());
  }, [page]);

  useEffect(() => {
    localStorage.setItem('checkmate-settings', JSON.stringify(settings));
  }, [settings]);

  const startNew = (fen?: string, pgn?: string) => {
    setStartFen(fen);
    setStartPgn(pgn);
    setAnalysisKey((k) => k + 1);
    setPage('analysis');
  };

  const handleImportConfirm = () => {
    const text = importText.trim();
    if (!text) {
      setImportError('Empty input');
      return;
    }
    if (importOpen === 'pgn') {
      if (!text.includes('1.') && !text.includes('[Event') && text.split(/\s+/).length < 2) {
        setImportError('Does not look like PGN');
        return;
      }
      startNew(undefined, text);
      setImportOpen(null);
      setImportText('');
      setImportError('');
    } else if (importOpen === 'fen') {
      const parts = text.split(/\s+/);
      if (parts.length < 4 || !parts[0].includes('/')) {
        setImportError('Invalid FEN format');
        return;
      }
      startNew(text, undefined);
      setImportOpen(null);
      setImportText('');
      setImportError('');
    }
  };

  const loadStudy = (g: SavedGame) => {
    if (g.pgn && g.pgn.trim()) startNew(undefined, g.pgn);
    else startNew(g.fen);
  };

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Delete study "${name}"?`)) {
      deleteGame(id);
      setSaved(getSavedGames());
    }
  };

  return (
    <div className="app">
      <header className="header">
        <div className="logo" onClick={() => setPage('home')}>CHECKMATE</div>
        <nav>
          <button onClick={() => setPage('home')}>Home</button>
          <button onClick={() => startNew()}>Analysis</button>
          <button onClick={() => setPage('settings')}>Settings</button>
          <button onClick={() => setPage('help')}>Help</button>
        </nav>
      </header>

      <main>
        {page === 'home' && (
          <Home
            onNew={() => startNew()}
            onImportPgn={() => { setImportOpen('pgn'); setImportText(''); setImportError(''); }}
            onLoadFen={() => { setImportOpen('fen'); setImportText(''); setImportError(''); }}
            saved={saved}
            onLoad={loadStudy}
            onDelete={handleDelete}
          />
        )}
        {page === 'analysis' && (
          <Analysis
            key={analysisKey}
            initialFen={startFen}
            initialPgn={startPgn}
            onBack={() => setPage('home')}
          />
        )}
        {page === 'settings' && (
          <SettingsPage settings={settings} setSettings={setSettings} />
        )}
        {page === 'help' && <Help />}
      </main>

      {importOpen && (
        <div className="modal-overlay" onClick={() => setImportOpen(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{importOpen === 'pgn' ? 'Import PGN' : 'Load FEN'}</h3>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={importOpen === 'pgn' ? 'Paste a full PGN game…' : 'Paste a FEN string…'}
              rows={importOpen === 'pgn' ? 8 : 4}
            />
            {importError && <p className="error">{importError}</p>}
            <div className="modal-actions">
              <button className="primary" onClick={handleImportConfirm}>
                {importOpen === 'pgn' ? 'Import & Analyze' : 'Load Position'}
              </button>
              <button onClick={() => setImportOpen(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      <footer className="footer">
        <p>
          CHECKMATE — Chess Study & Analysis Tool. Engine assistance should only be used where permitted.
          Using an engine secretly in competitive games is cheating.
        </p>
      </footer>
    </div>
  );
}

function Home({
  onNew,
  onImportPgn,
  onLoadFen,
  saved,
  onLoad,
  onDelete,
}: {
  onNew: () => void;
  onImportPgn: () => void;
  onLoadFen: () => void;
  saved: SavedGame[];
  onLoad: (g: SavedGame) => void;
  onDelete: (id: string, name: string) => void;
}) {
  return (
    <div className="home">
      <h1>CHECKMATE</h1>
      <p className="tagline">Professional Chess Analysis & Study Studio</p>
      <div className="actions">
        <button className="primary" onClick={onNew}>New Analysis</button>
        <button onClick={onImportPgn}>Import PGN</button>
        <button onClick={onLoadFen}>Load FEN</button>
      </div>

      <div className="saved-section">
        <h2>Saved Studies</h2>
        {saved.length === 0 ? (
          <p className="empty">No saved studies yet. Start an analysis and save it.</p>
        ) : (
          <ul className="saved-list">
            {saved.map((g) => (
              <li key={g.id}>
                <button className="linkish" onClick={() => onLoad(g)}>{g.name}</button>
                <span className="meta">{new Date(g.updated).toLocaleString()}</span>
                <button className="small danger" onClick={() => onDelete(g.id, g.name)}>Delete</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="features">
        <div className="feature">
          <h3>Full Chess Rules</h3>
          <p>Castling, en passant, promotion, check, mate, draws — all handled correctly with chess.js.</p>
        </div>
        <div className="feature">
          <h3>Stockfish Engine</h3>
          <p>Real local WebAssembly Stockfish 19 (lite) running in a Web Worker. No server required.</p>
        </div>
        <div className="feature">
          <h3>Study & Review</h3>
          <p>Import games, explore variations, evaluate positions, and save studies locally.</p>
        </div>
      </div>
      <div className="warning">
        <strong>Important:</strong> This tool is for study, training, and post-game analysis.
        Do not use engine assistance in rated or competitive games unless explicitly allowed.
      </div>
    </div>
  );
}

function SettingsPage({
  settings,
  setSettings,
}: {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
}) {
  const update = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }));

  return (
    <div className="settings">
      <h2>Settings</h2>
      <div className="setting-row">
        <label>Default analysis depth (plies)</label>
        <input
          type="number"
          min={1}
          max={30}
          value={settings.depth}
          onChange={(e) => update({ depth: Math.max(1, Math.min(30, +e.target.value || 15)) })}
        />
        <span className="hint">Higher depth is stronger but slower. 20 plies ≈ 10 full moves.</span>
      </div>
      <div className="setting-row">
        <label>MultiPV (variations)</label>
        <input
          type="number"
          min={1}
          max={5}
          value={settings.multipv}
          onChange={(e) => update({ multipv: Math.max(1, Math.min(5, +e.target.value || 3)) })}
        />
      </div>
      <div className="setting-row">
        <label>
          <input
            type="checkbox"
            checked={settings.autoAnalyze}
            onChange={(e) => update({ autoAnalyze: e.target.checked })}
          />{' '}
          Automatically analyze after moves
        </label>
      </div>
      <div className="setting-row">
        <label>
          <input
            type="checkbox"
            checked={settings.showCoords}
            onChange={(e) => update({ showCoords: e.target.checked })}
          />{' '}
          Show board coordinates
        </label>
      </div>
      <div className="setting-row">
        <label>Board theme</label>
        <select value={settings.theme} onChange={(e) => update({ theme: e.target.value as Settings['theme'] })}>
          <option value="classic">Classic</option>
          <option value="green">Green</option>
          <option value="blue">Blue</option>
        </select>
      </div>
      <div className="setting-row">
        <button onClick={() => setSettings(DEFAULT_SETTINGS)}>Reset to defaults</button>
      </div>
      <p className="hint">Settings are saved in your browser and apply to new analyses.</p>
    </div>
  );
}

function Help() {
  return (
    <div className="help">
      <h2>How to use CHECKMATE</h2>
      <ul>
        <li>Click a piece to select it; legal destinations are highlighted. Click a destination to move.</li>
        <li>Or type algebraic moves (Nf3, e4, Qxd5, O-O) in the move box.</li>
        <li>Use Undo / Redo / Flip Board / Reset.</li>
        <li>Import PGN or Load FEN from the home page or the analysis panel.</li>
        <li>Engine analysis starts automatically once Stockfish is ready. Adjust depth and MultiPV in the panel or Settings.</li>
        <li>Click “Explore” on a variation to step through it without changing the main game.</li>
        <li>Save studies locally — they persist across refreshes.</li>
        <li>All analysis runs in your browser. No accounts, no server.</li>
      </ul>
      <p>
        Depth is measured in plies (half-moves). A depth of 20 is approximately 10 full moves.
        The lite single-threaded Stockfish is very strong but not the full NNUE network.
      </p>
      <p className="warning" style={{ marginTop: '1rem' }}>
        Engine assistance is for study, training, and games where it is explicitly permitted.
        Do not use it for secret help in competitive play.
      </p>
    </div>
  );
}
