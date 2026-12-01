import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'haemaji-alimi',
  // 위치 권한 없음(동네는 목록에서 고른다)
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: true,
  },
  webView: { bounces: false, pullToRefreshEnabled: false },
  webBundleDir: 'dist',
});
