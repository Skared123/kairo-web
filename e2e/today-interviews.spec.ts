import { ADMIN, expect, signIn, test } from "./fixtures";

/**
 * The browser's clock is fixed at 10:00 UTC of the next day whose noon is still ahead, so an interview at noon is
 * later today and one at 08:00 is over, whatever the time of this run. The API's window (the last 24 hours and
 * after, API decision 079) keeps both, since that noon is less than 24 hours away.
 */
function nextNoon(): Date {
  const noon = new Date();
  noon.setUTCHours(12, 0, 0, 0);
  if (noon.getTime() <= Date.now()) {
    noon.setUTCDate(noon.getUTCDate() + 1);
  }
  return noon;
}

const NOON = nextNoon();
const at = (hours: number, days = 0) => new Date(NOON.getTime() + (days * 24 + hours - 12) * 3_600_000).toISOString();
const TODAY = NOON.toISOString().slice(0, 10);

test.use({ timezoneId: "UTC" });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(at(10));
});

test("puts today's interviews first, with their prep, and asks how a past one went", async ({ page, api }) => {
  await api.setupAdmin();
  const acme = await api.createJob({ company: "Acme Robotics", title: "Senior Fullstack Engineer", status: "applied" });
  const diego = await api.createContact({ name: "Diego Rivera" });
  await api.linkContact(diego, acme);
  await api.scheduleInterview(acme, {
    startsAt: at(12),
    durationMinutes: 60,
    kind: "technical",
    format: "video",
    location: "https://meet.example.com/acme",
    contactIds: [diego],
    moveToInterviewing: true,
  });
  await api.scheduleInterview(acme, { startsAt: at(8), durationMinutes: 30, kind: "screening", format: "phone" });
  await api.createTask({ title: "Repasar el diseño de sistemas", dueOn: TODAY, jobId: acme });
  await api.createTask({ title: "Leer sobre la empresa", jobId: acme });
  const done = await api.createTask({ title: "Mandar el portafolio", jobId: acme });
  await api.updateTask(done, { done: true });
  const globex = await api.createJob({ company: "Globex", title: "Backend Engineer" });
  await api.createTask({ title: "Preguntar por el salario", jobId: globex });
  await signIn(page, ADMIN.email, ADMIN.password);

  const today = page.getByRole("region", { name: /^Hoy · 3$/ });
  // The interviews first, by time, then the task due today.
  const lines = today.locator(":scope > ul > li");
  await expect(lines).toHaveCount(3);
  await expect(lines.nth(0)).toContainText("Entrevista · 08:00: Acme Robotics · Senior Fullstack Engineer");
  await expect(lines.nth(1)).toContainText("Entrevista · 12:00: Acme Robotics · Senior Fullstack Engineer");
  await expect(lines.nth(2)).toContainText("Repasar el diseño de sistemas");

  // The upcoming one: kind, format, duration, with whom, where, and its prep, the job's open tasks.
  const upcoming = lines.nth(1);
  await expect(upcoming).toContainText("Técnica");
  await expect(upcoming).toContainText("Videollamada");
  await expect(upcoming).toContainText("60 min");
  await expect(upcoming).toContainText("Con Diego Rivera");
  await expect(upcoming.getByRole("link", { name: "https://meet.example.com/acme" })).toHaveAttribute(
    "href",
    "https://meet.example.com/acme",
  );
  const prep = upcoming.getByRole("list", { name: "Preparación para Acme Robotics · Senior Fullstack Engineer" });
  await expect(prep.getByRole("listitem")).toHaveCount(2);
  await expect(prep).toContainText("Repasar el diseño de sistemas");
  await expect(prep).toContainText("Leer sobre la empresa");
  await expect(prep).not.toContainText("Mandar el portafolio");
  await expect(prep).not.toContainText("Preguntar por el salario");
  await expect(upcoming).not.toContainText("¿Cómo te fue?");

  // The one already over asks how it went, instead of its prep.
  const over = lines.nth(0);
  await expect(over).toContainText("Ya pasó.");
  await expect(over).not.toContainText("Preparación");
  await over.getByRole("link", { name: "¿Cómo te fue?" }).click();
  await expect(page).toHaveURL(new RegExp(`/jobs/${acme}#interviews-${acme}$`));

  await page.goBack();
  await page
    .getByRole("region", { name: /^Hoy · 3$/ })
    .getByRole("link", { name: "Ver el análisis de la vacante" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/jobs/${acme}#analysis-${acme}$`));
});

test("shows the coming ones with their day, and leaves out closed jobs and old interviews", async ({ page, api }) => {
  await api.setupAdmin();
  const acme = await api.createJob({
    company: "Acme Robotics",
    title: "Senior Fullstack Engineer",
    status: "interviewing",
  });
  await api.scheduleInterview(acme, {
    startsAt: at(16, 3),
    kind: "final",
    format: "in_person",
    location: "Av. Reforma 222",
  });
  // Yesterday's, still within the API's window, is not on Today.
  await api.scheduleInterview(acme, { startsAt: at(16, -1), kind: "screening", format: "phone" });
  const initech = await api.createJob({ company: "Initech", title: "Platform Engineer", status: "rejected" });
  await api.scheduleInterview(initech, { startsAt: at(12), kind: "technical", format: "video" });
  await signIn(page, ADMIN.email, ADMIN.password);

  const coming = page.getByRole("region", { name: /^Próximos 7 días · 1$/ });
  await expect(coming).toContainText(/Entrevista · .+, 16:00: Acme Robotics · Senior Fullstack Engineer/);
  await expect(coming).toContainText("Final");
  await expect(coming).toContainText("Presencial");
  // A place that is not a link stays text.
  await expect(coming.getByText("Av. Reforma 222")).toBeVisible();
  await expect(coming.getByRole("link", { name: "Av. Reforma 222" })).toHaveCount(0);
  await expect(coming).toContainText("No hay tareas abiertas para esta vacante.");

  // The only line on Today: neither the closed job's interview nor yesterday's. (Initech is still a job option of
  // the task form, so the check stays inside the sections.)
  await expect(page.getByRole("region").getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("region").getByText("Initech")).toHaveCount(0);
  await expect(page.getByRole("region", { name: /^Hoy/ })).toHaveCount(0);
});

test("shows an interview in English", async ({ page, api }) => {
  await api.setupAdmin();
  const acme = await api.createJob({
    company: "Acme Robotics",
    title: "Senior Fullstack Engineer",
    status: "interviewing",
  });
  await api.scheduleInterview(acme, { startsAt: at(12), durationMinutes: 45, kind: "behavioral", format: "video" });
  await signIn(page, ADMIN.email, ADMIN.password);
  await page.goto("/en");

  const today = page.getByRole("region", { name: "Today · 1" });
  await expect(today).toContainText("Interview · 12:00 PM: Acme Robotics · Senior Fullstack Engineer");
  await expect(today).toContainText("Behavioral");
  await expect(today).toContainText("45 min");
  await expect(today).toContainText("No open tasks for this job.");
  await expect(today.getByRole("link", { name: "See the job's analysis" })).toBeVisible();
});

test("never shows another user's interviews", async ({ page, api }) => {
  await api.setupAdmin();
  const acme = await api.createJob({
    company: "Acme Robotics",
    title: "Senior Fullstack Engineer",
    status: "interviewing",
  });
  await api.scheduleInterview(acme, { startsAt: at(12), kind: "technical", format: "video" });
  const temporary = await api.createAccount("Grace Hopper", "grace@example.com");
  await api.choosePassword("grace@example.com", temporary, "abc123");

  await signIn(page, "grace@example.com", "abc123");
  await expect(page.getByText("No tienes pendientes")).toBeVisible();
  await expect(page.getByText("Acme Robotics")).toHaveCount(0);
});
