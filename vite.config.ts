import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages 주소 https://younngr.github.io/rookie-maker/ 를 유지한다
export default defineConfig(({ command }) => ({
  base: '/rookie-maker/',
  plugins: [react()],
  define: { __DEV_PANEL__: JSON.stringify(command === 'serve') },
  build: {
    minify: 'terser',
    terserOptions: {
      compress: { drop_console: true, drop_debugger: true, passes: 2 },
      mangle: { toplevel: true },
      format: { comments: false },
    },
    sourcemap: false,
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
}));
