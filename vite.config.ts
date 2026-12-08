import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const process = (globalThis as typeof globalThis & {
  process: { cwd: () => string; env: Record<string, string | undefined> };
}).process;

export default defineConfig(({ mode }) => {
  const buildEnv = loadEnv(mode, process.cwd(), 'VITE_');
  const apiBaseUrl = buildEnv.VITE_API_BASE_URL?.trim();
  const isTauriBuild = Boolean(process.env.TAURI_ENV_PLATFORM);

  if (mode === 'production') {
    if (!apiBaseUrl) {
      throw new Error('Set VITE_API_BASE_URL before making a production build.');
    }
    if (apiBaseUrl.startsWith('/')) {
      if (!/^\/api(?:\/|$)/.test(apiBaseUrl) || apiBaseUrl.startsWith('//') || apiBaseUrl.includes('\\')) {
        throw new Error('A same-origin production API URL must be /api or a path beneath /api.');
      }
      if (isTauriBuild) {
        throw new Error('Tauri production builds require an absolute HTTPS VITE_API_BASE_URL.');
      }
    } else {
      let parsed: URL;
      try {
        parsed = new URL(apiBaseUrl);
      } catch {
        throw new Error('VITE_API_BASE_URL must be an HTTPS URL or a same-origin /api path.');
      }
      if (
        parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash ||
        !parsed.pathname.replace(/\/+$/, '').endsWith('/api')
      ) {
        throw new Error('Production VITE_API_BASE_URL must use HTTPS.');
      }
    }
  }

  const host = process.env.TAURI_DEV_HOST;
  return {
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: 'ws',
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
  envPrefix: ['VITE_', 'TAURI_ENV_*'],
  build: {
    target: process.env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari13',
    minify: !process.env.TAURI_ENV_DEBUG ? 'esbuild' : false,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
  },
  };
});
