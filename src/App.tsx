import React, { useState } from 'react';
import { Analysis } from './components/Analysis';
import './App.css';

type Page = 'home' | 'analysis' | 'settings' | 'help';

export default function App() {
  const [page, setPage] = useState<Page>('home');

  return (
    <div className="app">
      <header className="header">
        <div className="logo" onClick={() => setPage('home')}>CHECKMATE</div>
        <nav>
          <button onClick={() => setPage('analysis')}>Analysis</button>
          <button onClick={() => setPage('settings')}>Settings</button>
          <button onClick={() => setPage('help')}>Help</button>
        </nav>
      </header>

      <main>
        {page === 'home' && <Home onNewAnalysis={() => setPage('analysis')} />}
        {page === 'analysis' && <Analysis />}
        {page === 'settings' && <Settings />}
        {page === 'help' && <Help />}
      </main>

      <footer className="footer">
        <p>CHECKMATE — Chess Study & Analysis Tool. Engine assistance should only be used where permitted. Using an engine secretly in competitive games is cheating.</p>
      </footer>
    </div>
  );
}

function Home({ onNewAnalysis }: { onNewAnalysis: () => void }) {
  return (
    <div className="home">
      <h1>CHECKMATE</h1>
      <p className="tagline">Professional Chess Analysis & Study Studio</p>
      <div className="actions">
        <button className="primary" onClick={onNewAnalysis}>New Analysis</button>
        <button>Import PGN</button>
        <button>Load FEN</button>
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
        <strong>Important:</strong> This tool is for study, training, and post-game analysis. Do not use engine assistance in rated or competitive games unless explicitly allowed.
      </div>
    </div>
  );
}

function Settings() {
  return (
    <div className="settings">
      <h2>Settings</h2>
      <p>Board theme, engine depth, MultiPV, coordinates, sounds — coming in full implementation.</p>
      <p>Defaults: Depth 15, MultiPV 3, lite single-threaded Stockfish for maximum compatibility.</p>
    </div>
  );
}

function Help() {
  return (
    <div className="help">
      <h2>How to use CHECKMATE</h2>
      <ul>
        <li>Click pieces to select and move. Legal moves are highlighted.</li>
        <li>Use Undo / Redo / Flip Board.</li>
        <li>Import PGN or FEN to load games or positions.</li>
        <li>Engine analysis starts automatically. Increase depth for stronger lines.</li>
        <li>All data stays in your browser. No accounts needed.</li>
      </ul>
      <p>Depth is measured in plies (half-moves). Higher depth takes more time. The lite engine is extremely strong but not the full NNUE network.</p>
    </div>
  );
}
