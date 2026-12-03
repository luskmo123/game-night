import { defineConfig } from 'vite';

// The built game is served by the Game Night server from public/cultivation/
export default defineConfig({
  base: './',
  build: { outDir: '../public/cultivation', emptyOutDir: true },
  test: { environment: 'node' },
} as any);
