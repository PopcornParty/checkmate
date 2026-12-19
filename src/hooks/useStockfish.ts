import { useEffect, useRef, useState, useCallback } from 'react';
import { StockfishSession, type EngineLine } from '../lib/stockfishSession';

export type { EngineLine };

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

function snapshot(session: StockfishSession): Omit<EngineState, 'ready' | 'error'> {
  return {
    thinking: session.thinking,
    bestMove: session.bestMove,
    lines: session.lines.slice(),
    nodes: session.nodes,
    nps: session.nps,
    time: session.time,
    depth: session.depth,
  };
}

export function useStockfish() {
  const sessionRef = useRef<StockfishSession | null>(null);
  if (!sessionRef.current) sessionRef.current = new StockfishSession();
  const session = sessionRef.current;

  const workerRef = useRef<Worker | null>(null);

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

  const sync = useCallback(() => {
    setState((s) => ({ ...s, ...snapshot(session) }));
  }, [session]);

  const post = useCallback((cmds: string[]) => {
    const worker = workerRef.current;
    if (!worker) return;
    for (const cmd of cmds) worker.postMessage(cmd);
  }, []);

  useEffect(() => {
    const base = import.meta.env.BASE_URL || '/';
    const workerUrl = `${base}stockfish.js`;
    let worker: Worker;
    try {
      worker = new Worker(workerUrl);
    } catch {
      setState((s) => ({ ...s, error: 'Failed to start engine worker', ready: false }));
      return;
    }
    workerRef.current = worker;

    const onMessage = (e: MessageEvent) => {
      const line = typeof e.data === 'string' ? e.data : '';
      if (!line) return;

      if (line === 'uciok') {
        worker.postMessage('isready');
        return;
      }
      if (line === 'readyok') {
        setState((s) => ({ ...s, ready: true, error: null }));
        return;
      }

      // Search lifecycle (bestmove / info) is handled by the session.
      // Commands returned here are the next search, started only after bestmove.
      const cmds = session.onMessage(line);
      post(cmds);
      sync();
    };

    worker.onmessage = onMessage;
    worker.onerror = (err) => {
      session.workerBusy = false;
      session.pending = null;
      session.discarded = true;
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
  }, [session, post, sync]);

  const analyze = useCallback((fen: string, depth?: number, multipv?: number) => {
    const cmds = session.analyze(fen, depth, multipv);
    post(cmds);
    sync();
  }, [session, post, sync]);

  const stop = useCallback(() => {
    const cmds = session.stop();
    post(cmds);
    sync();
  }, [session, post, sync]);

  const setOption = useCallback((name: string, value: number | string) => {
    workerRef.current?.postMessage(`setoption name ${name} value ${value}`);
    if (name === 'MultiPV') session.options.multipv = Number(value);
  }, [session]);

  return {
    ...state,
    analyze,
    stop,
    setOption,
    options: session.options,
  };
}
