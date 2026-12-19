import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base path must match the GitHub repository name for project pages:
// https://USERNAME.github.io/checkmate/
export default defineConfig({
  plugins: [react()],
  base: '/checkmate/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
});
