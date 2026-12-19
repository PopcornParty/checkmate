import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { ChessGame } from '../lib/ChessGame';
import { Chessboard, type BoardTheme } from './Chessboard';
import { useStockfish } from '../hooks/useStockfish';
import { Square, PieceSymbol } from 'chess.js';
import { saveGame } from '../lib/storage';

type Settings = {
  depth: number;
  multipv: number;
  autoAnalyze: boolean;
  showCoords: boolean;
  theme: BoardTheme;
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

export const Analysis: React.FC<{
  initialFen?: string;
  initialPgn?: string;
  initialSavedId?: string;
  theme?: BoardTheme;
  onBack?: () => void;
}> = ({ initialFen, initialPgn, initialSavedId, theme: themeProp, onBack }) => {
  const [game] = useState(() => {
    const g = new ChessGame();
    if (initialPgn) g.loadPgn(initialPgn);
    else if (initialFen) g.reset(initialFen);
    return g;
  });
  const [state, setState] = useState(game.getState());
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [settings, setSettings] = useState<Settings>(() => {
    const s = loadSettings();
    return themeProp ? { ...s, theme: themeProp } : s;
  });
  const [selected, setSelected] = useState<Square | null>(null);
  const [promotionPending, setPromotionPending] = useState<{ from: Square; to: Square } | null>(null);
  const [algInput, setAlgInput] = useState('');
  const [algError, setAlgError] = useState('');
  const [importMode, setImportMode] = useState<'none' | 'pgn' | 'fen'>('none');
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [studyName, setStudyName] = useState('Untitled Study');
  const [savedId, setSavedId] = useState<string | null>(initialSavedId ?? null);
  const [message, setMessage] = useState('');
  const [exploring, setExploring] = useState(false);
  const [exploreMoves, setExploreMoves] = useState<string[]>([]);
  const [exploreIdx, setExploreIdx] = useState(0);

  const engine = useStockfish();
  const lastAnalyzedKey = useRef<string>('');

  const updateState = useCallback(() => {
    setState(game.getState());
    setSelected(null);
    setPromotionPending(null);
  }, [game]);

  useEffect(() => {
    if (!engine.ready || !settings.autoAnalyze || exploring) return;
    const fen = state.fen;
    const key = `${fen}|${settings.depth}|${settings.multipv}`;
    if (key === lastAnalyzedKey.current) return;
    lastAnalyzedKey.current = key;
    engine.analyze(fen, settings.depth, settings.multipv);
  }, [engine.ready, state.fen, settings.autoAnalyze, settings.depth, settings.multipv, exploring]);

  useEffect(() => {
    localStorage.setItem('checkmate-settings', JSON.stringify(settings));
  }, [settings]);

  const tryMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    const moves = game.getLegalMoves(from);
    const legal = moves.find((m) => m.to === to);
    if (!legal) return false;
    if (legal.promotion && !promotion) {
      setPromotionPending({ from, to });
      return true;
    }
    const result = game.makeMove({ from, to, promotion: promotion ?? legal.promotion });
    if (result) {
      updateState();
      setAlgError('');
      return true;
    }
    return false;
  };

  const handlePromotionChoose = (piece: PieceSymbol) => {
    if (!promotionPending) return;
    tryMove(promotionPending.from, promotionPending.to, piece);
  };

  const handleAlgebraic = () => {
    const text = algInput.trim();
    if (!text) return;
    const result = game.makeMove(text);
    if (result) {
      updateState();
      setAlgInput('');
      setAlgError('');
    } else {
      setAlgError(`Illegal or ambiguous move: ${text}`);
    }
  };

  const handleUndo = () => { if (game.undo()) updateState(); };
  const handleRedo = () => { if (game.redo()) updateState(); };
  const handleReset = () => {
    game.reset();
    updateState();
    setExploring(false);
  };

  const handleLoadPgn = () => {
    const text = importText.trim();
    if (!text) {
      setImportError('Empty PGN');
      return;
    }
    try {
      const temp = new ChessGame();
      if (!temp.loadPgn(text) || (temp.getHistory().length === 0 && !text.includes('['))) {
        setImportError('Invalid or empty PGN. Position unchanged.');
        return;
      }
      if (game.loadPgn(text)) {
        updateState();
        setImportMode('none');
        setImportText('');
        setImportError('');
        setMessage('PGN loaded');
      } else {
        setImportError('Failed to apply PGN. Position unchanged.');
      }
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Invalid PGN. Position unchanged.');
    }
  };

  const handleLoadFen = () => {
    const text = importText.trim();
    if (!text) {
      setImportError('Empty FEN');
      return;
    }
    try {
      const temp = new ChessGame();
      temp.reset(text);
      // Confirm the position is legal by asking for moves
      temp.getLegalMoves();
      game.reset(text);
      updateState();
      setImportMode('none');
      setImportText('');
      setImportError('');
      setMessage('FEN loaded');
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Invalid FEN. Position unchanged.');
    }
  };

  const handleSave = () => {
    try {
      const saved = saveGame({
        id: savedId || undefined,
        name: studyName || 'Untitled Study',
        pgn: game.getPgn(),
        fen: state.fen,
      });
      setSavedId(saved.id);
      setMessage(`Saved: ${saved.name}`);
    } catch {
      setMessage('Could not save (storage unavailable)');
    }
  };

  const startExplore = (pv: string[]) => {
    setExploreMoves(pv);
    setExploreIdx(0);
    setExploring(true);
    setSelected(null);
  };

  const stepExplore = (dir: 1 | -1) => {
    setExploreIdx((i) => Math.max(0, Math.min(exploreMoves.length, i + dir)));
  };

  const preview = useMemo(() => {
    if (!exploring) return null;
    try {
      const temp = new ChessGame(state.fen);
      let last: { from: Square; to: Square } | null = null;
      for (let i = 0; i < exploreIdx && i < exploreMoves.length; i++) {
        const uci = exploreMoves[i];
        const from = uci.slice(0, 2) as Square;
        const to = uci.slice(2, 4) as Square;
        const promo = uci.length > 4 ? (uci[4] as PieceSymbol) : undefined;
        if (!temp.makeMove({ from, to, promotion: promo })) break;
        last = { from, to };
      }
      const st = temp.getState();
      return { ...st, lastMove: last };
    } catch {
      return null;
    }
  }, [exploring, exploreIdx, exploreMoves, state.fen]);

  const displayFen = preview?.fen ?? state.fen;
  const displayTurn = preview?.turn ?? state.turn;
  const displayInCheck = preview?.inCheck ?? state.inCheck;
  const displayCheckmate = preview?.isCheckmate ?? state.isCheckmate;
  const displayStalemate = preview?.isStalemate ?? state.isStalemate;
  const displayDraw = preview?.isDraw ?? state.isDraw;
  const displayGameOver = preview?.isGameOver ?? state.isGameOver;
  const displayLastMove = exploring ? (preview?.lastMove ?? null) : (state.history.length ? { from: state.history[state.history.length - 1].from, to: state.history[state.history.length - 1].to } : null);

  const legalMoves = selected && !exploring ? game.getLegalMoves(selected) : [];
  const legalDest = legalMoves.map((m) => m.to);
  const captureDest = legalMoves.filter((m) => m.captured).map((m) => m.to);
  const bestLine = engine.lines[0];

  return (
    <div className="analysis-page">
      <div className="board-section">
        {onBack && <button onClick={onBack} className="back-btn">← Home</button>}
        <Chessboard
          fen={displayFen}
          orientation={orientation}
          lastMove={displayLastMove}
          legalDestinations={exploring ? [] : legalDest}
          captureDestinations={exploring ? [] : captureDest}
          onMove={(from, to) => tryMove(from, to)}
          showCoordinates={settings.showCoords}
          inCheck={displayInCheck}
          turn={displayTurn}
          selected={exploring ? null : selected}
          onSelect={setSelected}
          promotionPending={promotionPending}
          onPromotionChoose={handlePromotionChoose}
          theme={settings.theme}
        />
        <div className="board-controls">
          <button onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>Flip Board</button>
          <button onClick={handleUndo} disabled={exploring}>Undo</button>
          <button onClick={handleRedo} disabled={exploring}>Redo</button>
          <button onClick={handleReset}>Reset</button>
          <label>
            <input
              type="checkbox"
              checked={settings.showCoords}
              onChange={(e) => setSettings((s) => ({ ...s, showCoords: e.target.checked }))}
            />{' '}Coords
          </label>
          <label>
            Theme{' '}
            <select
              value={settings.theme}
              onChange={(e) => setSettings((s) => ({ ...s, theme: e.target.value as BoardTheme }))}
            >
              <option value="classic">Classic</option>
              <option value="green">Green</option>
              <option value="blue">Blue</option>
            </select>
          </label>
        </div>
        <div className="alg-input">
          <input
            value={algInput}
            onChange={(e) => setAlgInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAlgebraic()}
            placeholder="Enter move (e.g. Nf3, e4, Qxd5)"
            disabled={exploring}
          />
          <button onClick={handleAlgebraic} disabled={exploring}>Play</button>
          {algError && <span className="error">{algError}</span>}
        </div>
        <div className="status">
          {displayCheckmate && 'Checkmate!'}
          {displayStalemate && 'Stalemate'}
          {displayDraw && !displayStalemate && 'Draw'}
          {displayInCheck && !displayGameOver && 'Check'}
          {!displayGameOver && ` ${displayTurn === 'w' ? 'White' : 'Black'} to move`}
          {exploring && ' (exploring variation)'}
        </div>
        {message && <div className="message">{message}</div>}
      </div>

      <div className="side-panel">
        <div className="engine-panel">
          <h3>Stockfish Analysis</h3>
          {!engine.ready && <p>Initializing engine…</p>}
          {engine.error && <p className="error">{engine.error}</p>}
          {engine.thinking && <p>Thinking… d{engine.depth || '?'} · {engine.nodes ? `${(engine.nodes / 1000).toFixed(0)}k nodes` : ''}</p>}
          {bestLine && (
            <div className="eval-bar" title="Evaluation from White’s perspective">
              <div
                className="eval-fill"
                style={{
                  width: bestLine.mate !== null
                    ? bestLine.mate > 0 ? '100%' : '0%'
                    : `${Math.max(2, Math.min(98, 50 + (bestLine.score || 0) / 15))}%`,
                }}
              />
            </div>
          )}
          {bestLine && (
            <div className="best-move">
              <strong>Best:</strong>{' '}
              {game.uciToSan(bestLine.pv[0] || '', state.fen)}{' '}
              {bestLine.mate !== null
                ? `#${bestLine.mate > 0 ? '+' : ''}${bestLine.mate}`
                : bestLine.score !== null
                ? (bestLine.score / 100).toFixed(2)
                : ''}
              <span className="depth"> depth {bestLine.depth} plies</span>
            </div>
          )}
          {engine.lines.map((line) => (
            <div key={line.multipv} className="engine-line">
              <span className="score">
                {line.mate !== null ? `#${line.mate}` : line.score !== null ? (line.score / 100).toFixed(2) : '-'}
              </span>
              <span className="pv">{line.pv.slice(0, 8).join(' ')}</span>
              <button className="small" onClick={() => startExplore(line.pv)}>Explore</button>
              <span className="depth">d{line.depth}</span>
            </div>
          ))}
          <div className="engine-controls">
            <label>
              Depth{' '}
              <input
                type="number"
                min={1}
                max={30}
                value={settings.depth}
                onChange={(e) => setSettings((s) => ({ ...s, depth: Math.max(1, Math.min(30, +e.target.value || 15)) }))}
                style={{ width: '4rem' }}
              />
            </label>
            <label>
              MultiPV{' '}
              <input
                type="number"
                min={1}
                max={5}
                value={settings.multipv}
                onChange={(e) => setSettings((s) => ({ ...s, multipv: Math.max(1, Math.min(5, +e.target.value || 3)) }))}
                style={{ width: '3rem' }}
              />
            </label>
            <button onClick={() => engine.analyze(state.fen, settings.depth, settings.multipv)}>Analyze</button>
            <button onClick={engine.stop}>Stop</button>
            <label>
              <input
                type="checkbox"
                checked={settings.autoAnalyze}
                onChange={(e) => setSettings((s) => ({ ...s, autoAnalyze: e.target.checked }))}
              />{' '}Auto
            </label>
          </div>
          {exploring && (
            <div className="explore-controls">
              <button onClick={() => stepExplore(-1)}>◀</button>
              <span>Variation {exploreIdx}/{exploreMoves.length}</span>
              <button onClick={() => stepExplore(1)}>▶</button>
              <button onClick={() => setExploring(false)}>Exit variation</button>
            </div>
          )}
        </div>

        <div className="import-panel">
          <h3>Study</h3>
          <input
            value={studyName}
            onChange={(e) => setStudyName(e.target.value)}
            placeholder="Study name"
          />
          <button onClick={handleSave}>{savedId ? 'Update Study' : 'Save Study'}</button>
          <button onClick={() => navigator.clipboard.writeText(game.getPgn())}>Copy PGN</button>
          <button onClick={() => navigator.clipboard.writeText(state.fen)}>Copy FEN</button>
          <div className="import-buttons">
            <button onClick={() => { setImportMode('pgn'); setImportText(''); setImportError(''); }}>Import PGN</button>
            <button onClick={() => { setImportMode('fen'); setImportText(''); setImportError(''); }}>Load FEN</button>
          </div>
          {importMode !== 'none' && (
            <div className="import-dialog">
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={importMode === 'pgn' ? 'Paste PGN…' : 'Paste FEN…'}
                rows={importMode === 'pgn' ? 6 : 3}
              />
              <button onClick={importMode === 'pgn' ? handleLoadPgn : handleLoadFen}>
                {importMode === 'pgn' ? 'Load PGN' : 'Load FEN'}
              </button>
              <button onClick={() => setImportMode('none')}>Cancel</button>
              {importError && <p className="error">{importError}</p>}
            </div>
          )}
        </div>

        <div className="history-panel">
          <h3>Move History</h3>
          <div className="moves">
            {state.history.map((move, i) => (
              <span key={i} className="move">
                {i % 2 === 0 && `${Math.floor(i / 2) + 1}. `}
                {move.san}{' '}
              </span>
            ))}
            {state.history.length === 0 && <em>No moves yet</em>}
          </div>
        </div>
      </div>
    </div>
  );
};
