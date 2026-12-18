import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    // In development the app runs on :5173 and the API on :4000 - two
    // different origins, which the browser would block. Proxying /api
    // through Vite keeps everything on one origin, so the fetch code is
    // identical in development and in Docker (where nginx does the same job).
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
});
