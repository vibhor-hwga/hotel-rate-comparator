import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // The page calls /api on its own address and Vite passes it to the backend.
    proxy: { '/api': 'http://127.0.0.1:3001' },
  },
});
