import { useEffect, useRef, useState, useCallback } from 'react';

export type EngineInfo = {
  depth: number;
  score: number | null; // centipawns from white perspective
  mate: number | null;
  pv: string[];
  multipv: number;
  nodes: number;
  nps: number;
  time: number;
};

export type EngineLine = {
  multipv: number;
  depth: number;
  score: number | null;
  mate: number | null;
  pv: string[];
};

type EngineState = {
  ready: boolean;
  thinking: boolean;
  bestMove: string | null;
  lines: EngineLine[];
  error: string | null;
};

export function useStockfish() {
  const workerRef = useRef<Worker | null>(null);
  const [state, setState] = useState<EngineState>({
    ready: false,
    thinking: false,
    bestMove: null,
    lines: [],
    error: null,
  });

  const optionsRef = useRef({
    depth: 15,
    multipv: 3,
    threads: 1,
    hash: 16,
  });

  useEffect(() => {
    // Use BASE_URL so the worker and WASM load correctly under GitHub Pages subdirectory
    const base = import.meta.env.BASE_URL || '/';
    const workerUrl = `${base}stockfish.js`;
    const worker = new Worker(workerUrl);
    workerRef.current = worker;

    worker.onmessage = (e) => {
      const line = e.data as string;
      if (typeof line !== 'string') return;

      if (line === 'uciok') {
        worker.postMessage('isready');
      } else if (line === 'readyok') {
        setState((s) => ({ ...s, ready: true, error: null }));
      } else if (line.startsWith('bestmove')) {
        const parts = line.split(' ');
        const move = parts[1];
        setState((s) => ({ ...s, thinking: false, bestMove: move === '(none)' ? null : move }));
      } else if (line.startsWith('info')) {
        parseInfo(line);
      }
    };

    worker.onerror = (err) => {
      setState((s) => ({ ...s, error: 'Engine error: ' + err.message, ready: false }));
    };

    worker.postMessage('uci');

    return () => {
      worker.terminate();
    };
  }, []);

  const parseInfo = (line: string) => {
    const tokens = line.split(' ');
    let depth = 0;
    let score: number | null = null;
    let mate: number | null = null;
    let multipv = 1;
    let pv: string[] = [];
    let nodes = 0;
    let nps = 0;
    let time = 0;

    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] === 'depth') depth = parseInt(tokens[++i]);
      else if (tokens[i] === 'multipv') multipv = parseInt(tokens[++i]);
      else if (tokens[i] === 'score') {
        const type = tokens[++i];
        if (type === 'cp') score = parseInt(tokens[++i]);
        else if (type === 'mate') mate = parseInt(tokens[++i]);
      } else if (tokens[i] === 'nodes') nodes = parseInt(tokens[++i]);
      else if (tokens[i] === 'nps') nps = parseInt(tokens[++i]);
      else if (tokens[i] === 'time') time = parseInt(tokens[++i]);
      else if (tokens[i] === 'pv') {
        pv = tokens.slice(i + 1);
        break;
      }
    }

    if (depth > 0 && (score !== null || mate !== null)) {
      setState((s) => {
        const lines = [...s.lines];
        const existing = lines.findIndex((l) => l.multipv === multipv);
        const newLine: EngineLine = { multipv, depth, score, mate, pv };
        if (existing >= 0) lines[existing] = newLine;
        else lines.push(newLine);
        lines.sort((a, b) => a.multipv - b.multipv);
        return { ...s, lines: lines.slice(0, optionsRef.current.multipv) };
      });
    }
  };

  const analyze = useCallback((fen: string, depth?: number, multipv?: number) => {
    const worker = workerRef.current;
    if (!worker || !state.ready) return;

    const d = depth ?? optionsRef.current.depth;
    const mp = multipv ?? optionsRef.current.multipv;

    setState((s) => ({ ...s, thinking: true, bestMove: null, lines: [] }));

    worker.postMessage('stop');
    worker.postMessage(`setoption name MultiPV value ${mp}`);
    worker.postMessage(`position fen ${fen}`);
    worker.postMessage(`go depth ${d}`);
  }, [state.ready]);

  const stop = useCallback(() => {
    workerRef.current?.postMessage('stop');
    setState((s) => ({ ...s, thinking: false }));
  }, []);

  const setOption = useCallback((name: string, value: number | string) => {
    workerRef.current?.postMessage(`setoption name ${name} value ${value}`);
    if (name === 'MultiPV') optionsRef.current.multipv = Number(value);
    if (name === 'Threads') optionsRef.current.threads = Number(value);
    if (name === 'Hash') optionsRef.current.hash = Number(value);
  }, []);

  return {
    ...state,
    analyze,
    stop,
    setOption,
  };
}
