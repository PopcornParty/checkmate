import { describe, it, expect, beforeEach } from 'vitest';
import { StockfishSession } from './stockfishSession';

const FEN_A = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FEN_B = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
const FEN_C = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2';
const FEN_D = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2';

function goCommands(cmds: string[]) {
  return cmds.filter((c) => c.startsWith('go '));
}

describe('StockfishSession lifecycle', () => {
  let session: StockfishSession;

  beforeEach(() => {
    session = new StockfishSession();
  });

  it('starts a search immediately when the worker is idle', () => {
    const cmds = session.analyze(FEN_A, 12, 2);
    expect(cmds).toContain(`position fen ${FEN_A}`);
    expect(cmds).toContain('go depth 12');
    expect(session.workerBusy).toBe(true);
    expect(session.thinking).toBe(true);
  });

  it('accepts bestmove for a search that was not stopped', () => {
    session.analyze(FEN_A, 10, 1);
    session.onMessage('info depth 8 score cp 25 multipv 1 pv e2e4 e7e5');
    expect(session.lines.length).toBe(1);
    expect(session.lines[0].score).toBe(25);

    const cmds = session.onMessage('bestmove e2e4');
    expect(goCommands(cmds)).toEqual([]);
    expect(session.bestMove).toBe('e2e4');
    expect(session.thinking).toBe(false);
    expect(session.workerBusy).toBe(false);
  });

  it('stop followed immediately by analyze does not start a new search before bestmove', () => {
    session.analyze(FEN_A, 10, 1);
    expect(session.workerBusy).toBe(true);

    const stopCmds = session.stop();
    expect(stopCmds).toEqual(['stop']);
    expect(session.thinking).toBe(false);
    expect(session.lines).toEqual([]);
    expect(session.bestMove).toBe(null);
    // Worker stays busy until the outstanding search returns bestmove.
    expect(session.workerBusy).toBe(true);

    const analyzeCmds = session.analyze(FEN_B, 10, 1);
    expect(goCommands(analyzeCmds)).toEqual([]);
    expect(analyzeCmds).toEqual(['stop']);
    expect(session.workerBusy).toBe(true);
    expect(session.thinking).toBe(true);

    // Old bestmove must not be applied, and only then does the new go go out.
    const after = session.onMessage('bestmove e2e4');
    expect(session.bestMove).toBe(null);
    expect(session.thinking).toBe(true);
    expect(goCommands(after)).toEqual(['go depth 10']);
    expect(after).toContain(`position fen ${FEN_B}`);
    expect(session.workerBusy).toBe(true);
  });

  it('queues multiple rapid analyze requests and starts only the latest after bestmove', () => {
    const first = session.analyze(FEN_A, 10, 1);
    expect(goCommands(first)).toEqual(['go depth 10']);

    const second = session.analyze(FEN_B, 12, 1);
    const third = session.analyze(FEN_C, 14, 1);
    expect(goCommands(second)).toEqual([]);
    expect(goCommands(third)).toEqual([]);
    expect(second).toEqual(['stop']);
    expect(third).toEqual(['stop']);

    // Stale info from the first search is ignored.
    session.onMessage('info depth 6 score cp 99 multipv 1 pv e2e4');
    expect(session.lines).toEqual([]);

    const after = session.onMessage('bestmove e2e4');
    expect(session.bestMove).toBe(null);
    expect(goCommands(after)).toEqual(['go depth 14']);
    expect(after).toContain(`position fen ${FEN_C}`);
    expect(session.thinking).toBe(true);
  });

  it('handles stop followed by multiple analyze requests', () => {
    session.analyze(FEN_A, 10, 1);
    session.stop();
    expect(session.thinking).toBe(false);
    expect(session.workerBusy).toBe(true);

    const second = session.analyze(FEN_B, 10, 1);
    const third = session.analyze(FEN_C, 11, 1);
    expect(goCommands(second)).toEqual([]);
    expect(goCommands(third)).toEqual([]);
    expect(session.thinking).toBe(true);

    const after = session.onMessage('bestmove e2e4');
    expect(session.bestMove).toBe(null);
    expect(goCommands(after)).toEqual(['go depth 11']);
    expect(after).toContain(`position fen ${FEN_C}`);
  });

  it('ignores an old bestmove that arrives after a newer request', () => {
    session.analyze(FEN_A, 10, 1);
    session.onMessage('info depth 5 score cp 40 multipv 1 pv e2e4');
    expect(session.lines[0].score).toBe(40);

    session.analyze(FEN_B, 10, 1);
    // Lines were cleared and the old search was discarded.
    expect(session.lines).toEqual([]);

    session.onMessage('info depth 9 score cp 80 multipv 1 pv e2e4 e7e5');
    expect(session.lines).toEqual([]);

    const after = session.onMessage('bestmove e2e4 ponder e7e5');
    expect(session.bestMove).toBe(null);
    expect(session.thinking).toBe(true);
    expect(goCommands(after)).toEqual(['go depth 10']);
    expect(after).toContain(`position fen ${FEN_B}`);
  });

  it('keeps the thinking indicator correct across stop and analyze', () => {
    session.analyze(FEN_A, 10, 1);
    expect(session.thinking).toBe(true);
    expect(session.workerBusy).toBe(true);

    session.stop();
    expect(session.thinking).toBe(false);
    expect(session.workerBusy).toBe(true);

    session.analyze(FEN_B, 10, 1);
    expect(session.thinking).toBe(true);
    expect(session.workerBusy).toBe(true);

    // Old bestmove must not clear the thinking indicator of the new request.
    session.onMessage('bestmove e2e4');
    expect(session.bestMove).toBe(null);
    expect(session.thinking).toBe(true);
    expect(session.workerBusy).toBe(true);

    session.onMessage('info depth 5 score cp 10 multipv 1 pv e7e5');
    expect(session.lines.length).toBe(1);
    expect(session.thinking).toBe(true);

    session.onMessage('bestmove e7e5');
    expect(session.thinking).toBe(false);
    expect(session.bestMove).toBe('e7e5');
    expect(session.workerBusy).toBe(false);
  });

  it('repeated stop calls are safe and do not start a search', () => {
    session.analyze(FEN_A, 10, 1);
    expect(session.stop()).toEqual(['stop']);
    expect(session.stop()).toEqual(['stop']);
    expect(session.stop()).toEqual(['stop']);
    expect(session.thinking).toBe(false);
    expect(session.workerBusy).toBe(true);

    const after = session.onMessage('bestmove e2e4');
    expect(goCommands(after)).toEqual([]);
    expect(session.bestMove).toBe(null);
    expect(session.thinking).toBe(false);
    expect(session.workerBusy).toBe(false);
  });

  it('a stopped search does not update lines, best move, or thinking', () => {
    session.analyze(FEN_A, 10, 1);
    session.onMessage('info depth 4 score cp 15 multipv 1 pv e2e4');
    session.stop();
    expect(session.lines).toEqual([]);
    expect(session.thinking).toBe(false);

    session.onMessage('info depth 12 score cp 200 multipv 1 pv e2e4');
    expect(session.lines).toEqual([]);
    expect(session.bestMove).toBe(null);
    expect(session.thinking).toBe(false);

    session.onMessage('bestmove e2e4');
    expect(session.bestMove).toBe(null);
    expect(session.thinking).toBe(false);
    expect(session.workerBusy).toBe(false);
  });

  it('stop then analyze then stop cancels the queued request', () => {
    session.analyze(FEN_A, 10, 1);
    session.stop();
    session.analyze(FEN_B, 10, 1);
    expect(session.thinking).toBe(true);

    session.stop();
    expect(session.thinking).toBe(false);
    expect(session.pending).toBe(null);

    const after = session.onMessage('bestmove e2e4');
    expect(goCommands(after)).toEqual([]);
    expect(session.thinking).toBe(false);
    expect(session.bestMove).toBe(null);
    expect(session.workerBusy).toBe(false);
  });

  it('rapid position changes only ever have one go in flight', () => {
    const issued: string[] = [];
    const run = (fen: string) => {
      const cmds = session.analyze(fen, 8, 1);
      issued.push(...cmds);
    };

    run(FEN_A);
    run(FEN_B);
    run(FEN_C);
    run(FEN_D);

    expect(goCommands(issued)).toEqual(['go depth 8']);
    expect(session.workerBusy).toBe(true);

    const after = session.onMessage('bestmove e2e4');
    expect(goCommands(after)).toEqual(['go depth 8']);
    expect(after).toContain(`position fen ${FEN_D}`);
  });

  it('converts scores to White perspective', () => {
    session.analyze(FEN_B, 10, 1); // black to move
    session.onMessage('info depth 6 score cp 30 multipv 1 pv e7e5');
    // +30 for the side to move (black) is -30 from White's perspective
    expect(session.lines[0].score).toBe(-30);
  });
});
