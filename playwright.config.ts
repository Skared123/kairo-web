import { defineConfig, devices } from "@playwright/test";
import { API_PORT, API_URL, FAKE_ANTHROPIC_URL, FAKE_BOARDS_URL, WEB_PORT, WEB_URL } from "./e2e/env";
import { testDatabaseUrl } from "./e2e/test-database";

/**
 * End-to-end tests (decision 027): a real browser against a production build of the web app and the real API,
 * on the kairo_test database, emptied before each test.
 */
export default defineConfig({
  testDir: "./e2e",
  // One database for every test, so they run one after another.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: WEB_URL,
    // A Spanish-speaking browser, so `/` lands on /es like it does for the author.
    locale: "es-MX",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // The API from the sibling repository, migrated onto the test database.
      command:
        "pnpm --dir ../kairo-api build && " +
        "node ../kairo-api/node_modules/typeorm/cli.js migration:run -d ../kairo-api/dist/database/data-source.js && " +
        "node ../kairo-api/dist/main.js",
      url: `${API_URL}/auth/setup`,
      // A fake key and the fake Claude API of e2e/fake-anthropic.ts: no test can reach Claude, even with a real key
      // in kairo-api/.env (API decision 050).
      env: {
        DATABASE_URL: testDatabaseUrl(),
        PORT: String(API_PORT),
        WEB_ORIGIN: WEB_URL,
        NODE_ENV: "test",
        ANTHROPIC_API_KEY: "sk-ant-fake-key-for-tests",
        ANTHROPIC_BASE_URL: FAKE_ANTHROPIC_URL,
        ANTHROPIC_MODEL: "claude-opus-5-5",
        // The fake job boards of e2e/fake-job-boards.ts, and no daily check: no test reads a real board (API decision
        // 062).
        RADAR_GREENHOUSE_URL: `${FAKE_BOARDS_URL}/greenhouse`,
        RADAR_LEVER_URL: `${FAKE_BOARDS_URL}/lever`,
        RADAR_LEVER_EU_URL: `${FAKE_BOARDS_URL}/lever-eu`,
        RADAR_ASHBY_URL: `${FAKE_BOARDS_URL}/ashby`,
        RADAR_AUTO_CHECK: "false",
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // A production build in its own folder, as the Next.js testing guide recommends.
      command: `pnpm build && pnpm start -p ${WEB_PORT}`,
      url: `${WEB_URL}/icon`,
      env: { API_URL, NEXT_DIST_DIR: ".next-e2e" },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
