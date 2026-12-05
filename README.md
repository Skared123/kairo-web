# Kairo Web

[![CI](https://github.com/Skared123/kairo-web/actions/workflows/ci.yml/badge.svg)](https://github.com/Skared123/kairo-web/actions/workflows/ci.yml)

The web app of Kairo, a job search companion: track applications, get prepared, and act on the right opportunity in
time. It talks to [`kairo-api`](https://github.com/Skared123/kairo-api), which holds the product docs and every rule.

> **Status:** v0.12 Interviews. Accounts, with an Account activity page and a notice on Today when the admin reset the
> password, and a Demo badge on the demo account; the jobs table and the jobs board, a column per stage, with drag and
> drop and a Move to menu, the capture and edit forms, the job detail with its stages, history, interviews, tasks,
> contacts and AI analysis, and the criteria screen; each job's tailored CV in the Harvard format, editable by sections
> and saved as a PDF; each job's cover letter, written from the CV and an optional note, with where each claim comes
> from, editable, copied as text or saved as a PDF; the contacts list, forms and detail, with their jobs and
> conversations; the learning list with its status tabs, skill filter and study focus, the item forms and the skills
> screen; the My CV screen; the Radar, with its inbox of new postings from the target companies' job boards, Check now,
> the companies and the filter; Metrics, with the applications per week as bars, the response rate and the results by
> source and with or without a contact, for the last 4, 12 or 26 weeks; and Today, the home page, with the study focus,
> the coming interviews with their prep, the tasks and follow-ups of jobs and contacts by the browser's day, and the
> Radar's new postings. In Spanish and English. The product idea and roadmap are in `kairo-api/docs/IDEA.md`.

## Stack

- [Next.js 16](https://nextjs.org/docs) with the App Router, Turbopack and Cache Components
- [Tailwind CSS 4](https://tailwindcss.com) and [shadcn/ui](https://ui.shadcn.com) (Radix)
- [next-intl](https://next-intl.dev) for Spanish and English, with the language in the URL (`/es`, `/en`)
- [React Hook Form](https://react-hook-form.com) and [zod](https://zod.dev) for forms
- API types generated from the API's OpenAPI document with `openapi-typescript`, called through `openapi-fetch`
- [dnd-kit](https://dndkit.com) (`@dnd-kit/react`, pinned) for the jobs board's drag and drop
- Playwright and Vitest for tests

Every choice and its alternatives are in `kairo-api/docs/DECISIONS.md` (decisions 018 to 027 are this app's).

## Requirements

- Node.js 22 or later, pnpm 10 or later
- `kairo-api` cloned next to this repository and running (see its README):

```
~/Developer/kairo/
  kairo-api/
  kairo-web/
```

## Getting started

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The first visit leads to the first-run screen, which creates the
admin account; after that, the admin creates every other account from **Admin**.

- **The API.** The browser only calls `/api/*`, which Next.js forwards to `API_URL` (`http://localhost:4000` by
  default). `pnpm build` fixes that address into the build, so rebuild after changing it.
- **Languages.** Spanish by default, English with the switch at the top. The choice is remembered.
- **Theme.** Follows the system until you flip the dark theme switch.
- **Install it.** In Safari, **File → Add to Dock** opens Kairo in its own window.
- **Account activity.** The account menu lists every reset of your password by the admin and every change you made.
  A reset you have not seen yet also shows a notice on Today, until you click **Got it**.
- **A demo account.** `pnpm seed:demo` in `kairo-api` creates one with fictional data, to try the app without typing
  any; it shows a **Demo** badge in the header.
- **The jobs board.** **Board** on the jobs page shows a column per stage, the closed ones folded. Drag a card by its
  handle, with the mouse, a finger or the keyboard (Space, the arrows, Space), or use its **Move to…** menu.
- **Interviews.** On a job's page, **Schedule interview** records a round with its day, time, kind, format, place
  and who interviews you; for a job not yet in Interviewing it offers to move it there. Once it has passed, write how
  it went. Today puts the coming ones first, with the job's open tasks as their prep and a link to its analysis.
- **The Radar.** Paste a company's careers page on Greenhouse, Lever or Ashby, set the filter, and the API checks
  every day; new postings wait in the inbox until you add them to your jobs or dismiss them.
- **Metrics.** Counted from the stages you move your jobs through: a job is an application once it reaches
  **Applied** or beyond, and a response once it then reaches Interviewing, Offer, Accepted or Rejected. Weeks run
  Monday to Sunday in your browser's time zone.
- **A tailored CV or a cover letter as a PDF.** **Download PDF** opens the print dialog: choose **Save as PDF**. The
  page prints the CV or the letter alone on a US Letter page; if the browser adds the address or the date, turn off
  its headers and footers there. A letter also has **Copy text**, for application forms with a cover letter field.

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Development server with Turbopack |
| `pnpm build` / `pnpm start` | Production build, and serving it |
| `pnpm lint` | ESLint with the Next.js rules |
| `pnpm typecheck` | Generates the Next.js route types, then type-checks the app and the tests |
| `pnpm format` | Formats the code and the tests with Prettier, at 120 columns; `pnpm format:check` only checks |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:e2e` | End-to-end tests (Playwright), see below |
| `pnpm api:types` | Regenerates `lib/api/schema.d.ts` from the running API's OpenAPI document |

## Tests

```bash
pnpm test
pnpm test:e2e
```

The end-to-end tests drive a real browser through the app. They start everything they need on their own ports, so a
running `pnpm dev` and API are never touched:

- the API from `../kairo-api` on port 4100, migrated onto its `kairo_test` database (`TEST_DATABASE_URL` in
  `kairo-api/.env`);
- a production build of this app on port 3100, built into `.next-e2e`;
- for the AI analysis, a fake Claude API on port 4199 (`e2e/fake-anthropic.ts`): the test API gets a fake key and
  that address, so no test ever calls Claude;
- for the Radar, fake job boards on port 4198 (`e2e/fake-job-boards.ts`), with the daily check off, so no test reads
  a real board.

Each test starts from an empty `kairo_test`, and the tests refuse any database whose name does not end in `_test`.
The database container must be up (`pnpm db:up` in `kairo-api`). The first time, download the browser Playwright uses:

```bash
pnpm exec playwright install chromium
```

After a failure, `pnpm exec playwright show-report` opens the report with a trace of each failed test.

GitHub Actions runs lint, formatting, types and both test suites on every push to `main` and every pull request, with
`kairo-api`'s `main` checked out beside this repository (`.github/workflows/ci.yml`, API decision 077). A failed run
keeps the Playwright report for a week.

## Project layout

```
app/[locale]/
  (auth)/      first-run setup and sign-in
  (app)/       pages that need a session: Today (the home page), jobs, contacts, learning, skills, criteria,
               cv, jobs/[id]/cv (the tailored CV), jobs/[id]/cover-letter, radar, metrics, password,
               account/activity, admin/users
components/    shared components; components/ui holds the shadcn/ui ones
i18n/          languages, navigation helpers and message loading
messages/      every UI string, in es.json and en.json
lib/           API clients, session helpers and form schemas
e2e/           Playwright tests and their helpers
proxy.ts       language redirects and the early guest check
```

## License

Copyright (c) 2026 Raymundo Sanchez. All rights reserved. The code is public to read, but it is not licensed
for reuse, copying or distribution.
