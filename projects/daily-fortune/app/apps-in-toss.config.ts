import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'oneul-unse-han-jang',
  // 권한 없음(생년월일은 직접 고르고 기기에만 저장)
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: true,
  },
  webView: { bounces: false, pullToRefreshEnabled: false },
  webBundleDir: 'dist',
});
