import { defineConfig, devices } from "@playwright/test"
import { API_PORT, DATABASE, DIST, REPORT, RESULTS, WEB_PORT, WEB_URL } from "./e2e/environment"
import { servers } from "./e2e/servers.mts"

export default defineConfig({
  testDir: "e2e",
  outputDir: RESULTS,
  reporter: [["list"], ["html", { outputFolder: REPORT, open: "never" }]],
  // all tests share one database, built before the run
  workers: 1,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: WEB_URL,
    viewport: { width: 1440, height: 900 },
    // the client chooses the language by the browser
    locale: "en-US",
    timezoneId: "Europe/Warsaw",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: servers({ apiPort: API_PORT, webPort: WEB_PORT, database: DATABASE, dist: DIST, log: "logs/e2e.log" })
    .map((server) => ({ ...server, timeout: 60_000 })),
})
