// 링크 미리보기용 빌드: npm run build:preview (app 폴더에서) → dist-preview/
// @toss/tds-mobile 은 토스 밖 다른 도메인에서 동작하지 않을 수 있어, 미리보기에서만 src/_preview 대체품으로 바꾼다.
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
