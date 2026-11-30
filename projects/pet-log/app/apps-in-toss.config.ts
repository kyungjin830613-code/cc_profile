import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'uri-ban-ryeo-girok',
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: true,
    withTitle: true,
    theme: 'light',
  },
  webBundleDir: 'dist',
});
