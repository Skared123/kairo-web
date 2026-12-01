import { type Page } from "@playwright/test";
import { ADMIN, expect, openAccountMenu, signIn, test } from "./fixtures";

const GRACE = { name: "Grace Hopper", email: "grace@example.com", password: "a long passphrase" };

/** Signs in with a temporary password and changes it on the forced-change screen, landing on Today. */
async function signInAndChange(page: Page, temporary: string, newPassword: string): Promise<void> {
  await signIn(page, GRACE.email, temporary);
  await expect(page).toHaveURL(/\/es\/password$/);
  // A full load, as password.spec.ts does: reached through the redirect after sign-in, the forced change leaves the
  // browser on /password (a known bug, to fix on its own).
  await page.goto("/es/password");
  await page.getByLabel("Contraseña actual").fill(temporary);
  await page.getByLabel("Nueva contraseña", { exact: true }).fill(newPassword);
  await page.getByLabel("Confirma la nueva contraseña").fill(newPassword);
  await page.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(page.getByText(`Hola, ${GRACE.name}.`)).toBeVisible();
}

test("tells the user about a reset by the admin, until they dismiss it", async ({ page, api }) => {
  await api.setupAdmin();
  await api.choosePassword(GRACE.email, await api.createAccount(GRACE.name, GRACE.email), GRACE.password);
  const temporary = await api.resetPassword(GRACE.email);

  await signInAndChange(page, temporary, "another long passphrase");
  const notice = page.getByRole("note");
  await expect(notice).toContainText(/^El administrador restableció tu contraseña el .+\./);
  await expect(notice).toContainText("Si no lo pediste tú, habla con el administrador y cambia tu contraseña.");

  // The activity lists both changes and the reset between them, the reset still new.
  await notice.getByRole("link", { name: "Ver la actividad" }).click();
  await expect(page).toHaveURL(/\/es\/account\/activity$/);
  await expect(page.getByRole("heading", { name: "Actividad de la cuenta", level: 1 })).toBeVisible();
  const items = page.getByRole("main").getByRole("listitem");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText("Cambiaste tu contraseña");
  await expect(items.nth(1)).toContainText("El administrador restableció tu contraseña");
  await expect(items.nth(1)).toContainText("Nuevo");
  await expect(items.nth(2)).toContainText("Cambiaste tu contraseña");
  await expect(items.nth(2)).not.toContainText("Nuevo");

  // Got it hides the notice for good; the reset stays in the activity.
  await page.goto("/es");
  await page.getByRole("note").getByRole("button", { name: "Entendido" }).click();
  await expect(page.getByRole("note")).toBeHidden();
  await page.reload();
  await expect(page.getByText(`Hola, ${GRACE.name}.`)).toBeVisible();
  await expect(page.getByRole("note")).toBeHidden();

  await (await openAccountMenu(page)).getByRole("menuitem", { name: "Actividad de la cuenta" }).click();
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(3);
  await expect(page.getByText("Nuevo")).toBeHidden();
});

test("counts every reset not seen yet, in English too", async ({ page, api }) => {
  await api.setupAdmin();
  await api.createAccount(GRACE.name, GRACE.email);
  await api.resetPassword(GRACE.email);
  await signInAndChange(page, await api.resetPassword(GRACE.email), GRACE.password);

  await expect(page.getByRole("note")).toContainText(
    /^El administrador restableció tu contraseña 2 veces; la última, el .+\./,
  );
  await page.goto("/en");
  await expect(page.getByRole("note")).toContainText(/^The admin reset your password 2 times; the last time on .+\./);
  await expect(page.getByRole("note").getByRole("button", { name: "Got it" })).toBeVisible();
});

test("keeps the notice when dismissing it fails", async ({ page, api }) => {
  await api.setupAdmin();
  await api.createAccount(GRACE.name, GRACE.email);
  await signInAndChange(page, await api.resetPassword(GRACE.email), GRACE.password);

  await page.route("**/api/account/activity/seen", (route) => route.fulfill({ status: 500 }));
  await page.getByRole("note").getByRole("button", { name: "Entendido" }).click();
  await expect(page.getByRole("note")).toContainText("Algo salió mal. Intenta de nuevo.");
  await expect(page.getByRole("note")).toContainText("El administrador restableció tu contraseña");
});

test("shows nothing to the admin who reset someone else's password", async ({ page, api }) => {
  await api.setupAdmin();
  await api.createAccount(GRACE.name, GRACE.email);
  await api.resetPassword(GRACE.email);

  await signIn(page, ADMIN.email, ADMIN.password);
  await expect(page.getByText(`Hola, ${ADMIN.name}.`)).toBeVisible();
  await expect(page.getByRole("note")).toBeHidden();

  await (await openAccountMenu(page)).getByRole("menuitem", { name: "Actividad de la cuenta" }).click();
  await expect(page.getByText("Todavía no hay actividad.")).toBeVisible();
  await page.getByRole("link", { name: "cambia tu contraseña" }).click();
  await expect(page).toHaveURL(/\/es\/password$/);
});
