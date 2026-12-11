import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages 주소가 https://younngr.github.io/rookie-maker/ 라서 base를 저장소 이름으로 맞춘다.
export default defineConfig({
  base: '/rookie-maker/',
  plugins: [react()],
})
