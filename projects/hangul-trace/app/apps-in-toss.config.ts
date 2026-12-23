import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'hangeul-ttarasseugi',
  // 권한 없음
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
