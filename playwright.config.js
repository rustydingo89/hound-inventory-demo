// Playwright smoke tests for the demo. Local: `npm run test:e2e` (set PW_CHANNEL=chrome to use an installed Chrome).
const {defineConfig, devices} = require('@playwright/test');
const PORT = +(process.env.PORT || 8083);
const channel = process.env.PW_CHANNEL || undefined;
const BASE = process.env.BASE_URL;   // e.g. BASE_URL=https://<user>.github.io/hound-inventory-demo/ to test the live site
module.exports = defineConfig({
  testDir: 'tests/e2e',
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {baseURL: BASE || `http://127.0.0.1:${PORT}/`, trace: 'retain-on-failure', acceptDownloads: true},
  webServer: BASE ? undefined : {command: `node tests/serve.js . ${PORT}`, url: `http://127.0.0.1:${PORT}/`, reuseExistingServer: !process.env.CI},
  projects: [
    {name: 'desktop', use: {...devices['Desktop Chrome'], channel, viewport: {width: 1366, height: 900}}},
    {name: 'phone-375', use: {...devices['Desktop Chrome'], channel, viewport: {width: 375, height: 812}, isMobile: true, hasTouch: true, deviceScaleFactor: 2}},
  ],
});
