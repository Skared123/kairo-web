import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * Where the Kairo API listens. The browser never calls it directly (decision 018).
 * The rewrites below are fixed when the app is built: after changing API_URL, rebuild (`pnpm dev` reads it at start).
 */
const apiUrl = process.env.API_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  // The end-to-end tests build into their own folder, so they never touch a running `pnpm dev` (decision 027).
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Forwarding /api/* gives up after 30 seconds by default; an AI analysis can take a minute or two, and the API
    // allows it three (API decision 048).
    proxyTimeout: 180_000,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The browser calls /api/* on this origin and Next.js forwards it to the API, so the session cookie is
  // first-party and every request is same-origin (decision 018).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/:path*` }];
  },
};

// Loads i18n/request.ts for every request (decision 023).
const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
