import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { MetricsView } from "@/components/metrics/metrics-view";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth";
import { METRICS_PERIODS, periodFrom, type MetricsPeriod } from "@/lib/metrics";
import { cn } from "@/lib/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The user's metrics (docs/design/v0.9-metrics.md): applications per week, the response rate, and what is working. The
 * period comes from the URL; the numbers are fetched by the browser, the only one that knows its time zone (API
 * decision 064).
 */
export default async function MetricsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("Metrics");
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
      {/* The period comes from the URL and the user from the session: request-time data. */}
      <Suspense fallback={null}>
        <LoadedMetrics searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoadedMetrics({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  const weeks = await searchParams.then(({ weeks }) => periodFrom(Array.isArray(weeks) ? weeks[0] : (weeks ?? null)));
  return (
    <div className="flex flex-col gap-6">
      <PeriodTabs current={weeks} />
      {/* A new period starts a new view, so the previous numbers never show under the new tab. */}
      <MetricsView key={weeks} weeks={weeks} />
    </div>
  );
}

async function PeriodTabs({ current }: { current: MetricsPeriod }) {
  const t = await getTranslations("Metrics.period");
  return (
    <nav aria-label={t("label")} className="flex flex-wrap gap-1 border-b pb-2">
      {METRICS_PERIODS.map((weeks) => (
        <Link
          key={weeks}
          href={{ pathname: "/metrics", query: weeks === 12 ? {} : { weeks } }}
          aria-current={weeks === current ? "page" : undefined}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm transition-colors",
            weeks === current
              ? "bg-secondary font-medium text-secondary-foreground"
              : "text-muted-foreground hover:bg-muted",
          )}
        >
          {t("weeks", { weeks })}
        </Link>
      ))}
    </nav>
  );
}
