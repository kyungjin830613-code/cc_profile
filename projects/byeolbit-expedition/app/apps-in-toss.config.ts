import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'byeolbit-wonjeongdae',
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: false,
    theme: 'dark',
  },
  webBundleDir: 'dist',
});
