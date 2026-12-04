import { FakeJobBoards } from "./fake-job-boards";
import { ADMIN, expect, openAccountMenu, signIn, test } from "./fixtures";

// Fictional companies only. The Radar reads these fake boards through the test API (API decision 062).
const boards = new FakeJobBoards();
test.beforeAll(() => boards.start());
test.afterAll(() => boards.stop());
test.beforeEach(() => boards.reset());

const GRACE = { name: "Grace Hopper", email: "grace@example.com", password: "a long passphrase" };

test("adds a company from its careers page, and explains what cannot be added", async ({ page, api }) => {
  await api.setupAdmin();
  boards.answer("lever", "globex", []);
  await signIn(page, ADMIN.email, ADMIN.password);

  await page.getByRole("banner").getByRole("link", { name: "Radar" }).click();
  await expect(page).toHaveURL(/\/es\/radar$/);
  await expect(page.getByRole("banner").getByRole("link", { name: "Radar" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Radar", level: 1 })).toBeVisible();
  await expect(page.getByText("Todavía no sigues ninguna empresa.")).toBeVisible();

  const field = page.getByLabel("Página de empleos");
  const add = page.getByRole("button", { name: "Agregar" });
  await field.fill("https://www.linkedin.com/jobs/view/123");
  await add.click();
  await expect(page.getByText("Pega una página de empleos de Greenhouse, Lever o Ashby.")).toBeVisible();

  await field.fill("https://jobs.lever.co/nobody");
  await add.click();
  await expect(page.getByText("No hay una bolsa con ese nombre.")).toBeVisible();

  await field.fill("https://jobs.lever.co/globex/a1b2c3");
  await add.click();
  const companies = page.getByRole("list", { name: "Empresas" });
  await expect(companies.getByRole("listitem")).toHaveCount(1);
  await expect(companies).toContainText("globex");
  await expect(companies).toContainText("Lever · globex");
  await expect(companies).toContainText("Sin revisar todavía");
  await expect(companies.getByRole("link", { name: /Lever · globex/ })).toHaveAttribute(
    "href",
    "https://jobs.lever.co/globex",
  );
  await expect(field).toHaveValue("");

  await field.fill("jobs.lever.co/globex");
  await add.click();
  await expect(page.getByText("Ya sigues esta empresa.")).toBeVisible();
});

test("adds a company on Lever's EU region, linked to its EU careers page", async ({ page, api }) => {
  await api.setupAdmin();
  boards.answer("lever_eu", "globex", []);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/radar");

  await page.getByLabel("Página de empleos").fill("https://jobs.eu.lever.co/globex/a1b2c3");
  await page.getByRole("button", { name: "Agregar" }).click();
  const companies = page.getByRole("list", { name: "Empresas" });
  await expect(companies).toContainText("Lever EU · globex");
  await expect(companies.getByRole("link", { name: /Lever EU · globex/ })).toHaveAttribute(
    "href",
    "https://jobs.eu.lever.co/globex",
  );
});

test("renames and removes a company", async ({ page, api }) => {
  await api.setupAdmin();
  boards.answer("greenhouse", "acmerobotics", { jobs: [], meta: { total: 0 } });
  await api.addRadarSource("https://job-boards.greenhouse.io/acmerobotics");
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/radar");

  await page.getByRole("button", { name: "Renombrar acmerobotics" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre").fill("Acme Robotics");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  const companies = page.getByRole("list", { name: "Empresas" });
  await expect(companies).toContainText("Acme Robotics");
  await expect(companies).toContainText("Greenhouse · acmerobotics");

  await page.getByRole("button", { name: "Quitar Acme Robotics" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("Las que ya agregaste a tus vacantes se quedan.");
  await confirm.getByRole("button", { name: "Quitar" }).click();
  await expect(page.getByText("Todavía no sigues ninguna empresa.")).toBeVisible();
});

test("shows when a company was checked, and what went wrong", async ({ page, api }) => {
  await api.setupAdmin();
  boards.answer("lever", "globex", []);
  boards.answer("ashby", "Initech", { apiVersion: "1", jobs: [] });
  await api.addRadarSource("https://jobs.lever.co/globex");
  await api.addRadarSource("https://jobs.ashbyhq.com/Initech");
  boards.answerRaw("ashby", "Initech", 503, "Service Unavailable");
  await api.checkRadar();
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/radar");

  const companies = page.getByRole("list", { name: "Empresas" });
  const globex = companies.getByRole("listitem").filter({ hasText: "globex" });
  const initech = companies.getByRole("listitem").filter({ hasText: "Initech" });
  await expect(globex).toContainText(/Revisada el .+/);
  await expect(globex).not.toContainText("En la última revisión");
  await expect(initech).toContainText("En la última revisión, la bolsa no respondió.");
});

test("saves the filter, each word once", async ({ page, api }) => {
  await api.setupAdmin();
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/radar");

  const include = page.getByLabel("El título debe tener alguna de estas palabras");
  const exclude = page.getByLabel("Descartar si el título tiene alguna de estas");
  await include.fill("engineer, Developer,  ENGINEER ,\nfullstack");
  await exclude.fill("manager, intern");
  await page.getByLabel("Solo remotas").check();
  await page.getByRole("button", { name: "Guardar filtro" }).click();
  await expect(page.getByRole("status")).toHaveText("Guardado");
  await expect(include).toHaveValue("engineer, Developer, fullstack");

  await page.reload();
  await expect(include).toHaveValue("engineer, Developer, fullstack");
  await expect(exclude).toHaveValue("manager, intern");
  await expect(page.getByLabel("Solo remotas")).toBeChecked();
});

test("refuses more than 30 words before calling the API", async ({ page, api }) => {
  await api.setupAdmin();
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/radar");

  await page
    .getByLabel("El título debe tener alguna de estas palabras")
    .fill(Array.from({ length: 31 }, (_, index) => `word${index}`).join(", "));
  await expect(page.getByText("Hasta 30 palabras, de hasta 50 caracteres cada una.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar filtro" })).toBeDisabled();
});

test("keeps the Radar as the source when a job it found is edited", async ({ page, api }) => {
  await api.setupAdmin();
  boards.answer("lever", "globex", [
    { id: "a1", text: "Backend Engineer", hostedUrl: "https://jobs.lever.co/globex/a1" },
  ]);
  await api.addRadarSource("https://jobs.lever.co/globex");
  await api.checkRadar();
  const [posting] = await api.radarInbox();
  const job = await api.addRadarPosting(posting.id);
  await signIn(page, ADMIN.email, ADMIN.password);

  await page.goto(`/es/jobs/${job}/edit`);
  await expect(page.getByLabel("Dónde la encontraste", { exact: true })).toHaveText("Radar");
  await page.getByLabel("Puesto", { exact: true }).fill("Senior Backend Engineer");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page).toHaveURL(new RegExp(`/es/jobs/${job}$`));
  await expect(page.getByRole("main")).toContainText("Radar");

  // A job typed by hand is never offered the Radar.
  await page.goto("/es/jobs/new");
  await page.getByLabel("Dónde la encontraste", { exact: true }).click();
  await expect(page.getByRole("option", { name: "LinkedIn" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Radar" })).toHaveCount(0);
});

test("speaks English too", async ({ page, api }) => {
  await api.setupAdmin();
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/en/radar");

  await expect(page.getByRole("heading", { name: "Radar", level: 1 })).toBeVisible();
  await expect(page.getByText("You do not watch any company yet.")).toBeVisible();
  await expect(page.getByLabel("Careers page")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save filter" })).toBeVisible();
});

test("never shows another user's companies or filter", async ({ page, api }) => {
  await api.setupAdmin();
  boards.answer("lever", "globex", []);
  await api.addRadarSource("https://jobs.lever.co/globex");
  await api.saveRadarFilter({ includeKeywords: ["engineer"], remoteOnly: true });
  await api.choosePassword(GRACE.email, await api.createAccount(GRACE.name, GRACE.email), GRACE.password);

  await signIn(page, GRACE.email, GRACE.password);
  await expect(page.getByText(`Hola, ${GRACE.name}.`)).toBeVisible();
  await page.goto("/es/radar");
  await expect(page.getByText("Todavía no sigues ninguna empresa.")).toBeVisible();
  await expect(page.getByLabel("El título debe tener alguna de estas palabras")).toHaveValue("");
  await expect(page.getByLabel("Solo remotas")).not.toBeChecked();

  // And the admin still has theirs.
  await (await openAccountMenu(page)).getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/radar");
  await expect(page.getByRole("list", { name: "Empresas" })).toContainText("globex");
});

/** A Lever board answer with these postings: `[id, title, workplaceType]`, in Remote, LATAM. */
const lever = (...jobs: [string, string, string?][]) =>
  jobs.map(([id, text, workplaceType]) => ({
    id,
    text,
    hostedUrl: `https://jobs.lever.co/globex/${id}`,
    categories: { location: "Remote, LATAM", team: "Payments" },
    workplaceType: workplaceType ?? "unspecified",
  }));

test.describe("inbox", () => {
  test("checks now, and lists what the Radar found", async ({ page, api }) => {
    await api.setupAdmin();
    boards.answer("lever", "globex", []);
    await api.addRadarSource("https://jobs.lever.co/globex");
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/es/radar");
    await expect(page.getByText("No hay vacantes nuevas.")).toBeVisible();
    await expect(page.getByText("Todavía no revisa.")).toBeVisible();

    boards.answer("lever", "globex", lever(["a1", "Backend Engineer", "remote"], ["b2", "Data Engineer"]));
    await page.getByRole("button", { name: "Revisar ahora" }).click();
    await expect(page.getByRole("status")).toHaveText("Revisó 1 empresa: 2 vacantes nuevas.");
    await expect(page.getByText(/^Última revisión: .+/)).toBeVisible();

    const inbox = page.getByRole("list", { name: "Bandeja" });
    await expect(inbox.getByRole("listitem")).toHaveCount(2);
    const backend = inbox.getByRole("listitem").filter({ hasText: "Backend Engineer" });
    await expect(backend).toContainText("globex · Remote, LATAM · Payments");
    await expect(backend).toContainText("Remota");
    await expect(backend).toContainText(/Encontrada el .+/);
    await expect(backend.getByRole("link", { name: "Backend Engineer (abre la publicación)" })).toHaveAttribute(
      "href",
      "https://jobs.lever.co/globex/a1",
    );
    await expect(inbox.getByRole("listitem").filter({ hasText: "Data Engineer" })).not.toContainText("Remota");
  });

  test("adds a posting to the jobs, and dismisses another for good", async ({ page, api }) => {
    await api.setupAdmin();
    boards.answer("lever", "globex", lever(["a1", "Backend Engineer", "remote"], ["b2", "Data Engineer"]));
    await api.addRadarSource("https://jobs.lever.co/globex");
    await api.checkRadar();
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/es/radar");

    const inbox = page.getByRole("list", { name: "Bandeja" });
    const line = (title: string) => inbox.getByRole("listitem").filter({ hasText: title });
    await line("Data Engineer").getByRole("button", { name: "Descartar" }).click();
    await expect(line("Data Engineer")).toHaveCount(0);

    await line("Backend Engineer").getByRole("button", { name: "Agregar a vacantes" }).click();
    const notice = page.getByRole("status");
    await expect(notice).toContainText("Agregaste globex · Backend Engineer a tus vacantes.");
    await expect(page.getByText("No hay vacantes nuevas.")).toBeVisible();

    await notice.getByRole("link", { name: "Ver vacante" }).click();
    await expect(page.getByRole("heading", { name: "Backend Engineer" })).toBeVisible();
    await expect(page.getByRole("main")).toContainText("Radar");
    await expect(page.getByRole("main")).toContainText("Por revisar");

    // A dismissed posting never comes back, even when its board still lists it, and never became a job.
    await api.checkRadar();
    await page.goto("/es/radar");
    await expect(page.getByText("No hay vacantes nuevas.")).toBeVisible();
    await page.goto("/es/jobs");
    await expect(page.getByRole("main")).toContainText("Backend Engineer");
    await expect(page.getByRole("main")).not.toContainText("Data Engineer");
  });

  test("warns about a job that may be the same posting", async ({ page, api }) => {
    await api.setupAdmin();
    await api.createJob({ company: "Globex", title: "Backend Engineer", url: "https://globex.example/careers/1" });
    boards.answer("lever", "globex", lever(["a1", "Backend Engineer"]));
    await api.addRadarSource("https://jobs.lever.co/globex");
    await api.checkRadar();
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/es/radar");

    await page.getByRole("button", { name: "Agregar a vacantes" }).click();
    const notice = page.getByRole("status");
    await expect(notice).toContainText("Se parece a vacantes que ya tienes");
    await expect(notice.getByRole("link", { name: "Globex · Backend Engineer" })).toBeVisible();
  });

  test("says which postings are already among the jobs or no longer published", async ({ page, api }) => {
    await api.setupAdmin();
    boards.answer("lever", "globex", lever(["a1", "Backend Engineer"], ["b2", "Data Engineer"]));
    await api.addRadarSource("https://jobs.lever.co/globex");
    await api.checkRadar();
    await api.createJob({ company: "Globex", title: "Backend", url: "https://jobs.lever.co/globex/a1" });
    boards.answer("lever", "globex", lever(["a1", "Backend Engineer"]));
    await api.checkRadar();
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/es/radar");

    const inbox = page.getByRole("list", { name: "Bandeja" });
    await expect(inbox.getByRole("listitem").filter({ hasText: "Backend Engineer" })).toContainText(
      "Ya está en tus vacantes",
    );
    await expect(inbox.getByRole("listitem").filter({ hasText: "Data Engineer" })).toContainText(
      "Ya no está publicada",
    );
  });

  test("says when a company did not answer, or a check is already running", async ({ page, api }) => {
    await api.setupAdmin();
    boards.answer("lever", "globex", []);
    await api.addRadarSource("https://jobs.lever.co/globex");
    boards.answerRaw("lever", "globex", 503, "down");
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/es/radar");

    await page.getByRole("button", { name: "Revisar ahora" }).click();
    await expect(page.getByRole("status")).toHaveText(
      "Revisó 1 empresa: nada nuevo. 1 empresa no respondió; mira su error abajo.",
    );

    await page.route("**/api/radar/check", (route) =>
      route.fulfill({ status: 409, contentType: "application/json", body: '{"error":"radar_check_running"}' }),
    );
    await page.getByRole("button", { name: "Revisar ahora" }).click();
    await expect(page.getByText("Ya hay una revisión en curso. Espera a que termine.")).toBeVisible();
  });

  test("asks for a company first when there are none", async ({ page, api }) => {
    await api.setupAdmin();
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/es/radar");
    await expect(page.getByText("Agrega una empresa abajo para que el Radar empiece a revisar.")).toBeVisible();
  });

  test("tells Today how many new postings wait, and leads to the inbox", async ({ page, api }) => {
    await api.setupAdmin();
    await signIn(page, ADMIN.email, ADMIN.password);
    await expect(page.getByText(`Hola, ${ADMIN.name}.`)).toBeVisible();
    await expect(page.getByText(/El Radar encontró/)).toHaveCount(0);

    boards.answer("lever", "globex", lever(["a1", "Backend Engineer"], ["b2", "Data Engineer"]));
    await api.addRadarSource("https://jobs.lever.co/globex");
    await api.checkRadar();
    await page.reload();
    await expect(page.getByText("El Radar encontró 2 vacantes nuevas.")).toBeVisible();
    await page.getByRole("link", { name: "Ver bandeja" }).click();
    await expect(page).toHaveURL(/\/es\/radar$/);
    await expect(page.getByRole("list", { name: "Bandeja" }).getByRole("listitem")).toHaveCount(2);
  });

  test("speaks English too", async ({ page, api }) => {
    await api.setupAdmin();
    boards.answer("lever", "globex", lever(["a1", "Backend Engineer", "remote"]));
    await api.addRadarSource("https://jobs.lever.co/globex");
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/en/radar");

    await page.getByRole("button", { name: "Check now" }).click();
    await expect(page.getByRole("status")).toHaveText("Checked 1 company: 1 new posting.");
    await expect(page.getByRole("list", { name: "Inbox" })).toContainText("Remote");
    await page.getByRole("button", { name: "Add to jobs" }).click();
    // The summary of the check stays above the notice of the job just added.
    await expect(page.getByRole("status").filter({ hasText: "You added" })).toHaveText(
      /You added globex · Backend Engineer to your jobs\./,
    );
  });
});
