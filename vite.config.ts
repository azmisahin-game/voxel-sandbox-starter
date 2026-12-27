import { defineConfig } from 'vite';

export default defineConfig({
  // The repository is published at https://azmisahin-game.github.io/voxel-sandbox-starter/
  base: '/voxel-sandbox-starter/',
  server: { host: '0.0.0.0' },
  preview: { host: '0.0.0.0' },
  build: {
    target: 'es2022',
    sourcemap: true,
    assetsInlineLimit: 4096,
  },
});
