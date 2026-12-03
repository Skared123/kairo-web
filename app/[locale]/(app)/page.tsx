import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ResetNotice } from "@/components/account-activity/reset-notice";
import { RadarLine } from "@/components/radar/radar-line";
import { toJobOptions } from "@/components/tasks/job-option";
import { unseenResets } from "@/lib/account-activity";
import { getAccountActivity } from "@/lib/api/account-activity";
import { listJobs } from "@/lib/api/jobs";
import { getToday } from "@/lib/api/today";
import { requireUser } from "@/lib/auth";
import { TodayView } from "./today-view";

/**
 * Today (API decision 034): the tasks and follow-ups to act on, in one screen, under a notice of any password reset
 * the user has not seen (API decision 055). It is the home page.
 */
export default function TodayPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6">
      {/* The session and the user's items: request-time data. */}
      <Suspense fallback={null}>
        <TodayContent />
      </Suspense>
    </main>
  );
}

async function TodayContent() {
  const t = await getTranslations("Today");
  const user = await requireUser();
  const [today, jobs, activity] = await Promise.all([getToday(), listJobs({}), getAccountActivity()]);
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("greeting", { name: user.name })}</p>
      </div>
      {/* Resets by the admin the user has not dismissed (API decision 055). */}
      <ResetNotice resets={unseenResets(activity)} />
      {/* New postings the Radar found (API decision 059). */}
      <RadarLine count={today.radarNew} />
      <TodayView data={today} jobs={toJobOptions(jobs)} />
    </>
  );
}
