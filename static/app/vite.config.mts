import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// Do not serve the former cloud monitoring snapshot or any external resources.
export default defineConfig(({ mode }) => {
  const forge = mode === 'forge';
  return {
  publicDir: false,
  build: {
    modulePreload: false,
    outDir: forge ? 'dist' : 'dist-offline',
    emptyOutDir: true,
    rollupOptions: { input: fileURLToPath(new URL(forge ? './index.html' : './offline.html', import.meta.url)) }
  },
  server: {
    headers: {
      'Content-Security-Policy': "default-src 'self'; connect-src 'self' ws://127.0.0.1:5173 ws://localhost:5173; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'"
    }
  }
  };
});
