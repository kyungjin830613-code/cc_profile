import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'char-counter',
  // 권한 없음: 클립보드도 웹 표준 복사(navigator.clipboard)만 쓴다
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: true,
    theme: 'light',
  },
  webView: { bounces: false, pullToRefreshEnabled: false },
  webBundleDir: 'dist',
});
