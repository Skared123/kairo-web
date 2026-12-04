import type { Page } from "@playwright/test";
import { FakeAnthropic } from "./fake-anthropic";
import { ADMIN, expect, signIn, test } from "./fixtures";

// Fictional data only. The analysis is what the fake Claude API answers: the app itself always calls Claude.
const CV = `Ada Lovelace
Fullstack Engineer
- Acme Robotics, 2022-2026: TypeScript, NestJS and React; mentored two developers.`;

const DESCRIPTION = "Senior Fullstack Engineer. Required: 5+ years of TypeScript, Kubernetes. Nice to have: GraphQL.";

const ANALYSIS = {
  fit: "medium",
  fitReason: "Cumples lo principal en TypeScript; te faltan Kubernetes y GraphQL.",
  // A nice-to-have first: the page puts required ones first.
  requirements: [
    { text: "GraphQL", importance: "nice_to_have", match: "missing", evidence: null, skill: "GraphQL" },
    {
      text: "5+ años de TypeScript",
      importance: "required",
      match: "met",
      evidence: "Acme Robotics, 2022-2026",
      skill: "TypeScript",
    },
    {
      text: "Liderazgo técnico",
      importance: "required",
      match: "partial",
      evidence: "Mentoría a dos devs",
      skill: null,
    },
  ],
  prepTopics: [{ topic: "Desplegar una API en Kubernetes", why: "Es requisito y tu CV no lo muestra." }],
};

const claude = new FakeAnthropic();
test.beforeAll(() => claude.start());
test.afterAll(() => claude.stop());
test.beforeEach(() => claude.reset());

const section = (page: Page, name = "Análisis con IA") =>
  page.getByRole("main").getByRole("region", { name, exact: true });

test("runs an analysis, waiting for it, and shows it", async ({ page, api }) => {
  await api.setupAdmin();
  await api.saveCv(CV);
  const job = await api.createJob({ company: "Initech", title: "Senior Fullstack Engineer", description: DESCRIPTION });
  claude.answer(ANALYSIS, { delayMs: 1500 });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);

  const analysis = section(page);
  await expect(analysis).toContainText("Compara esta vacante con tu CV");
  await expect(analysis).toContainText("Manda tu CV y la descripción a Anthropic.");
  await analysis.getByRole("button", { name: "Analizar" }).click();

  // While Claude answers, the button waits.
  await expect(analysis.getByRole("button", { name: "Analizando…" })).toBeDisabled();
  await expect(analysis).toContainText("Puede tardar un minuto.");

  await expect(analysis).toContainText("Ajuste Medio");
  await expect(analysis).toContainText(ANALYSIS.fitReason);
  const requirements = analysis.getByRole("listitem").filter({ has: page.locator(".sr-only") });
  await expect(requirements).toHaveCount(3);
  await expect(requirements.nth(0)).toContainText("Lo cumples: 5+ años de TypeScript Obligatorio");
  await expect(requirements.nth(0)).toContainText("Acme Robotics, 2022-2026");
  await expect(requirements.nth(1)).toContainText("En parte: Liderazgo técnico");
  await expect(requirements.nth(2)).toContainText("Te falta: GraphQL Deseable");
  await expect(analysis).toContainText("Desplegar una API en Kubernetes");
  await expect(analysis).toContainText("Es requisito y tu CV no lo muestra.");
  await expect(analysis).toContainText("con claude-opus-5-5.");
  await expect(analysis.getByRole("button", { name: "Volver a analizar" })).toBeEnabled();

  // What the test API sent to the fake Claude API: the description, the CV and the page's language.
  expect(claude.requests).toHaveLength(1);
  const [{ content }] = claude.requests[0].messages;
  expect(content).toContain(DESCRIPTION);
  expect(content).toContain(CV);
  expect(content).toContain("Spanish (Mexico)");
});

test("says what is missing before analyzing, and where to fix it", async ({ page, api }) => {
  await api.setupAdmin();
  const job = await api.createJob({ company: "Initech", title: "Senior Fullstack Engineer" });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);

  const analysis = section(page);
  await expect(analysis).toContainText("Primero guarda tu CV.");
  await expect(analysis.getByRole("button", { name: "Analizar" })).toBeDisabled();
  await expect(analysis.getByRole("link", { name: "Ir a Mi CV" })).toHaveAttribute("href", "/es/cv");

  await api.saveCv(CV);
  await page.reload();
  await expect(analysis).toContainText("Esta vacante no tiene descripción.");
  await expect(analysis.getByRole("button", { name: "Analizar" })).toBeDisabled();
  await analysis.getByRole("link", { name: "Editar la vacante" }).click();
  await expect(page).toHaveURL(new RegExp(`/es/jobs/${job}/edit$`));
  expect(claude.requests).toHaveLength(0);
});

test("warns when the CV or the description changed since, until it runs again", async ({ page, api }) => {
  await api.setupAdmin();
  await api.saveCv(CV);
  const job = await api.createJob({ company: "Initech", title: "Senior Fullstack Engineer", description: DESCRIPTION });
  claude.answer(ANALYSIS);
  await api.runAnalysis(job);
  await api.saveCv(`${CV}\n- Side project: a Kubernetes homelab.`);
  await api.updateJob(job, { description: `${DESCRIPTION} Remote.` });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);

  const analysis = section(page);
  const note = analysis.getByRole("note");
  await expect(note).toContainText("Tu CV cambió desde este análisis.");
  await expect(note).toContainText("La descripción cambió desde este análisis.");

  claude.answer({ ...ANALYSIS, fit: "high" });
  await analysis.getByRole("button", { name: "Volver a analizar" }).click();
  await expect(analysis).toContainText("Ajuste Alto");
  await expect(note).toHaveCount(0);
});

test("says so when an analysis fails, and keeps the previous one", async ({ page, api }) => {
  await api.setupAdmin();
  await api.saveCv(CV);
  const job = await api.createJob({ company: "Initech", title: "Senior Fullstack Engineer", description: DESCRIPTION });
  claude.answer(ANALYSIS);
  await api.runAnalysis(job);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);
  const analysis = section(page);

  claude.fail(500);
  await analysis.getByRole("button", { name: "Volver a analizar" }).click();
  await expect(analysis).toContainText("La API de Claude falló. Intenta de nuevo en un momento.");
  await expect(analysis).toContainText("Ajuste Medio");

  claude.answer({}, { stopReason: "refusal" });
  await analysis.getByRole("button", { name: "Reintentar" }).click();
  await expect(analysis).toContainText("El modelo no quiso analizar esta vacante.");

  claude.answer({ ...ANALYSIS, fit: "great" });
  await analysis.getByRole("button", { name: "Reintentar" }).click();
  await expect(analysis).toContainText("no fue un análisis válido, así que no se guardó");
  await expect(analysis).toContainText("Ajuste Medio");

  // When Claude answers again, the message goes away.
  claude.answer({ ...ANALYSIS, fit: "low" });
  await analysis.getByRole("button", { name: "Reintentar" }).click();
  await expect(analysis).toContainText("Ajuste Bajo");
  await expect(analysis.getByText("Intenta de nuevo")).toHaveCount(0);
});

test("explains when analysis is off", async ({ page, api }) => {
  await api.setupAdmin();
  await api.saveCv(CV);
  const job = await api.createJob({ company: "Initech", title: "Senior Fullstack Engineer", description: DESCRIPTION });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);

  // The test API always has a key, so the answer of an API without one is played here.
  await page.route("**/api/jobs/*/analysis", (route) =>
    route.fulfill({ status: 503, json: { statusCode: 503, error: "ai_not_configured" } }),
  );
  await section(page).getByRole("button", { name: "Analizar" }).click();
  await expect(section(page)).toContainText("falta ANTHROPIC_API_KEY en kairo-api/.env");
});

test("shows an analysis in English, saying the language it was written in", async ({ page, api }) => {
  await api.setupAdmin();
  await api.saveCv(CV);
  const job = await api.createJob({ company: "Initech", title: "Senior Fullstack Engineer", description: DESCRIPTION });
  claude.answer(ANALYSIS);
  await api.runAnalysis(job, "es");
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/en/jobs/${job}`);

  const analysis = section(page, "AI analysis");
  await expect(analysis).toContainText("Fit Medium");
  await expect(analysis).toContainText("You meet it: 5+ años de TypeScript Required");
  await expect(analysis).toContainText("Written in Spanish.");
  await expect(analysis.getByRole("button", { name: "Analyze again" })).toBeEnabled();
});

const WITH_GAPS = {
  ...ANALYSIS,
  requirements: [
    { text: "5+ años de TypeScript", importance: "required", match: "met", evidence: "Acme", skill: "TypeScript" },
    { text: "Kubernetes", importance: "required", match: "missing", evidence: null, skill: "Kubernetes" },
    { text: "Liderazgo técnico", importance: "required", match: "partial", evidence: "Mentoría", skill: null },
    { text: "GraphQL", importance: "nice_to_have", match: "partial", evidence: "Un curso", skill: "graphql" },
  ],
};

test("turns a gap into a learning item and a topic into a task, by a click", async ({ page, api }) => {
  await api.setupAdmin();
  await api.saveCv(CV);
  // GraphQL is already studied.
  await api.createLearningItem({ title: "GraphQL in Action", kind: "book", skills: ["GraphQL"] });
  const job = await api.createJob({ company: "Initech", title: "Senior Fullstack Engineer", description: DESCRIPTION });
  claude.answer(WITH_GAPS);
  await api.runAnalysis(job);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);
  const analysis = section(page);

  // Only gaps that name a skill get the button; a skill already studied gets a link instead.
  await expect(analysis.getByRole("button", { name: /a Aprendizaje$/ })).toHaveCount(1);
  await expect(analysis.getByRole("link", { name: "Ya lo estudias" })).toHaveCount(1);

  await analysis.getByRole("button", { name: "Agregar Kubernetes a Aprendizaje" }).click();
  await expect(analysis.getByRole("button", { name: /a Aprendizaje$/ })).toHaveCount(0);
  await expect(analysis.getByRole("link", { name: "Ya lo estudias" })).toHaveCount(2);

  // A topic becomes a task on the job, and says so.
  const topic = "Desplegar una API en Kubernetes";
  await analysis.getByRole("button", { name: `Agregar como tarea: ${topic}` }).click();
  await expect(analysis.getByText("En tus tareas")).toBeVisible();
  await expect(page.getByRole("main").getByRole("region", { name: "Tareas", exact: true })).toContainText(topic);

  // The new item: "Estudiar Kubernetes", to start, with the skill.
  await analysis.getByRole("link", { name: "Ya lo estudias" }).first().click();
  await expect(page).toHaveURL(/\/es\/learning\?skillId=/);
  const row = page.getByRole("main").getByRole("row", { name: /Estudiar Kubernetes/ });
  await expect(row).toContainText("Otro");
  await expect(row).toContainText("Kubernetes");
  await expect(row.getByLabel("Estado de Estudiar Kubernetes")).toHaveText("Por empezar");
});

test("says so when turning a gap or a topic into something fails", async ({ page, api }) => {
  await api.setupAdmin();
  await api.saveCv(CV);
  const job = await api.createJob({ company: "Initech", title: "Senior Fullstack Engineer", description: DESCRIPTION });
  claude.answer(WITH_GAPS);
  await api.runAnalysis(job);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);
  const analysis = section(page);

  // The API is down for these requests only.
  await page.route(/\/api\/(learning|tasks)$/, (route) =>
    route.request().method() === "POST" ? route.fulfill({ status: 500 }) : route.fallback(),
  );
  await analysis.getByRole("button", { name: "Agregar Kubernetes a Aprendizaje" }).click();
  await analysis.getByRole("button", { name: "Agregar como tarea: Desplegar una API en Kubernetes" }).click();
  await expect(analysis.getByText("Algo salió mal. Intenta de nuevo.")).toHaveCount(2);
  await expect(analysis.getByRole("button", { name: "Agregar Kubernetes a Aprendizaje" })).toBeEnabled();
});

test("never shows the analysis of another user's job", async ({ page, api }) => {
  await api.setupAdmin();
  await api.saveCv(CV);
  const job = await api.createJob({ company: "Initech", title: "Senior Fullstack Engineer", description: DESCRIPTION });
  claude.answer(ANALYSIS);
  await api.runAnalysis(job);
  const temporary = await api.createAccount("Grace Hopper", "grace@example.com");
  await api.choosePassword("grace@example.com", temporary, "abc123");

  await signIn(page, "grace@example.com", "abc123");
  await page.goto(`/es/jobs/${job}`);
  await expect(page.getByText("404")).toBeVisible();
  await expect(page.getByText(ANALYSIS.fitReason)).toHaveCount(0);
  expect(claude.requests).toHaveLength(1);
});
