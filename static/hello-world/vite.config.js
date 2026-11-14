import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    watch: {
      usePolling: true
    }
  },
  build: {
    outDir: 'build',
    // Keep the Phase 02 test GLB as a real file so asset loading is exercised
    // in the production build rather than silently inlined as a data URL.
    assetsInlineLimit: 1024
  },
  base: './'
});
