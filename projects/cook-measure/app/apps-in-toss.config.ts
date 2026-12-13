import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'cook-measure',
  // 권한 없음(서버·위치·카메라·알림 안 씀). 기록은 기기 안에만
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
