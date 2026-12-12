import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3211",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: `npm run build && GUMPTION_DATA_DIR=.playwright-data/${process.pid} PORT=3211 node dist/index.js`,
    url: "http://127.0.0.1:3211/health",
    reuseExistingServer: false,
  },
});
