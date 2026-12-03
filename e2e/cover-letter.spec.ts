import type { Page } from "@playwright/test";
import { FakeAnthropic } from "./fake-anthropic";
import { ADMIN, expect, signIn, test, type Api } from "./fixtures";

// Fictional data only. The letter is what the fake Claude API answers: the app itself always calls Claude.
const CV = `Ada Lovelace · ada@example.com · https://github.com/example
- Acme Robotics, Senior Engineer, 2022-2026: TypeScript, NestJS and React.`;

const DESCRIPTION = "We are hiring a Senior Fullstack Engineer with experience in TypeScript and NestJS for our team.";

const NOTE = "I have used Initech Cloud since 2024. The letter goes to Laura, the engineering lead.";

const LETTER = {
  content: {
    sender: {
      name: "Ada Lovelace",
      location: "Guadalajara, Mexico",
      email: "ada@example.com",
      phone: null,
      links: [{ label: "GitHub", url: "https://github.com/example" }],
    },
    greeting: "Dear Laura,",
    paragraphs: [
      "I am applying for the Senior Fullstack Engineer role at Initech, whose cloud I have used since 2024.",
      "At Acme Robotics I build APIs with NestJS and TypeScript.",
      "I would welcome a conversation about the role.",
    ],
    closing: "Best regards,",
  },
  evidence: [
    { claim: "Has used Initech Cloud since 2024", source: "Your note" },
    { claim: "Builds APIs with NestJS and TypeScript", source: "Acme Robotics, first bullet" },
  ],
};

const claude = new FakeAnthropic();
test.beforeAll(() => claude.start());
test.afterAll(() => claude.stop());
test.beforeEach(() => claude.reset());

/** Answers as the model writes: an empty string wherever there is nothing (the API's flatter model schema). */
const answer = (output: object, options?: Parameters<FakeAnthropic["answer"]>[1]) =>
  claude.answer(
    JSON.parse(JSON.stringify(output, (_key, value: unknown) => (value === null ? "" : value))),
    options,
  );

const main = (page: Page) => page.getByRole("main");

async function setUpJob(api: Api, description: string | null = DESCRIPTION) {
  await api.setupAdmin();
  await api.saveCv(CV);
  return api.createJob({ company: "Initech", title: "Senior Fullstack Engineer", description });
}

test("writes a letter from the note in the posting's language, and shows where each claim comes from", async ({
  page,
  api,
}) => {
  const job = await setUpJob(api);
  answer(LETTER, { delayMs: 1500 });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}/cover-letter`);

  const view = main(page);
  await expect(view.getByRole("heading", { name: "Carta de presentación", level: 1 })).toBeVisible();
  await expect(view).toContainText("sin inventar nada");
  // The posting is in English, and there is no tailored CV: English is proposed.
  await expect(view.getByLabel("Idioma de la carta")).toHaveText("Inglés");
  const note = view.getByLabel("Nota para esta carta (opcional)");
  await note.fill(NOTE);
  await expect(view).toContainText(`${NOTE.length}/1000 caracteres`);
  await view.getByRole("button", { name: "Generar" }).click();
  await expect(view.getByRole("button", { name: "Generando…" })).toBeDisabled();

  await expect(view).toContainText("Revisa que todo sea cierto antes de enviarla.");
  const letter = view.getByRole("article");
  await expect(letter.getByRole("heading", { name: "Ada Lovelace" })).toBeVisible();
  await expect(letter).toContainText("Guadalajara, Mexico ·ada@example.com ·github.com/example");
  await expect(letter.getByRole("link", { name: "github.com/example" })).toHaveAttribute(
    "href",
    "https://github.com/example",
  );
  await expect(letter).toContainText("Dear Laura,");
  await expect(letter).toContainText("At Acme Robotics I build APIs with NestJS and TypeScript.");
  await expect(letter).toContainText("Best regards,Ada Lovelace");
  await expect(view).toContainText("Escrita en inglés.");

  const evidence = view.getByRole("region", { name: "De dónde sale cada afirmación" });
  await expect(evidence.getByRole("listitem")).toHaveCount(2);
  await expect(evidence.getByRole("listitem").first()).toHaveText(
    "Has used Initech Cloud since 2024Fuente: Your note",
  );

  expect(claude.requests).toHaveLength(1);
  const [{ content }] = claude.requests[0].messages;
  expect(content).toContain(DESCRIPTION);
  expect(content).toContain(CV);
  expect(content).toContain(`<note>\n${NOTE}\n</note>`);
  expect(content).toContain("in English");

  // Generating again starts from the same note.
  await page.reload();
  await expect(view.getByLabel("Nota para esta carta (opcional)")).toHaveValue(NOTE);
  await expect(view.getByRole("button", { name: "Volver a generar" })).toBeVisible();
});

test("writes without a note, in the tailored CV's language", async ({ page, api }) => {
  const job = await setUpJob(api);
  // A tailored CV in Spanish, for a posting in English: the letter proposes Spanish, to match it.
  answer({
    content: {
      header: { name: "Ada Lovelace", headline: null, location: null, email: null, phone: null, links: [] },
      summary: null,
      experience: [],
      projects: [],
      education: [],
      skills: [],
    },
    changes: [],
  });
  await api.runTailoredCv(job, "es");
  answer(LETTER);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}/cover-letter`);

  const view = main(page);
  await expect(view.getByLabel("Idioma de la carta")).toHaveText("Español");
  await view.getByRole("button", { name: "Generar" }).click();
  await expect(view.getByRole("article")).toContainText("Dear Laura,");
  const content = claude.requests[1].messages[0].content;
  expect(content).not.toContain("<note>");
  expect(content).toContain("Spanish (Mexico)");
});

test("says what is missing before generating", async ({ page, api }) => {
  const job = await setUpJob(api, null);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}/cover-letter`);

  const view = main(page);
  await expect(view).toContainText("Esta vacante no tiene descripción.");
  await expect(view.getByRole("button", { name: "Generar" })).toBeDisabled();
  expect(claude.requests).toHaveLength(0);
});

test("says so when generating fails, and keeps the previous letter", async ({ page, api }) => {
  const job = await setUpJob(api);
  answer(LETTER);
  await api.runCoverLetter(job, { language: "en", note: NOTE });
  claude.fail(500);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}/cover-letter`);

  const view = main(page);
  await view.getByRole("button", { name: "Volver a generar" }).click();
  await expect(view).toContainText("La API de Claude falló. Intenta de nuevo en un momento.");
  await expect(view.getByRole("button", { name: "Reintentar" })).toBeEnabled();
  await expect(view.getByRole("article")).toContainText("Dear Laura,");
});

test("shows the cover letter page in English", async ({ page, api }) => {
  const job = await setUpJob(api);
  answer(LETTER);
  await api.runCoverLetter(job, { language: "es" });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/en/jobs/${job}/cover-letter`);

  const view = main(page);
  await expect(view.getByRole("heading", { name: "Cover letter", level: 1 })).toBeVisible();
  await expect(view.getByLabel("Letter language")).toHaveText("Spanish");
  await expect(view).toContainText("Written in Spanish.");
  await expect(view.getByRole("region", { name: "Where each claim comes from" })).toContainText(
    "Source: Acme Robotics, first bullet",
  );
});

test("never shows the cover letter of another user's job", async ({ page, api }) => {
  const job = await setUpJob(api);
  answer(LETTER);
  await api.runCoverLetter(job, { language: "en", note: NOTE });
  const temporary = await api.createAccount("Grace Hopper", "grace@example.com");
  await api.choosePassword("grace@example.com", temporary, "abc123");

  await signIn(page, "grace@example.com", "abc123");
  await page.goto(`/es/jobs/${job}/cover-letter`);
  await expect(page.getByText("404")).toBeVisible();
  await expect(page.getByText("Ada Lovelace")).toHaveCount(0);
  await expect(page.getByText(NOTE)).toHaveCount(0);
});
