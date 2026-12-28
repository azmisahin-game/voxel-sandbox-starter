import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const packageInfo = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const buildId = process.env.GITHUB_SHA?.slice(0, 7) ?? 'local';

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(packageInfo.version),
    __APP_BUILD_ID__: JSON.stringify(buildId),
  },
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
