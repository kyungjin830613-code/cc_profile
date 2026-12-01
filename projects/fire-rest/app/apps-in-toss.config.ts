import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'bulmeong-swimteo',
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: true,
    theme: 'dark',
  },
  // 불 화면을 문지를 때 화면이 튕기거나 새로고침되지 않게
  webView: { bounces: false, overScrollMode: 'never', pullToRefreshEnabled: false },
  webBundleDir: 'dist',
});
