import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'yeonmal-check',
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: true,
    theme: 'light',
  },
  webBundleDir: 'dist',
});
