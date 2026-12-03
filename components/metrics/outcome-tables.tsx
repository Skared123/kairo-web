import { useLocale, useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Metrics } from "@/lib/api/types";
import { formatRate } from "@/lib/metrics";
import { cn } from "@/lib/utils";

/** What came of the period's applications from each source, most applications first. */
export function BySource({ bySource }: { bySource: Metrics["bySource"] }) {
  const t = useTranslations("Metrics");
  const form = useTranslations("JobForm");
  const locale = useLocale();
  return (
    <OutcomeTable title={t("bySource.title")} first={t("bySource.source")} full>
      {bySource.map((row) => (
        <TableRow key={row.source ?? "none"}>
          <TableHead scope="row" className="whitespace-normal font-medium">
            {row.source === null ? t("bySource.none") : form(`options.source.${row.source}`)}
          </TableHead>
          <Count>{row.applications}</Count>
          <Count>{row.responses}</Count>
          <Count>{formatRate(row.responseRate, locale)}</Count>
          <Count>{row.interviews}</Count>
          <Count>{row.offers}</Count>
        </TableRow>
      ))}
    </OutcomeTable>
  );
}

/** The period's applications with a contact linked to them and without one (API decision 036). */
export function ByContact({ byContact }: { byContact: Metrics["byContact"] }) {
  const t = useTranslations("Metrics.byContact");
  const locale = useLocale();
  const rows = [
    { key: "withContact", ...byContact.withContact },
    { key: "withoutContact", ...byContact.withoutContact },
  ] as const;
  return (
    <OutcomeTable title={t("title")} first={t("group")} note={t("note")}>
      {rows.map((row) => (
        <TableRow key={row.key}>
          <TableHead scope="row" className="whitespace-normal font-medium">
            {t(row.key)}
          </TableHead>
          <Count>{row.applications}</Count>
          <Count>{row.responses}</Count>
          <Count>{formatRate(row.responseRate, locale)}</Count>
        </TableRow>
      ))}
    </OutcomeTable>
  );
}

/**
 * A titled table of outcomes: the first column names the group; then applications, responses and the response rate,
 * and interviews and offers when `full`. On a phone the text is smaller and the headers wrap, so the rate stays in
 * sight; what does not fit scrolls sideways inside the table's own box.
 */
function OutcomeTable(props: { title: string; first: string; full?: boolean; note?: string; children: ReactNode }) {
  const t = useTranslations("Metrics.columns");
  const id = useId();
  const columns = props.full
    ? (["applications", "responses", "responseRate", "interviews", "offers"] as const)
    : (["applications", "responses", "responseRate"] as const);
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-lg font-semibold tracking-tight">
        {props.title}
      </h2>
      <Table aria-labelledby={id} className="max-sm:text-xs">
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className={HEADER}>
              {props.first}
            </TableHead>
            {columns.map((column) => (
              <TableHead key={column} scope="col" className={cn(HEADER, "text-right")}>
                {t(column)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>{props.children}</TableBody>
      </Table>
      {props.note && <p className="text-xs text-muted-foreground">{props.note}</p>}
    </section>
  );
}

/** Column headers may wrap onto two lines. */
const HEADER = "h-auto whitespace-normal py-2 align-bottom";

function Count({ children }: { children: ReactNode }) {
  return <TableCell className="text-right tabular-nums">{children}</TableCell>;
}
