# CHECKMATE — Complete Chess Studio

A professional, fully client-side chess analysis and study application.

## Features

- Interactive chessboard with click-to-move
- Full legal chess rules via chess.js (castling, en passant, promotion, check, mate, draws, etc.)
- Real Stockfish 19 (lite, single-threaded WASM) running locally in a Web Worker
- MultiPV analysis, depth control, evaluation from White's perspective
- PGN and FEN import/export
- Undo/redo, board flip, coordinates
- Move history
- Dark professional UI
- No backend, no accounts, no subscriptions
- Suitable for post-game analysis and study

**Important:** Engine assistance should only be used where permitted. Secretly using an engine in competitive or rated games is cheating.

## Technology

- React + Vite + TypeScript
- chess.js for rules
- Stockfish WASM (lite single-threaded for maximum browser compatibility, including mobile and GitHub Pages)
- Pure CSS (no UI framework)

## Local Development

```bash
npm install
npm run dev
```

The Stockfish engine files are downloaded automatically during the GitHub Pages build. For local development, place `stockfish.js` and `stockfish.wasm` in the `public/` directory (lite single-threaded build from nmrugg/stockfish.js).

## Production Build

```bash
npm run build
npm run preview
```

## Deployment (GitHub Pages)

1. The included workflow (`.github/workflows/deploy.yml`) deploys automatically on pushes to `main`.
2. Enable GitHub Pages (Settings → Pages → GitHub Actions).
3. The site will be available at `https://popcornparty.github.io/checkmate/`.

## Engine Notes

- Uses Stockfish 19 lite single-threaded build (~1.8 MB).
- Strong enough for serious study; far stronger than any human.
- Runs entirely in the browser. No network calls for analysis.
- Depth is in plies. Default 15 is a good balance.

## License

Application code: MIT.

Stockfish is GPL-3.0. Engine files are fetched unmodified from the official stockfish.js release during build.

---

Built as a complete, usable chess analysis studio.
