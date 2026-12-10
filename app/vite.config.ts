import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 相對路徑：之後放到 GitHub Pages 的任何子路徑都能用（搭配 Hash 路由）。
export default defineConfig({
  base: './',
  plugins: [react()],
});
