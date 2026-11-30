import type { Page } from "@playwright/test";
import { FakeAnthropic } from "./fake-anthropic";
import { ADMIN, expect, signIn, test, type Api } from "./fixtures";

// Fictional data only. The CV is what the fake Claude API answers: the app itself always calls Claude.
const CV = `Ada Lovelace · ada@example.com · https://github.com/example
- Acme Robotics, Senior Engineer, 2022-2026: TypeScript, NestJS and React.`;

const DESCRIPTION = "We are hiring a Senior Fullstack Engineer with experience in TypeScript and NestJS for our team.";

const CONTENT = {
  header: {
    name: "Ada Lovelace",
    headline: "Senior Fullstack Engineer",
    location: "Guadalajara, Mexico",
    email: "ada@example.com",
    phone: null,
    links: [{ label: "GitHub", url: "https://github.com/example" }],
  },
  summary: "Fullstack engineer with four years of TypeScript and NestJS.",
  experience: [
    {
      organization: "Acme Robotics",
      location: "Remote",
      role: "Senior Engineer",
      start: "2022",
      end: null,
      bullets: ["Built APIs with NestJS and TypeScript.", "Led the move to a monorepo."],
    },
  ],
  projects: [{ name: "Job tracker CLI", description: "A command-line tool in Go", bullets: [] }],
  education: [
    {
      institution: "Universidad Ejemplo",
      location: null,
      degree: "B.Sc. Computer Science",
      start: "2015",
      end: "2019",
      details: [],
    },
  ],
  skills: [{ label: "Languages", items: ["TypeScript", "Go"] }],
};

const OUTPUT = {
  content: CONTENT,
  changes: [{ change: "Put the NestJS work first.", reason: "The posting asks for NestJS." }],
};

const claude = new FakeAnthropic();
test.beforeAll(() => claude.start());
test.afterAll(() => claude.stop());
test.beforeEach(() => claude.reset());

const cvPage = (page: Page) => page.getByRole("main");

async function setUpJob(api: Api, description: string | null = DESCRIPTION) {
  await api.setupAdmin();
  await api.saveCv(CV);
  return api.createJob({ company: "Initech", title: "Senior Fullstack Engineer", description });
}

test("generates a tailored CV in the posting's language, and shows it in the Harvard layout", async ({ page, api }) => {
  const job = await setUpJob(api);
  claude.answer(OUTPUT, { delayMs: 1500 });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}/cv`);

  const main = cvPage(page);
  await expect(main.getByRole("heading", { name: "CV a la medida", level: 1 })).toBeVisible();
  await expect(main).toContainText("sin inventar nada");
  // The posting is in English, so English is proposed.
  await expect(main.getByLabel("Idioma del CV")).toHaveText("Inglés");
  await main.getByRole("button", { name: "Generar" }).click();
  await expect(main.getByRole("button", { name: "Generando…" })).toBeDisabled();

  await expect(main).toContainText("Revisa que todo sea cierto antes de enviarlo.");
  const cv = main.getByRole("article");
  await expect(cv.getByRole("heading", { name: "Ada Lovelace" })).toBeVisible();
  await expect(cv).toContainText("Guadalajara, Mexico· ada@example.com· github.com/example");
  await expect(cv.getByRole("link", { name: "github.com/example" })).toHaveAttribute(
    "href",
    "https://github.com/example",
  );
  // Headings in the CV's language, not the page's.
  for (const heading of ["Summary", "Experience", "Projects", "Education", "Skills"]) {
    await expect(cv.getByRole("heading", { name: heading })).toBeVisible();
  }
  await expect(cv).toContainText("Acme RoboticsRemote");
  await expect(cv).toContainText("Senior Engineer2022 – Present");
  await expect(cv).toContainText("Led the move to a monorepo.");
  await expect(cv).toContainText("B.Sc. Computer Science2015 – 2019");
  await expect(cv).toContainText("Languages: TypeScript, Go");
  await expect(main).toContainText("Escrito en inglés.");

  await main.getByText("Qué cambió y por qué (1 cambio)").click();
  await expect(main).toContainText("Put the NestJS work first.");
  await expect(main).toContainText("The posting asks for NestJS.");

  expect(claude.requests).toHaveLength(1);
  const [{ content }] = claude.requests[0].messages;
  expect(content).toContain(DESCRIPTION);
  expect(content).toContain(CV);
  expect(content).toContain("in English");
});

test("writes it in Spanish when chosen, with Spanish headings", async ({ page, api }) => {
  const job = await setUpJob(api);
  claude.answer(OUTPUT);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}/cv`);

  const main = cvPage(page);
  await main.getByLabel("Idioma del CV").click();
  await page.getByRole("option", { name: "Español" }).click();
  await main.getByRole("button", { name: "Generar" }).click();

  const cv = main.getByRole("article");
  await expect(cv.getByRole("heading", { name: "Experiencia" })).toBeVisible();
  await expect(cv).toContainText("Senior Engineer2022 – Actualidad");
  await expect(main.getByLabel("Idioma del CV")).toHaveText("Español");
  expect(claude.requests[0].messages[0].content).toContain("Spanish (Mexico)");
});

test("says what is missing before generating", async ({ page, api }) => {
  const job = await setUpJob(api, null);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}/cv`);

  const main = cvPage(page);
  await expect(main).toContainText("Esta vacante no tiene descripción.");
  await expect(main.getByRole("button", { name: "Generar" })).toBeDisabled();
  expect(claude.requests).toHaveLength(0);
});

test("says so when generating fails, and keeps the previous CV", async ({ page, api }) => {
  const job = await setUpJob(api);
  claude.answer(OUTPUT);
  await api.runTailoredCv(job);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}/cv`);
  const main = cvPage(page);

  claude.fail(500);
  await main.getByRole("button", { name: "Volver a generar" }).click();
  await expect(main).toContainText("La API de Claude falló. Intenta de nuevo en un momento.");
  await expect(main.getByRole("article")).toContainText("Ada Lovelace");

  claude.answer({ content: { ...CONTENT, header: { ...CONTENT.header, name: "" } }, changes: [] });
  await main.getByRole("button", { name: "Reintentar" }).click();
  await expect(main).toContainText("no fue un CV válido, así que no se guardó");
});

test("warns when the CV or the description changed since", async ({ page, api }) => {
  const job = await setUpJob(api);
  claude.answer(OUTPUT);
  await api.runTailoredCv(job);
  await api.saveCv(`${CV}\n- Kubernetes homelab.`);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}/cv`);

  await expect(cvPage(page).getByRole("note")).toContainText("Tu CV cambió desde que se generó este.");
});

test("shows the tailored CV page in English", async ({ page, api }) => {
  const job = await setUpJob(api);
  claude.answer(OUTPUT);
  await api.runTailoredCv(job, "es");
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/en/jobs/${job}/cv`);

  const main = cvPage(page);
  await expect(main.getByRole("heading", { name: "Tailored CV", level: 1 })).toBeVisible();
  await expect(main.getByLabel("CV language")).toHaveText("Spanish");
  await expect(main).toContainText("Written in Spanish.");
  await expect(main.getByRole("article").getByRole("heading", { name: "Experiencia" })).toBeVisible();
});

test("never shows the tailored CV of another user's job", async ({ page, api }) => {
  const job = await setUpJob(api);
  claude.answer(OUTPUT);
  await api.runTailoredCv(job);
  const temporary = await api.createAccount("Grace Hopper", "grace@example.com");
  await api.choosePassword("grace@example.com", temporary, "abc123");

  await signIn(page, "grace@example.com", "abc123");
  await page.goto(`/es/jobs/${job}/cv`);
  await expect(page.getByText("404")).toBeVisible();
  await expect(page.getByText("Ada Lovelace")).toHaveCount(0);
});
