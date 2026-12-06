// 링크 미리보기용 빌드: npm run build:preview (app 폴더에서) → dist-preview/
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'node:path'
const stub = path.resolve(__dirname, 'src/_preview')
export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: { alias: { '@toss/tds-mobile-ait': path.join(stub, 'tds-mobile-ait.tsx'), '@toss/tds-mobile': path.join(stub, 'tds-mobile.tsx') } },
  build: { outDir: 'dist-preview', emptyOutDir: true, target: ['es2020', 'safari15', 'chrome87'] },
})
