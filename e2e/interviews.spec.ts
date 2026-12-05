import type { Page } from "@playwright/test";
import { ADMIN, day, expect, signIn, test } from "./fixtures";

const interviewsOf = (page: Page) => page.getByRole("main").getByRole("region", { name: "Entrevistas" });

/** A moment `days` from now at `hour`:00 in this machine's time zone (the browser's), as the API takes it. */
function at(days: number, hour: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

/** What the page shows for that moment, as the section formats it. */
function shown(startsAt: string, locale = "es"): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(startsAt));
}

async function pick(page: Page, label: string, option: string) {
  await page.getByRole("dialog").getByLabel(label, { exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test("schedules an interview with its contact and moves the job to Interviewing (decision 080)", async ({
  page,
  api,
}) => {
  await api.setupAdmin();
  const job = await api.createJob({ company: "Acme Robotics", title: "Senior Fullstack Engineer", status: "applied" });
  await api.createContact({ name: "Mei Lin", jobIds: [job] });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);

  const section = interviewsOf(page);
  await expect(section).toContainText("Todavía no hay entrevistas para esta vacante.");
  await section.getByRole("button", { name: "Agendar entrevista" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Día", { exact: true }).fill(day(1));
  await dialog.getByLabel("Hora", { exact: true }).fill("16:30");
  await pick(page, "Duración", "45 min");
  await pick(page, "Tipo", "Técnica");
  await dialog.getByLabel("Enlace o lugar", { exact: true }).fill("https://meet.example/acme");
  await dialog.getByLabel("Mei Lin").check();
  await dialog.getByLabel("Notas", { exact: true }).fill("Diseño de sistemas: el mapa de la flota.");
  await expect(dialog.getByLabel("Mover la vacante a Entrevistas")).toBeChecked();
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog).toBeHidden();

  const upcoming = section.getByRole("list", { name: "Próximas entrevistas" });
  const item = upcoming.getByRole("listitem");
  await expect(item).toContainText(shown(new Date(`${day(1)}T16:30`).toISOString()));
  await expect(item).toContainText("45 min");
  await expect(item).toContainText("Técnica · Videollamada");
  await expect(item.getByRole("link", { name: "https://meet.example/acme" })).toHaveAttribute(
    "href",
    "https://meet.example/acme",
  );
  await expect(item.getByRole("link", { name: "Mei Lin" })).toBeVisible();
  await expect(item).toContainText("Diseño de sistemas: el mapa de la flota.");
  // A future interview asks nothing yet.
  await expect(item.getByRole("button", { name: "¿Cómo te fue?" })).toHaveCount(0);

  // The move is recorded like any other (decision 028): the history shows it.
  const move = page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ hasText: "Aplicada" })
    .filter({ hasText: "Entrevistas" });
  await expect(move).toHaveCount(1);
  expect((await api.getJob(job)).status).toBe("interviewing");
  const [saved] = await api.listInterviews(job);
  expect(saved).toMatchObject({ durationMinutes: 45, kind: "technical", format: "video" });
  expect(new Date(saved.startsAt as string).getTime()).toBe(new Date(`${day(1)}T16:30`).getTime());
});

test("leaves the stage when the box is unchecked, and offers no move past Applied", async ({ page, api }) => {
  await api.setupAdmin();
  const applied = await api.createJob({ company: "Acme Robotics", title: "Engineer", status: "applied" });
  const offer = await api.createJob({ company: "Globex", title: "Engineer", status: "offer" });
  await signIn(page, ADMIN.email, ADMIN.password);

  await page.goto(`/es/jobs/${applied}`);
  await interviewsOf(page).getByRole("button", { name: "Agendar entrevista" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Día", { exact: true }).fill(day(2));
  await dialog.getByLabel("Hora", { exact: true }).fill("10:00");
  await expect(dialog).toContainText("Esta vacante no tiene contactos.");
  await dialog.getByLabel("Mover la vacante a Entrevistas").uncheck();
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(interviewsOf(page).getByRole("listitem")).toHaveCount(1);
  expect((await api.getJob(applied)).status).toBe("applied");

  await page.goto(`/es/jobs/${offer}`);
  await interviewsOf(page).getByRole("button", { name: "Agendar entrevista" }).click();
  await expect(page.getByRole("dialog").getByLabel("Día", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog").getByLabel("Mover la vacante a Entrevistas")).toHaveCount(0);
});

test("asks how a past interview went, and keeps the answer", async ({ page, api }) => {
  await api.setupAdmin();
  const job = await api.createJob({ company: "Acme Robotics", title: "Engineer", status: "interviewing" });
  await api.scheduleInterview(job, { startsAt: at(-3, 11), kind: "screening", format: "phone" });
  await api.scheduleInterview(job, { startsAt: at(-10, 9), kind: "other", format: "phone", debrief: "Breve." });
  await api.scheduleInterview(job, { startsAt: at(4, 12), kind: "final", format: "video" });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);

  const section = interviewsOf(page);
  await expect(section.getByRole("list", { name: "Próximas entrevistas" }).getByRole("listitem")).toContainText(
    "Final",
  );
  // The past ones, the latest first.
  const past = section.getByRole("list", { name: "Pasadas" }).getByRole("listitem");
  await expect(past).toHaveCount(2);
  await expect(past.first()).toContainText("Filtro · Teléfono");
  await expect(past.last()).toContainText("Breve.");
  await expect(past.last().getByRole("button", { name: "¿Cómo te fue?" })).toHaveCount(0);

  await past.first().getByRole("button", { name: "¿Cómo te fue?" }).click();
  const debrief = page.getByRole("dialog").getByLabel("Cómo te fue", { exact: true });
  await expect(debrief).toBeFocused();
  await debrief.fill("Preguntaron por el rango de salario. Bien.");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar" }).click();

  await expect(past.first()).toContainText("Preguntaron por el rango de salario. Bien.");
  await expect(past.first().getByRole("button", { name: "¿Cómo te fue?" })).toHaveCount(0);
});

test("edits an interview, shows an address as text, and deletes it", async ({ page, api }) => {
  await api.setupAdmin();
  const job = await api.createJob({ company: "Acme Robotics", title: "Engineer", status: "interviewing" });
  const startsAt = at(2, 10);
  await api.scheduleInterview(job, { startsAt, kind: "technical", format: "video", notes: "Llevar preguntas" });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/es/jobs/${job}`);

  const item = interviewsOf(page).getByRole("listitem");
  await item.getByRole("button", { name: `Editar la entrevista del ${shown(startsAt)}` }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Hora", { exact: true })).toHaveValue("10:00");
  // Upcoming: nothing to tell yet.
  await expect(dialog.getByLabel("Cómo te fue", { exact: true })).toHaveCount(0);
  await dialog.getByLabel("Hora", { exact: true }).fill("11:15");
  await pick(page, "Formato", "Presencial");
  await dialog.getByLabel("Enlace o lugar", { exact: true }).fill("Av. Reforma 222, CDMX");
  await dialog.getByLabel("Notas", { exact: true }).fill("");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog).toBeHidden();

  await expect(item).toContainText("11:15");
  await expect(item).toContainText("Técnica · Presencial");
  await expect(item).toContainText("Av. Reforma 222, CDMX");
  await expect(item.getByRole("link", { name: "Av. Reforma 222, CDMX" })).toHaveCount(0);
  await expect(item).not.toContainText("Llevar preguntas");

  const moved = (await api.listInterviews(job))[0].startsAt as string;
  await item.getByRole("button", { name: `Borrar la entrevista del ${shown(moved)}` }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("Se borrará con sus notas.");
  await confirm.getByRole("button", { name: "Borrar", exact: true }).click();
  await expect(interviewsOf(page)).toContainText("Todavía no hay entrevistas para esta vacante.");
  expect(await api.listInterviews(job)).toEqual([]);
});

test("speaks English", async ({ page, api }) => {
  await api.setupAdmin();
  const job = await api.createJob({ company: "Acme Robotics", title: "Engineer", status: "interviewing" });
  const startsAt = at(1, 9);
  await api.scheduleInterview(job, { startsAt, durationMinutes: 30, kind: "behavioral", format: "in_person" });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/en/jobs/${job}`);

  const section = page.getByRole("main").getByRole("region", { name: "Interviews" });
  await expect(section.getByRole("button", { name: "Schedule interview" })).toBeVisible();
  const item = section.getByRole("list", { name: "Upcoming interviews" }).getByRole("listitem");
  await expect(item).toContainText(shown(startsAt, "en"));
  await expect(item).toContainText("30 min");
  await expect(item).toContainText("Behavioral · In person");
});

test("never shows another user's interviews", async ({ page, api }) => {
  await api.setupAdmin();
  const job = await api.createJob({ company: "Acme Robotics", title: "Engineer", status: "interviewing" });
  await api.scheduleInterview(job, { startsAt: at(1, 9), kind: "final", format: "video", notes: "Secreto" });
  const temporary = await api.createAccount("Grace Hopper", "grace@example.com");
  await api.choosePassword("grace@example.com", temporary, "abc123");

  await signIn(page, "grace@example.com", "abc123");
  await page.goto(`/es/jobs/${job}`);
  await expect(page.getByText("404")).toBeVisible();
  await expect(page.getByText("Secreto")).toHaveCount(0);
});
