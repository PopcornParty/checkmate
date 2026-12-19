/**
 * Pure Stockfish search lifecycle.
 *
 * The worker is considered busy from the moment a `go` is sent until the
 * matching `bestmove` arrives. That flag is independent of the UI thinking
 * indicator, so a stop can clear the display immediately without allowing a
 * new search to start early.
 *
 * A new `go` is never sent while the worker is busy. Requests that arrive
 * during a search are queued (only the latest is kept) and started from the
 * bestmove handler once the previous search has fully finished.
 */

export type EngineLine = {
  multipv: number;
  depth: number;
  score: number | null;
  mate: number | null;
  pv: string[];
  nodes?: number;
  nps?: number;
  time?: number;
};

export type PendingSearch = {
  id: number;
  fen: string;
  depth: number;
  multipv: number;
};

export class StockfishSession {
  /** True while the worker has an outstanding search that has not returned bestmove. */
  workerBusy = false;
  searchId = 0;
  activeSearchId = 0;
  /** True when the outstanding search was stopped or superseded and must not update the UI. */
  discarded = false;
  pending: PendingSearch | null = null;
  sideToMove: 'w' | 'b' = 'w';
  currentFen = '';
  options = { depth: 15, multipv: 3 };

  thinking = false;
  bestMove: string | null = null;
  lines: EngineLine[] = [];
  nodes = 0;
  nps = 0;
  time = 0;
  depth = 0;

  analyze(fen: string, depth?: number, multipv?: number): string[] {
    const d = depth ?? this.options.depth;
    const mp = multipv ?? this.options.multipv;
    this.options.depth = d;
    this.options.multipv = mp;

    const id = ++this.searchId;
    const request: PendingSearch = { id, fen, depth: d, multipv: mp };

    // Clear displayed results immediately so stale lines never linger.
    this.thinking = true;
    this.bestMove = null;
    this.lines = [];
    this.depth = 0;
    this.nodes = 0;
    this.nps = 0;
    this.time = 0;

    if (this.workerBusy) {
      // Previous search has not returned bestmove yet. Queue this request
      // and stop the outstanding search. Do not send a new go.
      this.pending = request;
      this.discarded = true;
      return ['stop'];
    }

    return this.beginSearch(request);
  }

  stop(): string[] {
    this.pending = null;
    this.thinking = false;
    this.lines = [];
    this.bestMove = null;
    if (!this.workerBusy) return [];
    // Keep workerBusy true until bestmove arrives. Mark the outstanding
    // search so its result cannot update the display.
    this.discarded = true;
    return ['stop'];
  }

  /**
   * Handle one UCI line from the worker.
   * Returns any commands that should now be posted (typically the next search).
   */
  onMessage(line: string): string[] {
    if (!line) return [];

    if (line.startsWith('bestmove')) {
      // A bestmove only finishes a search we actually started.
      if (!this.workerBusy) return [];
      this.workerBusy = false;

      const move = line.split(/\s+/)[1];
      const accept = !this.discarded && this.activeSearchId === this.searchId;
      if (accept) {
        this.thinking = false;
        this.bestMove = move === '(none)' ? null : move;
      }
      // Stopped or superseded searches must not touch thinking, bestMove, or lines.

      const pending = this.pending;
      if (pending && pending.id === this.searchId) {
        this.pending = null;
        return this.beginSearch(pending);
      }
      return [];
    }

    if (line.startsWith('info')) {
      if (!this.workerBusy) return [];
      if (this.discarded) return [];
      if (this.activeSearchId !== this.searchId) return [];
      this.parseInfo(line);
    }
    return [];
  }

  private beginSearch(req: PendingSearch): string[] {
    this.activeSearchId = req.id;
    this.currentFen = req.fen;
    this.sideToMove = req.fen.split(' ')[1] === 'b' ? 'b' : 'w';
    this.workerBusy = true;
    this.discarded = false;
    this.thinking = true;
    this.bestMove = null;
    this.lines = [];
    this.depth = 0;
    this.nodes = 0;
    this.nps = 0;
    this.time = 0;
    return [
      `setoption name MultiPV value ${req.multipv}`,
      `position fen ${req.fen}`,
      `go depth ${req.depth}`,
    ];
  }

  private parseInfo(line: string) {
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
      const side = this.sideToMove;
      const whiteScore = score !== null ? (side === 'w' ? score : -score) : null;
      const whiteMate = mate !== null ? (side === 'w' ? mate : -mate) : null;
      const lines = [...this.lines];
      const idx = lines.findIndex((l) => l.multipv === multipv);
      const newLine: EngineLine = { multipv, depth, score: whiteScore, mate: whiteMate, pv, nodes, nps, time };
      if (idx >= 0) lines[idx] = newLine;
      else lines.push(newLine);
      lines.sort((a, b) => a.multipv - b.multipv);
      this.lines = lines.slice(0, this.options.multipv);
      this.nodes = nodes || this.nodes;
      this.nps = nps || this.nps;
      this.time = time || this.time;
      this.depth = Math.max(depth, this.depth);
    }
  }
}
