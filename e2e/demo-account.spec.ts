import { ADMIN, expect, openAccountMenu, seedDemo, signIn, test } from "./fixtures";

test("marks the demo account on every page, and no other account", async ({ page, api }) => {
  await api.setupAdmin();
  const demo = seedDemo();

  // Even on the forced password change, the header says it is the demo.
  await signIn(page, demo.email, demo.password);
  await expect(page).toHaveURL(/\/es\/password$/);
  // By its hint: the account is also called Demo, and its name is in the header too.
  const badge = page.getByRole("banner").getByTitle("Cuenta de demostración: todos sus datos son ficticios.");
  await expect(badge).toHaveText("Demo");

  await page.getByLabel("Contraseña actual").fill(demo.password);
  await page.getByLabel("Nueva contraseña", { exact: true }).fill("a demo passphrase");
  await page.getByLabel("Confirma la nueva contraseña").fill("a demo passphrase");
  await page.getByRole("button", { name: "Cambiar contraseña" }).click();

  // Today comes filled with the seed's fictional data, dated from today.
  await expect(page.getByText("Hola, Demo.")).toBeVisible();
  await expect(badge).toBeVisible();
  await expect(page.getByText("Designing Data-Intensive Applications")).toBeVisible();
  await expect(page.getByRole("region", { name: /^Atrasado · \d+$/ })).toContainText("Globex");

  await page.getByRole("banner").getByRole("link", { name: "Vacantes" }).click();
  await expect(page.getByRole("main").getByText("Acme Robotics").first()).toBeVisible();
  await expect(badge).toBeVisible();

  // Metrics has the seed's history spread over past weeks.
  await page.getByRole("banner").getByRole("link", { name: "Métricas" }).click();
  await expect(page.getByRole("table", { name: "Por fuente" })).toBeVisible();
  const weeks = await page.getByRole("table", { name: "Aplicaciones por semana" }).getByRole("cell").allTextContents();
  expect(weeks.filter((count) => count !== "0").length).toBeGreaterThanOrEqual(6);

  // The admin's own account has no badge.
  await (await openAccountMenu(page)).getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await signIn(page, ADMIN.email, ADMIN.password);
  await expect(page.getByText(`Hola, ${ADMIN.name}.`)).toBeVisible();
  await expect(badge).toBeHidden();
});
