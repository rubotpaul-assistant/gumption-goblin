import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: "http://127.0.0.1:3211" },
  webServer: {
    command:
      "npm run build && GUMPTION_DATA_DIR=.playwright-data PORT=3211 node dist/index.js",
    url: "http://127.0.0.1:3211/health",
    reuseExistingServer: false,
  },
});
