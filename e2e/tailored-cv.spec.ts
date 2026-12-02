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

/** Answers as the model writes a CV: an empty string wherever it has nothing (the API's flatter model schema). */
const answer = (output: object, options?: Parameters<FakeAnthropic["answer"]>[1]) =>
  claude.answer(
    JSON.parse(JSON.stringify(output, (_key, value: unknown) => (value === null ? "" : value))),
    options,
  );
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
  answer(OUTPUT, { delayMs: 1500 });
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
  await expect(cv).toContainText("Guadalajara, Mexico ·ada@example.com ·github.com/example");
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
  answer(OUTPUT);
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
  answer(OUTPUT);
  await api.runTailoredCv(job);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}/cv`);
  const main = cvPage(page);

  claude.fail(500);
  await main.getByRole("button", { name: "Volver a generar" }).click();
  await expect(main).toContainText("La API de Claude falló. Intenta de nuevo en un momento.");
  await expect(main.getByRole("article")).toContainText("Ada Lovelace");

  answer({ content: { ...CONTENT, header: { ...CONTENT.header, name: "" } }, changes: [] });
  await main.getByRole("button", { name: "Reintentar" }).click();
  await expect(main).toContainText("no fue un CV válido, así que no se guardó");
});

test("warns when the CV or the description changed since", async ({ page, api }) => {
  const job = await setUpJob(api);
  answer(OUTPUT);
  await api.runTailoredCv(job);
  await api.saveCv(`${CV}\n- Kubernetes homelab.`);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}/cv`);

  await expect(cvPage(page).getByRole("note")).toContainText("Tu CV cambió desde que se generó este.");
});

test("shows the tailored CV page in English", async ({ page, api }) => {
  const job = await setUpJob(api);
  answer(OUTPUT);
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
  answer(OUTPUT);
  await api.runTailoredCv(job);
  const temporary = await api.createAccount("Grace Hopper", "grace@example.com");
  await api.choosePassword("grace@example.com", temporary, "abc123");

  await signIn(page, "grace@example.com", "abc123");
  await page.goto(`/es/jobs/${job}/cv`);
  await expect(page.getByText("404")).toBeVisible();
  await expect(page.getByText("Ada Lovelace")).toHaveCount(0);
});

test.describe("editing", () => {
  async function openTailored(page: Page, api: Api) {
    const job = await setUpJob(api);
    answer(OUTPUT);
    await api.runTailoredCv(job);
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto(`/es/jobs/${job}/cv`);
    return job;
  }

  test("edits one section, keeping the rest, and marks the CV as edited", async ({ page, api }) => {
    await openTailored(page, api);
    const main = cvPage(page);
    await main.getByRole("button", { name: "Editar Resumen" }).click();

    const dialog = page.getByRole("dialog", { name: "Resumen" });
    await expect(dialog.getByLabel("Resumen", { exact: true })).toHaveValue(CONTENT.summary);
    await dialog.getByLabel("Resumen", { exact: true }).fill("Engineer who ships APIs with NestJS.");
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(dialog).toBeHidden();

    const cv = main.getByRole("article");
    await expect(cv).toContainText("Engineer who ships APIs with NestJS.");
    await expect(cv).toContainText("Led the move to a monorepo.");
    await expect(main).toContainText("Con tus ediciones.");
  });

  test("edits jobs and their bullets, and adds and removes entries", async ({ page, api }) => {
    await openTailored(page, api);
    const main = cvPage(page);
    const cv = main.getByRole("article");

    await main.getByRole("button", { name: "Editar Experiencia" }).click();
    const dialog = page.getByRole("dialog", { name: "Experiencia" });
    await dialog.getByLabel("Viñetas").first().fill("Built APIs with NestJS.\n\nWrote the integration tests.");
    await dialog.getByRole("button", { name: "Agregar empleo" }).click();
    await dialog.getByLabel("Empresa").nth(1).fill("Globex");
    await dialog.getByLabel("Puesto").nth(1).fill("Backend Engineer");
    await dialog.getByLabel("Desde").nth(1).fill("2020");
    await dialog.getByLabel("Hasta").nth(1).fill("2022");
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(dialog).toBeHidden();
    await expect(cv).toContainText("Wrote the integration tests.");
    await expect(cv).not.toContainText("Led the move to a monorepo.");
    await expect(cv).toContainText("Backend Engineer2020 – 2022");

    // Removing the only project takes the section away, and it can be added back.
    await main.getByRole("button", { name: "Editar Proyectos" }).click();
    const projects = page.getByRole("dialog", { name: "Proyectos" });
    await projects.getByRole("button", { name: "Quitar Job tracker CLI" }).click();
    await projects.getByRole("button", { name: "Guardar" }).click();
    await expect(projects).toBeHidden();
    await expect(cv.getByRole("heading", { name: "Projects" })).toHaveCount(0);
    await expect(main.getByRole("button", { name: "Agregar Proyectos" })).toBeVisible();
  });

  test("refuses edits outside the limits, and Cancel changes nothing", async ({ page, api }) => {
    await openTailored(page, api);
    const main = cvPage(page);

    await main.getByRole("button", { name: "Editar Encabezado" }).click();
    const header = page.getByRole("dialog", { name: "Encabezado" });
    await header.getByLabel("Dirección").fill("javascript:alert(1)");
    await header.getByRole("button", { name: "Guardar" }).click();
    await expect(header.getByText("Escribe un enlace que empiece con http:// o https://.")).toBeVisible();
    await header.getByRole("button", { name: "Cancelar" }).click();
    await expect(header).toBeHidden();

    await main.getByRole("button", { name: "Editar Experiencia" }).click();
    const experience = page.getByRole("dialog", { name: "Experiencia" });
    await experience.getByLabel("Viñetas").fill(Array.from({ length: 9 }, (_, i) => `Bullet ${i + 1}.`).join("\n"));
    await experience.getByRole("button", { name: "Guardar" }).click();
    await expect(experience.getByText("Máximo 8.", { exact: true })).toBeVisible();
    await experience.getByRole("button", { name: "Cancelar" }).click();

    await expect(main.getByRole("article").getByRole("link", { name: "github.com/example" })).toBeVisible();
    await expect(main).not.toContainText("Con tus ediciones.");
  });

  test("says so when saving an edit fails, and keeps the form open", async ({ page, api }) => {
    await openTailored(page, api);
    await page.route("**/api/jobs/*/tailored-cv", (route) =>
      route.request().method() === "PATCH" ? route.fulfill({ status: 500 }) : route.fallback(),
    );
    await cvPage(page).getByRole("button", { name: "Editar Resumen" }).click();
    const dialog = page.getByRole("dialog", { name: "Resumen" });
    await dialog.getByLabel("Resumen", { exact: true }).fill("A new summary.");
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(dialog.getByText("Algo salió mal. Intenta de nuevo.")).toBeVisible();
    await expect(dialog.getByLabel("Resumen", { exact: true })).toHaveValue("A new summary.");
  });

  test("asks before generating again over an edited CV", async ({ page, api }) => {
    const job = await openTailored(page, api);
    await api.editTailoredCv(job, { ...CONTENT, summary: "My own summary." });
    await page.reload();
    const main = cvPage(page);
    claude.reset();
    answer({ ...OUTPUT, content: { ...CONTENT, summary: "A fresh summary." } });

    await main.getByRole("button", { name: "Volver a generar" }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toContainText("Al generarlo de nuevo se pierden.");
    await confirm.getByRole("button", { name: "Cancelar" }).click();
    expect(claude.requests).toHaveLength(0);
    await expect(main.getByRole("article")).toContainText("My own summary.");

    await main.getByRole("button", { name: "Volver a generar" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Volver a generar" }).click();
    await expect(main.getByRole("article")).toContainText("A fresh summary.");
    await expect(main).not.toContainText("Con tus ediciones.");
  });
});

test.describe("printing", () => {
  test("downloads the PDF through the print dialog, named after the CV and the job", async ({ page, api }) => {
    const job = await setUpJob(api);
    answer(OUTPUT);
    await api.runTailoredCv(job);
    // The real dialog cannot open in a test: record what the page looks like when it would.
    await page.addInitScript(() => {
      window.print = () => {
        (window as unknown as { printedTitle: string }).printedTitle = document.title;
        window.dispatchEvent(new Event("afterprint"));
      };
    });
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto(`/es/jobs/${job}/cv`);
    const title = await page.title();

    await cvPage(page).getByRole("button", { name: "Descargar PDF" }).click();
    expect(await page.evaluate(() => (window as unknown as { printedTitle: string }).printedTitle)).toBe(
      "Ada Lovelace - CV - Initech",
    );
    // The title comes back once the dialog closes.
    expect(await page.title()).toBe(title);
  });

  test("wraps the contact line between parts, never before a dot", async ({ page, api }) => {
    const job = await setUpJob(api);
    const header = {
      ...CONTENT.header,
      phone: "+52 33 0000 0000",
      links: [
        { label: "GitHub", url: "https://github.com/example" },
        { label: "Portfolio", url: "https://portfolio.example/ada-lovelace" },
        { label: "Blog", url: "https://blog.example/ada" },
      ],
    };
    answer({ ...OUTPUT, content: { ...CONTENT, header } });
    await api.runTailoredCv(job);
    await page.setViewportSize({ width: 480, height: 900 });
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto(`/es/jobs/${job}/cv`);

    const line = cvPage(page).getByRole("article").locator("header p").filter({ hasText: "ada@example.com" });
    await expect(line).toBeVisible();
    // Each part with its dot, grouped by the row it lands on.
    const rows = await line.evaluate((p) => {
      const byTop = new Map<number, string[]>();
      for (const part of Array.from(p.children)) {
        const top = Math.round(part.getBoundingClientRect().top);
        byTop.set(top, [...(byTop.get(top) ?? []), (part.textContent ?? "").replace(/\u00a0/g, " ")]);
      }
      return Array.from(byTop.values());
    });

    expect(rows.length).toBeGreaterThan(1);
    const parts = rows.flat();
    expect(parts).toEqual([
      "Guadalajara, Mexico ·",
      "ada@example.com ·",
      "+52 33 0000 0000 ·",
      "github.com/example ·",
      "portfolio.example/ada-lovelace ·",
      "blog.example/ada",
    ]);
    for (const row of rows) {
      expect(row[0]).not.toMatch(/^·/);
    }
  });

  test("prints the CV alone, on one Letter page", async ({ page, api }) => {
    const job = await setUpJob(api);
    answer(OUTPUT);
    await api.runTailoredCv(job);
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto(`/es/jobs/${job}/cv`);
    const main = cvPage(page);
    await expect(main.getByRole("article")).toBeVisible();

    await page.emulateMedia({ media: "print" });
    await expect(page.getByRole("banner")).toBeHidden();
    await expect(main.getByRole("heading", { name: "CV a la medida", level: 1 })).toBeHidden();
    await expect(main.getByRole("button", { name: "Descargar PDF" })).toBeHidden();
    await expect(main.getByRole("button", { name: "Volver a generar" })).toBeHidden();
    await expect(main.getByRole("button", { name: "Editar Experiencia" })).toBeHidden();
    await expect(main.getByText("Revisa que todo sea cierto")).toBeHidden();
    await expect(main.getByRole("article")).toBeVisible();
    // On paper the margins are @page's alone: the CV keeps no padding of its own.
    await expect(main.getByRole("article")).toHaveCSS("padding-left", "0px");

    // Chromium's own PDF of the page, with the @page size and margins: one page.
    const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
    expect(pdf.match(/\/Type\s*\/Page(?!s)/g)).toHaveLength(1);
    expect(pdf).toMatch(/\/MediaBox\s*\[\s*0 0 612 792\s*\]/);
  });
});

test("leads from the job's page to its tailored CV", async ({ page, api }) => {
  const job = await setUpJob(api);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);

  const block = page.getByRole("main").getByRole("region", { name: "CV a la medida", exact: true });
  await expect(block).toContainText("Una versión de tu CV para esta vacante");
  await expect(block.getByRole("link", { name: "Crear CV a la medida" })).toHaveAttribute("href", `/es/jobs/${job}/cv`);

  answer(OUTPUT);
  await api.runTailoredCv(job);
  await page.reload();
  await expect(block.getByText(/^Generado el .+, en inglés\.$/)).toBeVisible();
  await block.getByRole("link", { name: "Ver CV a la medida" }).click();
  await expect(page.getByRole("main").getByRole("heading", { name: "CV a la medida", level: 1 })).toBeVisible();
});
