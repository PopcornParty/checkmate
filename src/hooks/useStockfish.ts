import { useEffect, useRef, useState, useCallback } from 'react';

export type EngineLine = {
  multipv: number;
  depth: number;
  score: number | null; // centipawns from White's perspective
  mate: number | null;  // positive = White mates, negative = Black mates
  pv: string[];         // UCI moves
  nodes?: number;
  nps?: number;
  time?: number;
};

type EngineState = {
  ready: boolean;
  thinking: boolean;
  bestMove: string | null;
  lines: EngineLine[];
  error: string | null;
  nodes: number;
  nps: number;
  time: number;
  depth: number;
};

export function useStockfish() {
  const workerRef = useRef<Worker | null>(null);
  const searchIdRef = useRef(0);
  const sideToMoveRef = useRef<'w' | 'b'>('w');
  const [state, setState] = useState<EngineState>({
    ready: false,
    thinking: false,
    bestMove: null,
    lines: [],
    error: null,
    nodes: 0,
    nps: 0,
    time: 0,
    depth: 0,
  });

  const optionsRef = useRef({
    depth: 15,
    multipv: 3,
  });

  useEffect(() => {
    const base = import.meta.env.BASE_URL || '/';
    const workerUrl = `${base}stockfish.js`;
    let worker: Worker;
    try {
      worker = new Worker(workerUrl);
    } catch (e) {
      setState((s) => ({ ...s, error: 'Failed to start engine worker', ready: false }));
      return;
    }
    workerRef.current = worker;

    const onMessage = (e: MessageEvent) => {
      const line = typeof e.data === 'string' ? e.data : '';
      if (!line) return;

      if (line === 'uciok') {
        worker.postMessage('isready');
      } else if (line === 'readyok') {
        setState((s) => ({ ...s, ready: true, error: null }));
      } else if (line.startsWith('bestmove')) {
        const parts = line.split(/\s+/);
        const move = parts[1];
        setState((s) => ({
          ...s,
          thinking: false,
          bestMove: move === '(none)' ? null : move,
        }));
      } else if (line.startsWith('info')) {
        parseInfo(line);
      }
    };

    worker.onmessage = onMessage;
    worker.onerror = (err) => {
      setState((s) => ({
        ...s,
        error: 'Engine error: ' + (err.message || 'unknown'),
        ready: false,
        thinking: false,
      }));
    };

    worker.postMessage('uci');

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const parseInfo = (line: string) => {
    const tokens = line.split(/\s+/);
    let depth = 0;
    let score: number | null = null;
    let mate: number | null = null;
    let multipv = 1;
    let pv: string[] = [];
    let nodes = 0;
    let nps = 0;
    let time = 0;

    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t === 'depth') depth = parseInt(tokens[++i] || '0', 10);
      else if (t === 'multipv') multipv = parseInt(tokens[++i] || '1', 10);
      else if (t === 'score') {
        const scoreType = tokens[++i] || '';
        const val = parseInt(tokens[++i] || '0', 10);
        if (scoreType === 'cp') score = val;
        else if (scoreType === 'mate') mate = val;
      } else if (t === 'nodes') nodes = parseInt(tokens[++i] || '0', 10);
      else if (t === 'nps') nps = parseInt(tokens[++i] || '0', 10);
      else if (t === 'time') time = parseInt(tokens[++i] || '0', 10);
      else if (t === 'pv') {
        pv = tokens.slice(i + 1).filter(Boolean);
        break;
      }
    }

    if (depth > 0 && (score !== null || mate !== null)) {
      setState((s) => {
        const side = sideToMoveRef.current;
        const whiteScore = score !== null ? (side === 'w' ? score : -score) : null;
        const whiteMate = mate !== null ? (side === 'w' ? mate : -mate) : null;

        const lines = [...s.lines];
        const idx = lines.findIndex((l) => l.multipv === multipv);
        const newLine: EngineLine = {
          multipv,
          depth,
          score: whiteScore,
          mate: whiteMate,
          pv,
          nodes,
          nps,
          time,
        };
        if (idx >= 0) lines[idx] = newLine;
        else lines.push(newLine);
        lines.sort((a, b) => a.multipv - b.multipv);
        return {
          ...s,
          lines: lines.slice(0, optionsRef.current.multipv),
          nodes: nodes || s.nodes,
          nps: nps || s.nps,
          time: time || s.time,
          depth: Math.max(depth, s.depth),
        };
      });
    }
  };

  const analyze = useCallback((fen: string, depth?: number, multipv?: number) => {
    const worker = workerRef.current;
    if (!worker) return;

    const d = depth ?? optionsRef.current.depth;
    const mp = multipv ?? optionsRef.current.multipv;
    optionsRef.current.depth = d;
    optionsRef.current.multipv = mp;

    const parts = fen.split(' ');
    sideToMoveRef.current = (parts[1] === 'b' ? 'b' : 'w');

    searchIdRef.current += 1;
    setState((s) => ({
      ...s,
      thinking: true,
      bestMove: null,
      lines: [],
      depth: 0,
      nodes: 0,
      nps: 0,
      time: 0,
      error: null,
    }));

    worker.postMessage('stop');
    worker.postMessage(`setoption name MultiPV value ${mp}`);
    worker.postMessage(`position fen ${fen}`);
    worker.postMessage(`go depth ${d}`);
  }, []);

  const stop = useCallback(() => {
    workerRef.current?.postMessage('stop');
    setState((s) => ({ ...s, thinking: false }));
  }, []);

  const setOption = useCallback((name: string, value: number | string) => {
    workerRef.current?.postMessage(`setoption name ${name} value ${value}`);
    if (name === 'MultiPV') optionsRef.current.multipv = Number(value);
  }, []);

  return {
    ...state,
    analyze,
    stop,
    setOption,
    options: optionsRef.current,
  };
}
