
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite automatically loads VITE_ prefixed variables from .env files
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Forward all /api requests to the Express server
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      }
    }
  }
});
