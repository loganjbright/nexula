import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // three.js is ~600 kB minified (~165 kB gzipped); that's expected for this app.
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      input: {
        main: 'index.html',
        privacy: 'privacy.html',
      },
    },
  },
});
