import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'saehae-bingo-2027',
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: true,
    theme: 'light',
  },
  webBundleDir: 'dist',
});
