/** The periods Metrics offers, in weeks (API decision 065). */
export const METRICS_PERIODS = [4, 12, 26] as const;
export type MetricsPeriod = (typeof METRICS_PERIODS)[number];

/** The period in the URL's `weeks`, or 12 when it is missing or not one of the three. */
export function periodFrom(value: string | null): MetricsPeriod {
  const weeks = Number(value);
  return METRICS_PERIODS.find((period) => period === weeks) ?? 12;
}

/**
 * Whether a week's label is shown under its bar. Labels go every few weeks, counted back from the current one so it
 * always has its label, and spaced so no two touch: on a wide screen every week up to 12, else every fourth; on a
 * narrow one every week up to 4, every second up to 12, else every fourth.
 */
export function showsWeekLabel(index: number, weeks: number, narrow = false): boolean {
  const every = weeks <= 4 || (!narrow && weeks <= 12) ? 1 : weeks <= 12 ? 2 : 4;
  return (weeks - 1 - index) % every === 0;
}

/** A bar's height, as a share of the tallest week; an empty period has no tall week. */
export function barHeight(applications: number, max: number): number {
  return max === 0 ? 0 : applications / max;
}

/** A response rate as a whole percent in the locale, or "—" when there is nothing to divide by. */
export function formatRate(rate: number | null, locale: string): string {
  return rate === null
    ? "—"
    : new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(rate);
}
