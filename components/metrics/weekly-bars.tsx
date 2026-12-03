import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import type { Metrics } from "@/lib/api/types";
import { barHeight, showsWeekLabel } from "@/lib/metrics";
import { cn } from "@/lib/utils";

/**
 * Applications per week as bars drawn with HTML (API decision 066), each with its number. Screen readers get the same
 * data as a table; the bars are hidden from them.
 */
export function WeeklyBars({ weekly }: { weekly: Metrics["weekly"] }) {
  const t = useTranslations("Metrics.weekly");
  const locale = useLocale();
  const id = useId();
  // The week's Monday is a calendar day: read in UTC, it never shifts with the time zone.
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const label = (weekStart: string) => day.format(new Date(`${weekStart}T00:00:00Z`));
  const max = Math.max(0, ...weekly.map((week) => week.applications));

  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-lg font-semibold tracking-tight">
        {t("title")}
      </h2>
      <div aria-hidden className="flex h-48 items-end gap-1 border-b pb-0">
        {weekly.map((week) => (
          <div key={week.weekStart} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xs tabular-nums text-muted-foreground">{week.applications || ""}</span>
            <div
              data-week={week.weekStart}
              className="w-full max-w-10 rounded-t bg-primary/80"
              style={{ height: `${barHeight(week.applications, max) * 100}%` }}
              title={t("bar", { week: label(week.weekStart), count: week.applications })}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className="flex gap-1">
        {weekly.map((week, index) => (
          // A label may be wider than its bar: it overflows onto its unlabeled neighbors, centered under its own. A
          // phone shows fewer of them.
          <span key={week.weekStart} className="flex min-w-0 flex-1 justify-center overflow-visible">
            {showsWeekLabel(index, weekly.length) && (
              <span
                className={cn(
                  "whitespace-nowrap text-[10px] text-muted-foreground",
                  !showsWeekLabel(index, weekly.length, true) && "max-sm:invisible",
                )}
              >
                {label(week.weekStart)}
              </span>
            )}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{t("title")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("week")}</th>
            <th scope="col">{t("applications")}</th>
          </tr>
        </thead>
        <tbody>
          {weekly.map((week) => (
            <tr key={week.weekStart}>
              <th scope="row">{t("weekOf", { week: label(week.weekStart) })}</th>
              <td>{week.applications}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
