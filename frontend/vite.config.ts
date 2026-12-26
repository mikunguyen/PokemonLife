
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: ['gravel-deviation-cuddle.ngrok-free.dev'],
    proxy: {
      '/api': {
        target: process.env.SERVER_HTTP ?? process.env.services__server__http__0 ?? 'http://localhost:5591',
        changeOrigin: true
      }
    }
  }
});
