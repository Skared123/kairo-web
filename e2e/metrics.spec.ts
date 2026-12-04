import { ADMIN, datedHistory, expect, openAccountMenu, signIn, test, type Api } from "./fixtures";

const GRACE = { name: "Grace Hopper", email: "grace@example.com", password: "a long passphrase" };

/** A job with this history: `[stage, days ago]` steps. Fictional companies only. */
async function job(api: Api, steps: [string, number][], fields: Record<string, unknown> = {}): Promise<string> {
  const id = await api.createJob({
    company: "Globex",
    title: `Engineer ${crypto.randomUUID().slice(0, 8)}`,
    ...fields,
  });
  await datedHistory(id, steps);
  return id;
}

/** Each row of a table as its cells' text, the header row first; a percent's space is dropped. */
async function rowsOf(table: import("@playwright/test").Locator): Promise<string[][]> {
  const rows = await table.getByRole("row").all();
  return Promise.all(
    rows.map(async (row) => (await row.locator("th, td").allTextContents()).map((text) => text.replace(/\s+%/, "%"))),
  );
}

/** The figure under a label in the totals row. */
const figure = (page: import("@playwright/test").Page, label: string) =>
  page.getByRole("term").filter({ hasText: label }).locator("xpath=following-sibling::dd[1]");

test("explains what counts when there are no applications", async ({ page, api }) => {
  await api.setupAdmin();
  await job(api, [["to_review", 3]]);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/metrics");

  await expect(page.getByRole("heading", { name: "Métricas", level: 1 })).toBeVisible();
  await expect(page.getByText("No hay aplicaciones en este periodo")).toBeVisible();
  await expect(page.getByText(/cuando la mueves a Aplicada o más allá/)).toBeVisible();
  await page.getByRole("link", { name: "Ir a vacantes" }).click();
  await expect(page).toHaveURL(/\/es\/jobs$/);
});

test("shows the totals and the applications per week", async ({ page, api }) => {
  await api.setupAdmin();
  await job(api, [
    ["applied", 9],
    ["interviewing", 5],
  ]);
  await job(api, [
    ["applied", 7],
    ["rejected", 3],
  ]);
  await job(api, [
    ["applied", 6],
    ["discarded", 2],
  ]);
  await job(api, [
    ["to_review", 10],
    ["rejected", 9],
  ]);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/metrics");

  await expect(figure(page, "Aplicaciones")).toHaveText("3");
  await expect(figure(page, "Tasa de respuesta")).toHaveText(/^67\s?%$/);
  await expect(figure(page, "Entrevistas")).toHaveText("1");
  await expect(figure(page, "Ofertas")).toHaveText("0");
  await expect(figure(page, "Días para responder (mediana)")).toHaveText("4");

  // The bars' data, as a screen reader gets it: one row per week, 12 by default.
  const table = page.getByRole("table", { name: "Aplicaciones por semana" });
  await expect(table.getByRole("row")).toHaveCount(13);
  const counts = await table.getByRole("cell").allTextContents();
  expect(counts.map(Number).reduce((total, count) => total + count, 0)).toBe(3);
  await expect(table.getByRole("rowheader").first()).toHaveText(/^Semana del /);
});

test("shows what came of the applications by source and with or without a contact", async ({ page, api }) => {
  await api.setupAdmin();
  const referred = await job(
    api,
    [
      ["applied", 9],
      ["interviewing", 5],
    ],
    { source: "referral" },
  );
  await job(
    api,
    [
      ["applied", 8],
      ["rejected", 4],
    ],
    { source: "referral" },
  );
  await job(api, [["applied", 7]], { source: "linkedin" });
  await job(api, [
    ["applied", 6],
    ["offer", 2],
  ]);
  // Never applied to: neither its source nor its contact shows.
  const saved = await job(api, [["to_review", 3]], { source: "recruiter" });
  const contact = await api.createContact({ name: "Margaret Hamilton" });
  await api.linkContact(contact, referred);
  await api.linkContact(contact, saved);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/metrics");

  // Most applications first; a tie goes by name, and jobs without a source last.
  const bySource = page.getByRole("table", { name: "Por fuente" });
  await expect(bySource.getByRole("row")).toHaveCount(4);
  expect(await rowsOf(bySource)).toEqual([
    ["Fuente", "Aplicaciones", "Respuestas", "Tasa de respuesta", "Entrevistas", "Ofertas"],
    ["Referido", "2", "2", "100%", "1", "0"],
    ["LinkedIn", "1", "0", "0%", "0", "0"],
    ["Sin fuente", "1", "1", "100%", "1", "1"],
  ]);

  const byContact = page.getByRole("table", { name: "Con o sin contacto" });
  await expect(byContact.getByRole("row")).toHaveCount(3);
  expect(await rowsOf(byContact)).toEqual([
    ["Vacantes", "Aplicaciones", "Respuestas", "Tasa de respuesta"],
    ["Con contacto", "1", "1", "100%"],
    ["Sin contacto", "3", "2", "67%"],
  ]);
  await expect(page.getByText("Una vacante cuenta con contacto si hoy tiene al menos uno vinculado.")).toBeVisible();
});

test("is a section of the navigation", async ({ page, api }) => {
  await api.setupAdmin();
  await signIn(page, ADMIN.email, ADMIN.password);
  const nav = page.getByRole("banner").getByRole("navigation", { name: "Secciones" });
  await nav.getByRole("link", { name: "Métricas" }).click();
  await expect(page).toHaveURL(/\/es\/metrics$/);
  await expect(page.getByRole("heading", { name: "Métricas", level: 1 })).toBeVisible();
  await expect(nav.locator('[aria-current="page"]')).toHaveText("Métricas");

  // The period keeps the section marked.
  await page.getByRole("navigation", { name: "Periodo" }).getByRole("link", { name: "4 semanas" }).click();
  await expect(page).toHaveURL(/weeks=4$/);
  await expect(nav.locator('[aria-current="page"]')).toHaveText("Métricas");
});

test("changes the period with its tabs, kept in the URL", async ({ page, api }) => {
  await api.setupAdmin();
  await job(api, [["applied", 1]]);
  await job(api, [["applied", 35]]);
  await job(api, [["applied", 100]]);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/metrics");

  const tabs = page.getByRole("navigation", { name: "Periodo" });
  await expect(tabs.getByRole("link", { name: "12 semanas" })).toHaveAttribute("aria-current", "page");
  await expect(figure(page, "Aplicaciones")).toHaveText("2");

  await tabs.getByRole("link", { name: "4 semanas" }).click();
  await expect(page).toHaveURL(/\/es\/metrics\?weeks=4$/);
  await expect(tabs.getByRole("link", { name: "4 semanas" })).toHaveAttribute("aria-current", "page");
  await expect(tabs.getByRole("link", { name: "12 semanas" })).not.toHaveAttribute("aria-current");
  await expect(figure(page, "Aplicaciones")).toHaveText("1");
  await expect(page.getByRole("table", { name: "Aplicaciones por semana" }).getByRole("row")).toHaveCount(5);

  await tabs.getByRole("link", { name: "26 semanas" }).click();
  await expect(tabs.getByRole("link", { name: "26 semanas" })).toHaveAttribute("aria-current", "page");
  await expect(figure(page, "Aplicaciones")).toHaveText("3");
  await expect(page.getByRole("table", { name: "Aplicaciones por semana" }).getByRole("row")).toHaveCount(27);

  // Back to 4 weeks: the tab follows, not only the numbers.
  await tabs.getByRole("link", { name: "4 semanas" }).click();
  await expect(tabs.getByRole("link", { name: "4 semanas" })).toHaveAttribute("aria-current", "page");
  await expect(tabs.getByRole("link", { name: "26 semanas" })).not.toHaveAttribute("aria-current");
  await expect(figure(page, "Aplicaciones")).toHaveText("1");

  // Anything else in the URL is 12 weeks.
  await page.goto("/es/metrics?weeks=5");
  await expect(tabs.getByRole("link", { name: "12 semanas" })).toHaveAttribute("aria-current", "page");
});

test.describe("in another time zone", () => {
  test.use({ timezoneId: "Asia/Tokyo" });

  test("asks for the weeks in the browser's time zone", async ({ page, api }) => {
    await api.setupAdmin();
    await signIn(page, ADMIN.email, ADMIN.password);
    const request = page.waitForRequest((req) => req.url().includes("/api/metrics?"));
    await page.goto("/es/metrics?weeks=4");
    const url = new URL((await request).url());
    expect(url.searchParams.get("timeZone")).toBe("Asia/Tokyo");
    expect(url.searchParams.get("weeks")).toBe("4");
  });
});

test("says when the metrics cannot be loaded", async ({ page, api }) => {
  await api.setupAdmin();
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.route("**/api/metrics?*", (route) => route.fulfill({ status: 500, body: "" }));
  await page.goto("/es/metrics");
  await expect(page.getByText("Algo salió mal. Intenta de nuevo.")).toBeVisible();
});

test("speaks English too", async ({ page, api }) => {
  await api.setupAdmin();
  await job(
    api,
    [
      ["applied", 2],
      ["interviewing", 1],
    ],
    { source: "company_site" },
  );
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/en/metrics");

  await expect(page.getByRole("heading", { name: "Metrics", level: 1 })).toBeVisible();
  await expect(figure(page, "Response rate")).toHaveText("100%");
  await expect(page.getByRole("link", { name: "4 weeks" })).toBeVisible();
  await expect(page.getByRole("table", { name: "Applications per week" })).toBeAttached();
  await expect(page.getByRole("banner").getByRole("link", { name: "Metrics" })).toHaveAttribute("aria-current", "page");

  const bySource = page.getByRole("table", { name: "By source" });
  await expect(bySource.getByRole("row")).toHaveCount(2);
  expect((await rowsOf(bySource))[1]).toEqual(["Company site", "1", "1", "100%", "1", "0"]);
  // No application had a contact: nothing to divide by.
  const byContact = page.getByRole("table", { name: "With or without a contact" });
  await expect(byContact.getByRole("row")).toHaveCount(3);
  expect((await rowsOf(byContact)).slice(1)).toEqual([
    ["With a contact", "0", "0", "—"],
    ["Without a contact", "1", "1", "100%"],
  ]);
});

test("never counts another user's jobs", async ({ page, api }) => {
  await api.setupAdmin();
  await job(api, [["applied", 2]]);
  await api.choosePassword(GRACE.email, await api.createAccount(GRACE.name, GRACE.email), GRACE.password);

  await signIn(page, GRACE.email, GRACE.password);
  await expect(page.getByText(`Hola, ${GRACE.name}.`)).toBeVisible();
  await page.goto("/es/metrics");
  await expect(page.getByText("No hay aplicaciones en este periodo")).toBeVisible();

  await (await openAccountMenu(page)).getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/metrics");
  await expect(figure(page, "Aplicaciones")).toHaveText("1");
});
