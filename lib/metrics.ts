/** The periods Metrics offers, in weeks (API decision 065). */
export const METRICS_PERIODS = [4, 12, 26] as const;
export type MetricsPeriod = (typeof METRICS_PERIODS)[number];

/** The period in the URL's `weeks`, or 12 when it is missing or not one of the three. */
export function periodFrom(value: string | null): MetricsPeriod {
  const weeks = Number(value);
  return METRICS_PERIODS.find((period) => period === weeks) ?? 12;
}

/**
 * Whether a week's label is shown under its bar: every week up to 12; beyond, every fourth counted back from the
 * current week, so the current one always has its label and no two labels touch.
 */
export function showsWeekLabel(index: number, weeks: number): boolean {
  return weeks <= 12 || (weeks - 1 - index) % 4 === 0;
}

/** A bar's height, as a share of the tallest week; an empty period has no tall week. */
export function barHeight(applications: number, max: number): number {
  return max === 0 ? 0 : applications / max;
}
