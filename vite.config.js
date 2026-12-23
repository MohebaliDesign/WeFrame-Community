import { defineConfig } from 'vite';
import { devApi } from './server/dev.js';

export default defineConfig(({ command }) => ({
  base: process.env.BASE_PATH || '/',
  plugins: command === 'serve' ? [devApi()] : [],
  build: { target: 'es2022', rollupOptions: { input: { main: 'index.html', host: 'host.html' } } },
}));
