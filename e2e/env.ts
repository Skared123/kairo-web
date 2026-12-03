/** Ports apart from `pnpm dev` (3000) and the API's dev server (4000), so both can keep running (decision 027). */
export const WEB_PORT = 3100;
export const API_PORT = 4100;
export const WEB_URL = `http://localhost:${WEB_PORT}`;
export const API_URL = `http://localhost:${API_PORT}`;

/** The fake Claude API the test API talks to (API decision 050); the analysis tests start it. */
export const FAKE_ANTHROPIC_PORT = 4199;
export const FAKE_ANTHROPIC_URL = `http://127.0.0.1:${FAKE_ANTHROPIC_PORT}`;

/** The fake job boards the test API's Radar reads (API decision 062); the Radar tests start them. */
export const FAKE_BOARDS_PORT = 4198;
export const FAKE_BOARDS_URL = `http://127.0.0.1:${FAKE_BOARDS_PORT}`;
