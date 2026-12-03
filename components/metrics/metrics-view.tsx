"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";
import type { Metrics } from "@/lib/api/types";
import { formatRate, type MetricsPeriod } from "@/lib/metrics";
import { ByContact, BySource } from "./outcome-tables";
import { WeeklyBars } from "./weekly-bars";

type State = { kind: "loading" } | { kind: "failed" } | { kind: "loaded"; metrics: Metrics };

/**
 * The metrics of a period, fetched by the browser with its own time zone (API decision 064): the figures, the
 * applications per week, and what came of them by source and with or without a contact.
 */
export function MetricsView({ weeks }: { weeks: MetricsPeriod }) {
  const t = useTranslations("Metrics");
  const validation = useTranslations("Validation");
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let current = true;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    browserApi
      .GET("/metrics", { params: { query: { weeks: String(weeks) as "4" | "12" | "26", timeZone } } })
      .then(({ data }) => current && setState(data ? { kind: "loaded", metrics: data } : { kind: "failed" }))
      .catch(() => current && setState({ kind: "failed" }));
    return () => {
      current = false;
    };
  }, [weeks]);

  if (state.kind === "loading") {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t("loading")}
      </p>
    );
  }
  if (state.kind === "failed") {
    return <p className="text-sm text-destructive">{validation("unexpected")}</p>;
  }

  const { metrics } = state;
  if (metrics.totals.applications === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-center">
        <p className="font-medium">{t("empty.title")}</p>
        <p className="max-w-prose text-sm text-muted-foreground">{t("empty.description")}</p>
        <Button asChild variant="outline" size="sm">
          <Link href="/jobs">{t("empty.jobs")}</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      <Totals totals={metrics.totals} />
      <WeeklyBars weekly={metrics.weekly} />
      <BySource bySource={metrics.bySource} />
      <ByContact byContact={metrics.byContact} />
    </div>
  );
}

function Totals({ totals }: { totals: Metrics["totals"] }) {
  const t = useTranslations("Metrics.totals");
  const locale = useLocale();
  const days = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      <Figure label={t("applications")}>{totals.applications}</Figure>
      <Figure label={t("responseRate")}>{formatRate(totals.responseRate, locale)}</Figure>
      <Figure label={t("interviews")}>{totals.interviews}</Figure>
      <Figure label={t("offers")}>{totals.offers}</Figure>
      <Figure label={t("daysToRespond")}>
        {totals.medianDaysToRespond === null ? "—" : days.format(totals.medianDaysToRespond)}
      </Figure>
    </dl>
  );
}

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{children}</dd>
    </div>
  );
}
