import { ADMIN, expect, openAccountMenu, signIn, test } from "./fixtures";

// A fictional CV: real ones never go into the repository.
const CV = `Ada Lovelace
Fullstack Engineer

Experience
- Acme Robotics, 2022-2026: TypeScript, NestJS and React.
- Globex, 2019-2022: Node.js APIs and PostgreSQL.`;

test("saves the CV from the account menu, and says where it goes", async ({ page, api }) => {
  await api.setupAdmin();
  await signIn(page, ADMIN.email, ADMIN.password);
  await (await openAccountMenu(page)).getByRole("menuitem", { name: "Mi CV" }).click();

  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Mi CV", level: 1 })).toBeVisible();
  await expect(main).toContainText("Se manda a la API de Anthropic cada vez que analizas una vacante");
  await expect(main.getByText("Todavía no lo guardas.")).toBeVisible();

  const field = main.getByLabel("Tu CV", { exact: true });
  await expect(field).toHaveValue("");
  await field.fill(`\n${CV}\n`);
  await expect(main.getByText(`${CV.length} de 50.000 caracteres`)).toBeVisible();
  await main.getByRole("button", { name: "Guardar CV" }).click();

  await expect(main.getByRole("status")).toHaveText("Guardado");
  await expect(main.getByText(/^Guardado el /)).toBeVisible();
  expect(await api.getCv()).toMatchObject({ content: CV, updatedAt: expect.any(String) });

  // It is there after a reload; typing again takes the "saved" away.
  await page.reload();
  await expect(field).toHaveValue(CV);
  await field.fill(`${CV}\n- Side project: a CLI in Go.`);
  await expect(main.getByRole("status")).toHaveCount(0);
});

test("refuses a CV over the limit, and clears an empty one", async ({ page, api }) => {
  await api.setupAdmin();
  await api.saveCv(CV);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/cv");

  const main = page.getByRole("main");
  const field = main.getByLabel("Tu CV", { exact: true });
  await expect(field).toHaveValue(CV);
  await field.fill("x".repeat(50_001));
  await main.getByRole("button", { name: "Guardar CV" }).click();
  await expect(main.getByText(/^Máximo 50[.,]?000 caracteres\.$/)).toBeVisible();
  expect((await api.getCv()).content).toBe(CV);

  await field.fill("");
  await main.getByRole("button", { name: "Guardar CV" }).click();
  await expect(main.getByRole("status")).toHaveText("Guardado");
  expect((await api.getCv()).content).toBe("");
});

test("says so when saving fails, and keeps what was typed", async ({ page, api }) => {
  await api.setupAdmin();
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/es/cv");

  // The API is down for this request only.
  await page.route("**/api/cv", (route) =>
    route.request().method() === "PUT" ? route.fulfill({ status: 500 }) : route.fallback(),
  );
  const main = page.getByRole("main");
  await main.getByLabel("Tu CV", { exact: true }).fill(CV);
  await main.getByRole("button", { name: "Guardar CV" }).click();

  await expect(main.getByText("Algo salió mal. Intenta de nuevo.")).toBeVisible();
  await expect(main.getByLabel("Tu CV", { exact: true })).toHaveValue(CV);
  expect((await api.getCv()).content).toBe("");
});

test("shows the CV screen in English", async ({ page, api }) => {
  await api.setupAdmin();
  await api.saveCv(CV);
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/en/cv");

  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "My CV", level: 1 })).toBeVisible();
  await expect(main).toContainText("It is sent to the Anthropic API each time you analyze a job");
  await expect(main.getByText(/^Saved on /)).toBeVisible();
  await expect(main.getByLabel("Your CV", { exact: true })).toHaveValue(CV);
});

test("never shows another user's CV", async ({ page, api }) => {
  await api.setupAdmin();
  await api.saveCv(CV);
  const temporary = await api.createAccount("Grace Hopper", "grace@example.com");
  await api.choosePassword("grace@example.com", temporary, "abc123");

  await signIn(page, "grace@example.com", "abc123");
  await page.goto("/es/cv");
  const main = page.getByRole("main");
  await expect(main.getByText("Todavía no lo guardas.")).toBeVisible();
  await expect(main.getByLabel("Tu CV", { exact: true })).toHaveValue("");
  await expect(page.getByText("Acme Robotics")).toHaveCount(0);
});
