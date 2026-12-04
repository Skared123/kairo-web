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
  claude.answer(JSON.parse(JSON.stringify(output, (_key, value: unknown) => (value === null ? "" : value))), options);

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
  await expect(evidence.getByRole("listitem").first()).toHaveText("Has used Initech Cloud since 2024Fuente: Your note");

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

test.describe("editing", () => {
  async function openLetter(page: Page, api: Api) {
    const job = await setUpJob(api);
    answer(LETTER);
    await api.runCoverLetter(job, { language: "en", note: NOTE });
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto(`/es/jobs/${job}/cover-letter`);
    return job;
  }

  test("edits the whole letter, and keeps the evidence as generated", async ({ page, api }) => {
    await openLetter(page, api);
    const view = main(page);
    await view.getByRole("button", { name: "Editar carta" }).click();
    const dialog = page.getByRole("dialog", { name: "Editar carta" });

    // The form holds the letter as saved.
    await expect(dialog.getByLabel("Saludo")).toHaveValue("Dear Laura,");
    await expect(dialog.getByLabel("Párrafo 3", { exact: true })).toHaveValue(
      "I would welcome a conversation about the role.",
    );
    await expect(dialog.getByLabel("Correo")).toHaveValue("ada@example.com");

    // Nothing invalid is sent: an empty greeting, or fewer than two paragraphs.
    await dialog.getByLabel("Saludo").fill("");
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(dialog).toContainText("Este campo es obligatorio.");
    await dialog.getByRole("button", { name: "Quitar párrafo 3" }).click();
    await expect(dialog.getByRole("button", { name: "Quitar párrafo 2" })).toBeDisabled();

    await dialog.getByLabel("Saludo").fill("Dear Initech team,");
    await dialog
      .getByLabel("Párrafo 2", { exact: true })
      .fill("At Acme Robotics I lead the API work, in NestJS and TypeScript.");
    await dialog.getByLabel("Lugar").fill("");
    await dialog.getByRole("button", { name: "Agregar párrafo" }).click();
    await dialog.getByLabel("Párrafo 3", { exact: true }).fill("Thank you for your time.");
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(dialog).toBeHidden();

    const letter = view.getByRole("article");
    await expect(letter).toContainText("Dear Initech team,");
    await expect(letter).toContainText("At Acme Robotics I lead the API work, in NestJS and TypeScript.");
    await expect(letter).toContainText("Thank you for your time.");
    await expect(letter).not.toContainText("I would welcome a conversation");
    await expect(letter).not.toContainText("Guadalajara");
    await expect(view).toContainText("Con tus ediciones.");
    const evidence = view.getByRole("region", { name: "De dónde sale cada afirmación" });
    await expect(evidence).toContainText("Describe la carta como se generó, antes de tus ediciones.");
    await expect(evidence.getByRole("listitem")).toHaveCount(2);
  });

  test("asks before generating again over an edited letter", async ({ page, api }) => {
    const job = await setUpJob(api);
    answer(LETTER);
    await api.runCoverLetter(job, { language: "en", note: NOTE });
    await api.editCoverLetter(job, { ...LETTER.content, greeting: "Dear Initech team," });
    answer({ ...LETTER, content: { ...LETTER.content, greeting: "Hello Laura," } });
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto(`/es/jobs/${job}/cover-letter`);
    claude.requests.length = 0;

    const view = main(page);
    await view.getByRole("button", { name: "Volver a generar" }).click();
    const confirm = page.getByRole("alertdialog", { name: "¿Volver a generar la carta?" });
    await expect(confirm).toContainText("Esta carta tiene tus ediciones.");
    await confirm.getByRole("button", { name: "Cancelar" }).click();
    await expect(view.getByRole("article")).toContainText("Dear Initech team,");
    expect(claude.requests).toHaveLength(0);

    await view.getByRole("button", { name: "Volver a generar" }).click();
    await confirm.getByRole("button", { name: "Volver a generar" }).click();
    await expect(view.getByRole("article")).toContainText("Hello Laura,");
    await expect(view).not.toContainText("Con tus ediciones.");
    expect(claude.requests).toHaveLength(1);
  });
});

test.describe("copying", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("copies the letter as plain text, without the sender's details", async ({ page, api }) => {
    const job = await setUpJob(api);
    answer(LETTER);
    await api.runCoverLetter(job, { language: "en", note: NOTE });
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto(`/es/jobs/${job}/cover-letter`);

    const view = main(page);
    await view.getByRole("button", { name: "Copiar texto" }).click();
    await expect(view.getByRole("button", { name: "Copiado" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      ["Dear Laura,", ...LETTER.content.paragraphs, "Best regards,\nAda Lovelace"].join("\n\n"),
    );
    // The confirmation goes away by itself.
    await expect(view.getByRole("button", { name: "Copiar texto" })).toBeVisible({ timeout: 5000 });
  });
});

test.describe("printing", () => {
  test("downloads the PDF through the print dialog, named after the letter and the job", async ({ page, api }) => {
    const job = await setUpJob(api);
    answer(LETTER);
    await api.runCoverLetter(job, { language: "en" });
    // The real dialog cannot open in a test: record what the page looks like when it would.
    await page.addInitScript(() => {
      window.print = () => {
        (window as unknown as { printedTitle: string }).printedTitle = document.title;
        window.dispatchEvent(new Event("afterprint"));
      };
    });
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto(`/es/jobs/${job}/cover-letter`);
    const title = await page.title();

    await main(page).getByRole("button", { name: "Descargar PDF" }).click();
    expect(await page.evaluate(() => (window as unknown as { printedTitle: string }).printedTitle)).toBe(
      "Ada Lovelace - Cover letter - Initech",
    );
    // The title comes back once the dialog closes.
    expect(await page.title()).toBe(title);
  });

  test("prints the letter alone, with today's date and the company, on one Letter page", async ({ page, api }) => {
    const job = await setUpJob(api);
    // A letter as long as the prompt allows: 400 words in four paragraphs.
    const sentence = "I build APIs with NestJS and TypeScript and care about tests that catch real bugs. ";
    const paragraph = (topic: string) => `${topic} ${sentence.repeat(7)}`.trim();
    answer({
      ...LETTER,
      content: {
        ...LETTER.content,
        paragraphs: ["Opening.", "Experience.", "Teamwork.", "Closing."].map(paragraph),
      },
    });
    await api.runCoverLetter(job, { language: "en", note: NOTE });
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto(`/es/jobs/${job}/cover-letter`);
    const view = main(page);
    const letter = view.getByRole("article");
    await expect(letter).toBeVisible();

    // Today, written out in the letter's language, then the company.
    const today = await page.evaluate(() => new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(new Date()));
    await expect(letter).toContainText(`${today}Initech`);

    await page.emulateMedia({ media: "print" });
    await expect(page.getByRole("banner")).toBeHidden();
    await expect(view.getByRole("heading", { name: "Carta de presentación", level: 1 })).toBeHidden();
    await expect(view.getByLabel("Nota para esta carta (opcional)")).toBeHidden();
    await expect(view.getByRole("button", { name: "Descargar PDF" })).toBeHidden();
    await expect(view.getByRole("button", { name: "Editar carta" })).toBeHidden();
    await expect(view.getByRole("button", { name: "Copiar texto" })).toBeHidden();
    await expect(view.getByText("Revisa que todo sea cierto")).toBeHidden();
    await expect(view.getByRole("region", { name: "De dónde sale cada afirmación" })).toBeHidden();
    await expect(letter).toBeVisible();
    // On paper the margins are @page's alone: the letter keeps no padding of its own.
    await expect(letter).toHaveCSS("padding-left", "0px");

    // Chromium's own PDF of the page, with the @page size and margins: one page.
    const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
    expect(pdf.match(/\/Type\s*\/Page(?!s)/g)).toHaveLength(1);
    expect(pdf).toMatch(/\/MediaBox\s*\[\s*0 0 612 792\s*\]/);
  });
});

test("leads from the job's page to its cover letter", async ({ page, api }) => {
  const job = await setUpJob(api);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);

  const block = page.getByRole("main").getByRole("region", { name: "Carta de presentación", exact: true });
  await expect(block).toContainText("Una carta para esta vacante");
  await expect(block.getByRole("link", { name: "Crear carta" })).toHaveAttribute(
    "href",
    `/es/jobs/${job}/cover-letter`,
  );

  answer(LETTER);
  await api.runCoverLetter(job, { language: "en" });
  await api.editCoverLetter(job, { ...LETTER.content, greeting: "Dear Initech team," });
  await page.reload();
  await expect(block.getByText(/^Generada el .+, en inglés\. Con tus ediciones\.$/)).toBeVisible();
  await block.getByRole("link", { name: "Ver carta" }).click();
  await expect(page.getByRole("main").getByRole("heading", { name: "Carta de presentación", level: 1 })).toBeVisible();
});
