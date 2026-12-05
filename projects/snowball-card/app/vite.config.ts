import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// 토스 iOS 웹뷰는 iOS 버전을 따라간다. 오래된 휴대폰(iOS 15·16.0~16.3)에서도 문법 오류로 하얀 화면이 뜨지 않게 낮춰 빌드한다.
export default defineConfig({
  plugins: [react()],
  build: { target: ['es2020', 'safari15', 'chrome87'] },
})
