import type { Page } from "@playwright/test";
import { ADMIN, expect, openAccountMenu, signIn, test, type Api } from "./fixtures";

const GRACE = { name: "Grace Hopper", email: "grace@example.com", password: "a long passphrase" };

/** Fictional jobs in five stages, created in this order: the board lists the most recent first, like the table. */
async function someJobs(api: Api) {
  await api.createJob({ company: "Acme Robotics", title: "Backend Engineer", nextFollowUpOn: "2026-12-20" });
  await api.createJob({ company: "Globex", title: "Fullstack Developer", status: "applied" });
  await api.createJob({ company: "Initech", title: "Platform Engineer", status: "applied" });
  await api.createJob({ company: "Umbrella Labs", title: "Frontend Engineer", status: "rejected" });
  await api.createJob({ company: "Contoso", title: "Staff Engineer", status: "offer" });
}

const board = (page: Page) => page.getByRole("main");
/** An open column, by its stage: its heading reads the stage and its count. */
const column = (page: Page, stage: string) => board(page).getByRole("region", { name: new RegExp(`^${stage}`) });
const companies = (page: Page, stage: string) => column(page, stage).getByRole("article").locator("p").first();

test("shows the jobs as a board, a column per open stage, keeping the search", async ({ page, api }) => {
  await api.setupAdmin();
  await someJobs(api);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/jobs");

  const views = page.getByRole("navigation", { name: "Vista" });
  await expect(views.getByRole("link", { name: "Tabla" })).toHaveAttribute("aria-current", "page");
  await views.getByRole("link", { name: "Tablero" }).click();
  await expect(page).toHaveURL(/\/es\/jobs\?view=board$/);
  await expect(views.getByRole("link", { name: "Tablero" })).toHaveAttribute("aria-current", "page");

  // The open stages, in order, each with its count; the stage tabs belong to the table.
  const headings = board(page).getByRole("region").getByRole("heading", { level: 2 });
  await expect(headings).toHaveText(["Por revisar1", "Por aplicar0", "Aplicada2", "Entrevistas0", "Oferta1"]);
  await expect(page.getByRole("navigation", { name: "Etapa" })).toHaveCount(0);

  // Most recent first, as in the table.
  await expect(column(page, "Aplicada").getByRole("article")).toHaveCount(2);
  await expect(companies(page, "Aplicada")).toHaveText("Initech");
  await expect(column(page, "Por revisar").getByRole("article")).toContainText("Seguimiento: 20 dic 2026");
  await expect(column(page, "Por aplicar")).toContainText("Sin vacantes");

  // The search keeps the board, and the board's link back keeps the search.
  await page.getByRole("searchbox").fill("engineer");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL(/view=board/);
  await expect(page).toHaveURL(/q=engineer/);
  await expect(column(page, "Aplicada").getByRole("article")).toHaveCount(1);
  await views.getByRole("link", { name: "Tabla" }).click();
  await expect(page).toHaveURL(/\/es\/jobs\?q=engineer$/);
  await expect(page.getByRole("row").filter({ hasNot: page.getByRole("columnheader") })).toHaveCount(4);
});

test("folds the closed stages, and opens one with a click", async ({ page, api }) => {
  await api.setupAdmin();
  await someJobs(api);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/jobs?view=board");

  for (const name of [
    "Mostrar Aceptada, 0 vacantes",
    "Mostrar Rechazada, 1 vacante",
    "Mostrar Descartada, 0 vacantes",
  ]) {
    await expect(board(page).getByRole("button", { name })).toHaveAttribute("aria-expanded", "false");
  }
  await expect(board(page).getByText("Umbrella Labs")).toBeHidden();

  await board(page).getByRole("button", { name: "Mostrar Rechazada, 1 vacante" }).click();
  await expect(column(page, "Rechazada")).toContainText("Umbrella Labs");
  await board(page).getByRole("button", { name: "Plegar Rechazada" }).click();
  await expect(board(page).getByText("Umbrella Labs")).toBeHidden();
  await expect(board(page).getByRole("button", { name: "Mostrar Rechazada, 1 vacante" })).toBeVisible();
});

test.describe("moving with the menu", () => {
  /** Opens a card's Move to menu and picks a stage. */
  async function moveWithMenu(page: Page, card: string, stage: string) {
    await board(page)
      .getByRole("button", { name: `Mover ${card}` })
      .click();
    await page.getByRole("menuitem", { name: stage, exact: true }).click();
  }

  test("moves a card at once, saves it, and says where it went", async ({ page, api }) => {
    await api.setupAdmin();
    await someJobs(api);
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/es/jobs?view=board");
    // A slow API: the card moves before it answers.
    let release = () => {};
    const answered = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/jobs/*/status", async (route) => {
      await answered;
      await route.continue();
    });

    // The menu offers every stage but the card's own.
    await board(page).getByRole("button", { name: "Mover Initech · Platform Engineer" }).click();
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem")).toHaveCount(7);
    await expect(menu.getByRole("menuitem", { name: "Aplicada", exact: true })).toHaveCount(0);
    await menu.getByRole("menuitem", { name: "Entrevistas", exact: true }).click();

    await expect(column(page, "Entrevistas")).toContainText("Initech");
    await expect(column(page, "Aplicada").getByRole("article")).toHaveCount(1);
    release();
    await expect(page.getByRole("status").filter({ hasText: "movida" })).toHaveText(
      "Initech · Platform Engineer, movida a Entrevistas.",
    );
    // Once the API answers, the card stays where it went: the board refreshed from the API.
    await expect(column(page, "Entrevistas")).toContainText("Initech");
    await expect(column(page, "Aplicada").getByRole("article")).toHaveCount(1);

    // Saved, and recorded in the job's history like any move.
    await page.reload();
    await expect(column(page, "Entrevistas")).toContainText("Initech");
    const jobs = (await api.listJobs()).filter((job) => job.company === "Initech");
    expect(jobs.map((job) => job.status)).toEqual(["interviewing"]);
  });

  test("moves a card into a folded closed stage", async ({ page, api }) => {
    await api.setupAdmin();
    await someJobs(api);
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/es/jobs?view=board");

    await moveWithMenu(page, "Globex · Fullstack Developer", "Rechazada");
    await expect(board(page).getByRole("button", { name: "Mostrar Rechazada, 2 vacantes" })).toBeVisible();
    await expect(column(page, "Aplicada").getByRole("article")).toHaveCount(1);
  });

  test("puts a card back when the API refuses the move, and says so", async ({ page, api }) => {
    await api.setupAdmin();
    await someJobs(api);
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/es/jobs?view=board");
    await page.route("**/api/jobs/*/status", (route) => route.fulfill({ status: 500, body: "" }));

    await moveWithMenu(page, "Contoso · Staff Engineer", "Aceptada");
    // On screen, not only in the announcement for screen readers.
    await expect(board(page).getByRole("alert")).toHaveText(
      "No se pudo mover Contoso · Staff Engineer. Intenta de nuevo.",
    );
    await expect(column(page, "Oferta")).toContainText("Contoso");
    await expect(board(page).getByRole("button", { name: "Mostrar Aceptada, 0 vacantes" })).toBeVisible();
  });
});

test("leads from a card to its job", async ({ page, api }) => {
  await api.setupAdmin();
  await someJobs(api);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/jobs?view=board");

  await column(page, "Oferta").getByRole("link", { name: "Staff Engineer" }).click();
  await expect(page.getByRole("main").getByRole("heading", { name: "Staff Engineer", level: 1 })).toBeVisible();
});

test("says when there are no jobs, as the table does", async ({ page, api }) => {
  await api.setupAdmin();
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/jobs?view=board");
  await expect(board(page)).toContainText("Aún no tienes vacantes.");
  await expect(board(page).getByRole("region")).toHaveCount(0);
});

test("speaks English too", async ({ page, api }) => {
  await api.setupAdmin();
  await someJobs(api);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/en/jobs?view=board");

  await expect(page.getByRole("navigation", { name: "View" }).getByRole("link", { name: "Board" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(column(page, "Applied").getByRole("article")).toHaveCount(2);
  await expect(board(page).getByRole("button", { name: "Show Rejected, 1 job" })).toBeVisible();
  await board(page).getByRole("button", { name: "Move Globex · Fullstack Developer" }).click();
  await expect(page.getByRole("menu")).toContainText("Move to");
  await page.getByRole("menuitem", { name: "Offer", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "moved" })).toHaveText(
    "Globex · Fullstack Developer, moved to Offer.",
  );
  await expect(column(page, "To review")).toContainText("Follow-up: Dec 20, 2026");
});

test.describe("on a wide screen", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("fits the whole board, closed stages included, without scrolling", async ({ page, api }) => {
    await api.setupAdmin();
    await someJobs(api);
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/es/jobs?view=board");

    for (const stage of ["Por revisar", "Por aplicar", "Aplicada", "Entrevistas", "Oferta"]) {
      await expect(column(page, stage)).toBeInViewport({ ratio: 1 });
    }
    await expect(board(page).getByRole("button", { name: /^Mostrar Descartada/ })).toBeInViewport({ ratio: 1 });
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("scrolls the columns sideways inside the board, never the page", async ({ page, api }) => {
    await api.setupAdmin();
    await someJobs(api);
    await signIn(page, ADMIN.email, ADMIN.password);
    await page.goto("/es/jobs?view=board");
    await expect(column(page, "Por revisar")).toBeVisible();

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    // About one column a screen.
    expect((await column(page, "Por revisar").boundingBox())!.width).toBeGreaterThan(220);
    await column(page, "Oferta").scrollIntoViewIfNeeded();
    await expect(column(page, "Oferta")).toBeInViewport();
  });
});

test("never shows another user's jobs", async ({ page, api }) => {
  await api.setupAdmin();
  await someJobs(api);
  await api.choosePassword(GRACE.email, await api.createAccount(GRACE.name, GRACE.email), GRACE.password);

  await signIn(page, GRACE.email, GRACE.password);
  await expect(page.getByText(`Hola, ${GRACE.name}.`)).toBeVisible();
  await page.goto("/es/jobs?view=board");
  await expect(board(page)).toContainText("Aún no tienes vacantes.");

  await (await openAccountMenu(page)).getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/jobs?view=board");
  await expect(column(page, "Aplicada").getByRole("article")).toHaveCount(2);
});
