import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'plant-water',
  // 권한 없음(알림·카메라·위치 모두 쓰지 않는다)
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: true,
  },
  webView: { bounces: false, pullToRefreshEnabled: false },
  webBundleDir: 'dist',
});
