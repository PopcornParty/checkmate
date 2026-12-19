import React, { useState, useEffect, useCallback } from 'react';
import { ChessGame } from '../lib/ChessGame';
import { Chessboard } from './Chessboard';
import { useStockfish } from '../hooks/useStockfish';
import { Square } from '../lib/chess.js';

export const Analysis: React.FC = () => {
  const [game] = useState(() => new ChessGame());
  const [state, setState] = useState(game.getState());
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [showCoords, setShowCoords] = useState(true);
  const [pgnInput, setPgnInput] = useState('');
  const [fenInput, setFenInput] = useState('');
  const engine = useStockfish();

  const update = useCallback(() => {
    setState(game.getState());
    if (engine.ready) {
      engine.analyze(game.getFen());
    }
  }, [game, engine]);

  useEffect(() => {
    update();
  }, []);

  const handleMove = (from: Square, to: Square) => {
    const move = game.makeMove({ from, to });
    if (move) {
      update();
    }
  };

  const handleUndo = () => {
    if (game.undo()) update();
  };

  const handleRedo = () => {
    if (game.redo()) update();
  };

  const handleReset = () => {
    game.reset();
    update();
  };

  const handleLoadPgn = () => {
    if (game.loadPgn(pgnInput)) {
      update();
      setPgnInput('');
    } else {
      alert('Invalid PGN');
    }
  };

  const handleLoadFen = () => {
    try {
      game.reset(fenInput);
      update();
      setFenInput('');
    } catch {
      alert('Invalid FEN');
    }
  };

  const legalSquares = state.history.length >= 0 ? game.getLegalMoves().map(m => m.to) : [];

  return (
    <div className="analysis-page">
      <div className="board-section">
        <Chessboard
          fen={state.fen}
          orientation={orientation}
          lastMove={state.history.length ? { from: state.history[state.history.length-1].from, to: state.history[state.history.length-1].to } : null}
          legalMoves={legalSquares}
          onMove={handleMove}
          showCoordinates={showCoords}
          inCheck={state.inCheck}
        />
        <div className="board-controls">
          <button onClick={() => setOrientation(o => o === 'white' ? 'black' : 'white')}>Flip Board</button>
          <button onClick={handleUndo}>Undo</button>
          <button onClick={handleRedo}>Redo</button>
          <button onClick={handleReset}>Reset</button>
          <label>
            <input type="checkbox" checked={showCoords} onChange={e => setShowCoords(e.target.checked)} /> Coords
          </label>
        </div>
        <div className="status">
          {state.isCheckmate && 'Checkmate!'}
          {state.isStalemate && 'Stalemate'}
          {state.isDraw && 'Draw'}
          {state.inCheck && !state.isGameOver && 'Check'}
          {!state.isGameOver && ` ${state.turn === 'w' ? 'White' : 'Black'} to move`}
        </div>
      </div>

      <div className="side-panel">
        <div className="engine-panel">
          <h3>Stockfish Analysis</h3>
          {!engine.ready && <p>Initializing engine...</p>}
          {engine.error && <p className="error">{engine.error}</p>}
          {engine.thinking && <p>Thinking...</p>}
          {engine.lines[0] && (
            <div className="eval-bar">
              <div 
                className="eval-fill" 
                style={{ 
                  width: engine.lines[0].mate !== null 
                    ? '100%' 
                    : `${Math.max(5, Math.min(95, 50 + (engine.lines[0].score || 0) / 20))}%` 
                }}
              />
            </div>
          )}
          {engine.lines.map((line) => (
            <div key={line.multipv} className="engine-line">
              <span className="score">
                {line.mate !== null ? `#${line.mate}` : line.score !== null ? (line.score / 100).toFixed(2) : '-'}
              </span>
              <span className="pv">{line.pv.join(' ')}</span>
              <span className="depth">d{line.depth}</span>
            </div>
          ))}
          <div className="engine-controls">
            <button onClick={() => engine.analyze(state.fen, 18)}>Deeper</button>
            <button onClick={engine.stop}>Stop</button>
          </div>
        </div>

        <div className="import-panel">
          <h3>Import</h3>
          <textarea
            placeholder="Paste PGN"
            value={pgnInput}
            onChange={e => setPgnInput(e.target.value)}
            rows={4}
          />
          <button onClick={handleLoadPgn}>Load PGN</button>
          <input
            placeholder="FEN position"
            value={fenInput}
            onChange={e => setFenInput(e.target.value)}
          />
          <button onClick={handleLoadFen}>Load FEN</button>
          <button onClick={() => navigator.clipboard.writeText(game.getPgn())}>Copy PGN</button>
          <button onClick={() => navigator.clipboard.writeText(state.fen)}>Copy FEN</button>
        </div>

        <div className="history-panel">
          <h3>Move History</h3>
          <div className="moves">
            {state.history.map((move, i) => (
              <span key={i} className="move">
                {i % 2 === 0 && `${Math.floor(i/2)+1}. `}
                {move.san}{' '}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
