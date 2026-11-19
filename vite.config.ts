import { defineConfig } from 'vite';

export default defineConfig({
  // three.js is ~600 kB minified (~165 kB gzipped); that's expected for this app.
  build: { chunkSizeWarningLimit: 800 },
});
