import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // 部署在同一个端口的 /pc 下，资源路径必须带前缀，否则和手机端抢 /assets
  base: '/pc/',
  plugins: [react()],
  server: {
    port: 5175,
    host: true,
    proxy: {
      '/api': {
        target: process.env.API_ORIGIN ?? 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
});
