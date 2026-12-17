import { defineConfig } from 'vite';

// The built game is served by the Game Night server from public/cultivation/
export default defineConfig({
  base: './',
  build: { outDir: '../public/cultivation', emptyOutDir: true },
  test: { environment: 'node' },
  // the leaderboard lives on the Game Night server (node server.js, port 3000); while developing, ask it from there
  server: { proxy: { '/api': 'http://localhost:3000' } },
} as any);
