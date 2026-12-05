import { test as base, expect, request, type APIRequestContext, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { API_URL, FAKE_ANTHROPIC_URL, WEB_URL } from "./env";
import { resetDatabase, testDatabaseUrl } from "./test-database";

export { expect };

/** A calendar day `offset` days from today, in this machine's time zone: the browser's, as Today reads it. */
export function day(offset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const ADMIN = { name: "Ada Lovelace", email: "ada@example.com", password: "abc123" };

/** Every test starts from a fresh install: an empty kairo_test. */
export const test = base.extend<{ api: Api }>({
  // Playwright calls the second argument `use`; renamed so the React hooks lint rule does not mistake it for a hook.
  api: async ({}, provide) => {
    await resetDatabase();
    const api = new Api(await request.newContext({ baseURL: API_URL }));
    await provide(api);
    await api.dispose();
  },
});

/** Prepares data straight through the API, so each test only clicks through what it checks. */
export class Api {
  constructor(private readonly context: APIRequestContext) {}

  /** Creates the first admin; the context keeps its session for admin calls. */
  async setupAdmin(): Promise<void> {
    const res = await this.context.post("/auth/setup", { data: ADMIN });
    expect(res.status()).toBe(201);
  }

  /** Creates an account as the admin and returns its temporary password. */
  async createAccount(name: string, email: string, role: "user" | "admin" = "user"): Promise<string> {
    const res = await this.context.post("/admin/users", { data: { name, email, role } });
    expect(res.status()).toBe(201);
    return (await res.json()).temporaryPassword;
  }

  /** Changes an account's password from its temporary one, in a context of its own. */
  async choosePassword(email: string, temporaryPassword: string, newPassword: string): Promise<void> {
    const user = await request.newContext({ baseURL: API_URL });
    expect((await user.post("/auth/sign-in", { data: { email, password: temporaryPassword } })).status()).toBe(200);
    const res = await user.post("/auth/password", { data: { currentPassword: temporaryPassword, newPassword } });
    expect(res.status()).toBe(200);
    await user.dispose();
  }

  /** Resets an account's password as the admin, as a forgotten password would, and returns the temporary one. */
  async resetPassword(email: string): Promise<string> {
    const accounts = (await (await this.context.get("/admin/users")).json()) as { id: string; email: string }[];
    const account = accounts.find((candidate) => candidate.email === email);
    expect(account).toBeDefined();
    const res = await this.context.post(`/admin/users/${account!.id}/password`);
    expect(res.status()).toBe(200);
    return (await res.json()).temporaryPassword;
  }

  /** Adds a company to the signed-in admin's Radar from its careers page; its fake board must answer. */
  async addRadarSource(url: string): Promise<string> {
    const res = await this.context.post("/radar/sources", { data: { url } });
    expect(res.status()).toBe(201);
    return (await res.json()).id;
  }

  /** Replaces the signed-in admin's Radar filter. */
  async saveRadarFilter(filter: { includeKeywords?: string[]; excludeKeywords?: string[]; remoteOnly?: boolean }) {
    const res = await this.context.put("/radar/settings", {
      data: { includeKeywords: [], excludeKeywords: [], remoteOnly: false, ...filter },
    });
    expect(res.status()).toBe(200);
  }

  /** Checks the signed-in admin's companies now, as Check now does. */
  async checkRadar(): Promise<{ checked: number; newPostings: number; failed: number }> {
    const res = await this.context.post("/radar/check");
    expect(res.status()).toBe(200);
    return res.json();
  }

  /** The signed-in admin's new postings in the Radar's inbox. */
  async radarInbox(): Promise<{ id: string; title: string }[]> {
    const res = await this.context.get("/radar/postings");
    expect(res.status()).toBe(200);
    return res.json();
  }

  /** Adds a posting from the inbox to the signed-in admin's jobs, and returns the job's id. */
  async addRadarPosting(id: string): Promise<string> {
    const res = await this.context.post(`/radar/postings/${id}/add`);
    expect(res.status()).toBe(201);
    return (await res.json()).id;
  }

  /** Creates a job for the signed-in admin and returns its id. */
  async createJob(fields: Record<string, unknown>): Promise<string> {
    const res = await this.context.post("/jobs", { data: fields });
    expect(res.status()).toBe(201);
    return (await res.json()).id;
  }

  /** The signed-in admin's jobs, as the API lists them. */
  async listJobs(): Promise<{ id: string; company: string; status: string }[]> {
    const res = await this.context.get("/jobs");
    expect(res.status()).toBe(200);
    return res.json();
  }

  /** Reads one of the signed-in admin's jobs. */
  async getJob(id: string): Promise<Record<string, unknown>> {
    const res = await this.context.get(`/jobs/${id}`);
    expect(res.status()).toBe(200);
    return res.json();
  }

  /** Deletes one of the signed-in admin's jobs, as another tab would. */
  async deleteJob(id: string): Promise<void> {
    expect((await this.context.delete(`/jobs/${id}`)).status()).toBe(204);
  }

  /** Creates a task for the signed-in admin and returns its id. */
  async createTask(fields: Record<string, unknown>): Promise<string> {
    const res = await this.context.post("/tasks", { data: fields });
    expect(res.status()).toBe(201);
    return (await res.json()).id;
  }

  /** Reads one of the signed-in admin's tasks. */
  async getTask(id: string): Promise<Record<string, unknown>> {
    const res = await this.context.get(`/tasks/${id}`);
    expect(res.status()).toBe(200);
    return res.json();
  }

  /** Changes one of the signed-in admin's tasks, such as `{ done: true }`. */
  async updateTask(id: string, changes: Record<string, unknown>): Promise<void> {
    expect((await this.context.patch(`/tasks/${id}`, { data: changes })).status()).toBe(200);
  }

  /** Deletes one of the signed-in admin's tasks, as another tab would. */
  async deleteTask(id: string): Promise<void> {
    expect((await this.context.delete(`/tasks/${id}`)).status()).toBe(204);
  }

  /** Creates a contact for the signed-in admin and returns its id. */
  async createContact(fields: Record<string, unknown>): Promise<string> {
    const res = await this.context.post("/contacts", { data: fields });
    expect(res.status()).toBe(201);
    return (await res.json()).id;
  }

  /** Links one of the signed-in admin's contacts to one of their jobs. */
  async linkContact(contactId: string, jobId: string): Promise<void> {
    expect((await this.context.put(`/contacts/${contactId}/jobs/${jobId}`)).status()).toBe(204);
  }

  /** Schedules an interview on one of the signed-in admin's jobs and returns its id. */
  async scheduleInterview(jobId: string, fields: Record<string, unknown>): Promise<string> {
    const res = await this.context.post(`/jobs/${jobId}/interviews`, { data: fields });
    expect(res.status()).toBe(201);
    return (await res.json()).id;
  }

  /** One of the signed-in admin's jobs' interviews, as the API lists them. */
  async listInterviews(jobId: string): Promise<Record<string, unknown>[]> {
    const res = await this.context.get(`/jobs/${jobId}/interviews`);
    expect(res.status()).toBe(200);
    return res.json();
  }

  /** Changes one of the signed-in admin's jobs. */
  async updateJob(id: string, fields: Record<string, unknown>): Promise<void> {
    const res = await this.context.patch(`/jobs/${id}`, { data: fields });
    expect(res.status()).toBe(200);
  }

  /** Runs the analysis of one of the signed-in admin's jobs, against whatever the fake Claude API answers. */
  async runAnalysis(jobId: string, language = "es"): Promise<void> {
    const res = await this.context.post(`/jobs/${jobId}/analysis`, { data: { language } });
    expect(res.status()).toBe(200);
  }

  /** Generates the tailored CV of one of the signed-in admin's jobs, from whatever the fake Claude API answers. */
  async runTailoredCv(jobId: string, language = "en"): Promise<void> {
    const res = await this.context.post(`/jobs/${jobId}/tailored-cv`, { data: { language } });
    expect(res.status()).toBe(200);
  }

  /** Writes the cover letter of one of the signed-in admin's jobs, against whatever the fake Claude API answers. */
  async runCoverLetter(jobId: string, body: { language: string; note?: string } = { language: "en" }): Promise<void> {
    const res = await this.context.post(`/jobs/${jobId}/cover-letter`, { data: body });
    expect(res.status()).toBe(200);
  }

  /** Saves edits to the tailored CV of one of the signed-in admin's jobs. */
  async editTailoredCv(jobId: string, content: unknown): Promise<void> {
    const res = await this.context.patch(`/jobs/${jobId}/tailored-cv`, { data: { content } });
    expect(res.status()).toBe(200);
  }

  /** Saves edits to the cover letter of one of the signed-in admin's jobs. */
  async editCoverLetter(jobId: string, content: unknown): Promise<void> {
    const res = await this.context.patch(`/jobs/${jobId}/cover-letter`, { data: { content } });
    expect(res.status()).toBe(200);
  }

  /** Saves the signed-in admin's CV. */
  async saveCv(content: string): Promise<void> {
    const res = await this.context.put("/cv", { data: { content } });
    expect(res.status()).toBe(200);
  }

  /** Reads the signed-in admin's CV. */
  async getCv(): Promise<{ content: string; updatedAt: string | null }> {
    const res = await this.context.get("/cv");
    expect(res.status()).toBe(200);
    return res.json();
  }

  /** Reads one of the signed-in admin's contacts. */
  async getContact(id: string): Promise<Record<string, unknown>> {
    const res = await this.context.get(`/contacts/${id}`);
    expect(res.status()).toBe(200);
    return res.json();
  }

  /** Deletes one of the signed-in admin's contacts, as another tab would. */
  async deleteContact(id: string): Promise<void> {
    expect((await this.context.delete(`/contacts/${id}`)).status()).toBe(204);
  }

  /** Logs a conversation with one of the signed-in admin's contacts. */
  async logInteraction(contactId: string, fields: Record<string, unknown>): Promise<void> {
    expect((await this.context.post(`/contacts/${contactId}/interactions`, { data: fields })).status()).toBe(201);
  }

  /** Creates a learning item for the signed-in admin and returns its id. */
  async createLearningItem(fields: Record<string, unknown>): Promise<string> {
    const res = await this.context.post("/learning", { data: { kind: "course", ...fields } });
    expect(res.status()).toBe(201);
    return (await res.json()).id;
  }

  /** Changes one of the signed-in admin's learning items. */
  async updateLearningItem(id: string, fields: Record<string, unknown>): Promise<void> {
    const res = await this.context.patch(`/learning/${id}`, { data: fields });
    expect(res.status()).toBe(200);
  }

  /** Reads one of the signed-in admin's learning items. */
  async getLearningItem(id: string): Promise<Record<string, unknown>> {
    const res = await this.context.get(`/learning/${id}`);
    expect(res.status()).toBe(200);
    return res.json();
  }

  /** Deletes one of the signed-in admin's learning items, as another tab would. */
  async deleteLearningItem(id: string): Promise<void> {
    const res = await this.context.delete(`/learning/${id}`);
    expect(res.status()).toBe(204);
  }

  /** The signed-in admin's skills, with their item counts. */
  async listSkills(): Promise<{ id: string; name: string; itemCount: number }[]> {
    const res = await this.context.get("/skills");
    expect(res.status()).toBe(200);
    return res.json();
  }

  /** Saves the signed-in admin's criteria. */
  async saveCriteria(criteria: Record<string, unknown>): Promise<void> {
    expect((await this.context.put("/criteria", { data: criteria })).status()).toBe(200);
  }

  dispose(): Promise<void> {
    return this.context.dispose();
  }
}

/**
 * Runs the API's real `pnpm seed:demo` (API decision 056) against kairo_test, from the build the API server already
 * made, and returns the demo account's credentials.
 */
export function seedDemo(): { email: string; password: string } {
  const output = execFileSync("node", ["../kairo-api/dist/database/seed-demo.js"], {
    encoding: "utf8",
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl(),
      WEB_ORIGIN: WEB_URL,
      NODE_ENV: "test",
      ANTHROPIC_API_KEY: "sk-ant-fake-key-for-tests",
      ANTHROPIC_BASE_URL: FAKE_ANTHROPIC_URL,
    },
  });
  const email = /Email:\s+(\S+)/.exec(output)?.[1];
  const password = /Temporary password:\s+(\S+)/.exec(output)?.[1];
  if (!email || !password) {
    throw new Error(`Unexpected output from seed:demo:\n${output}`);
  }
  return { email, password };
}

/**
 * Gives a job this stage history, each step a stage and how many days ago the job moved to it, written straight to
 * kairo_test: only the database can date it in the past (API decision 063 reads it).
 */
export async function datedHistory(jobId: string, steps: [string, number][]): Promise<void> {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    await client.query("DELETE FROM job_stage_changes WHERE job_id = $1", [jobId]);
    for (const [index, [status, daysAgo]] of steps.entries()) {
      await client.query(
        `INSERT INTO job_stage_changes (job_id, from_status, to_status, changed_at)
         VALUES ($1, $2, $3, now() - make_interval(days => $4))`,
        [jobId, index === 0 ? null : steps[index - 1][0], status, daysAgo],
      );
    }
    await client.query("UPDATE jobs SET status = $2 WHERE id = $1", [jobId, steps.at(-1)![0]]);
  } finally {
    await client.end();
  }
}

/** Makes an account's temporary password past its 72 hours (API decision 026), standing in for the clock. */
export async function expireTemporaryPassword(email: string): Promise<void> {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    await client.query(
      `UPDATE users SET temporary_password_expires_at = now() - interval '1 minute' WHERE email = $1`,
      [email],
    );
  } finally {
    await client.end();
  }
}

/** Signs in through the Spanish sign-in screen, and waits for the API's answer (the session cookie, on success). */
export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/es/sign-in");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  const answered = page.waitForResponse((res) => res.url().endsWith("/api/auth/sign-in"));
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await answered;
}

/** Opens the menu under the signed-in user's name, in the header (decision 044), and returns it. */
export async function openAccountMenu(page: Page) {
  await page.getByRole("banner").getByRole("button").click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  return menu;
}
