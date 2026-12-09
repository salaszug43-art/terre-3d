import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  server: {
    port: 5173, // http://localhost:5173  (labo : http://localhost:5173/lab.html)
    open: true,
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: {
        main: root + 'index.html', // la planète
        lab: root + 'lab.html', // le laboratoire en 6 niveaux
      },
    },
  },
});
