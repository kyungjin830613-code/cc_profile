// 링크 미리보기용 빌드: npx vite build --config ../../_preview_stub/vite.preview.config.ts (각 app 폴더에서)
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'node:path'
const stub = path.resolve(__dirname, '../../_preview_stub')
export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: { alias: { '@toss/tds-mobile-ait': path.join(stub, 'tds-mobile-ait.tsx'), '@toss/tds-mobile': path.join(stub, 'tds-mobile.tsx') } },
  build: { outDir: 'dist-preview', emptyOutDir: true },
})
