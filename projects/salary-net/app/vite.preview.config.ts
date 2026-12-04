// 링크 미리보기용 빌드(토스 밖에서 열어 보는 테스트 링크): app 폴더에서 `npm run build:preview` → dist-preview/
// @toss/tds-mobile 은 토스 도메인에서만 실행되므로 src/_preview 의 대체품으로 바꿔 빌드한다. 콘솔에 올리는 번들은 `npm run build:toss`.
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'node:path'
const stub = path.resolve(__dirname, 'src/_preview')
export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: { alias: { '@toss/tds-mobile-ait': path.join(stub, 'tds-mobile-ait.tsx'), '@toss/tds-mobile': path.join(stub, 'tds-mobile.tsx') } },
  build: { outDir: 'dist-preview', emptyOutDir: true },
})
