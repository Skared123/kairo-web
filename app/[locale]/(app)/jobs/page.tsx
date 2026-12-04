import { Columns3, Plus, SlidersHorizontal, Table2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CriteriaBadges } from "@/components/criteria-badges";
import { JobsBoard } from "@/components/jobs-board/jobs-board";
import { JobStatusBadge } from "@/components/job-status-badge";
import { SearchBox } from "@/components/search-box";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import { listJobs, type JobFilters } from "@/lib/api/jobs";
import { JOB_STATUSES, type JobSort, type JobStatus } from "@/lib/api/types";
import { requireUser } from "@/lib/auth";
import { formatDay } from "@/lib/format-day";
import { boardColumns } from "@/lib/jobs-board";
import { cn } from "@/lib/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The user's jobs, as a table with a tab per stage (API decision 030) or as a board with a column per stage (decisions
 * 074 to 076), both with search and sorting.
 */
export default async function JobsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("Jobs");
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("description")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/criteria">
              <SlidersHorizontal aria-hidden />
              {t("criteriaLink")}
            </Link>
          </Button>
          <Button asChild>
            <Link href="/jobs/new">
              <Plus aria-hidden />
              {t("new")}
            </Link>
          </Button>
        </div>
      </div>
      {/* The filters come from the URL and the jobs from the session: both are request-time data. */}
      <Suspense fallback={null}>
        <JobsView searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

type View = "table" | "board";

/** The view in the URL: the board with `?view=board`, the table otherwise (API decision 074). */
function toView(params: Awaited<SearchParams>): View {
  const view = Array.isArray(params.view) ? params.view[0] : params.view;
  return view === "board" ? "board" : "table";
}

/** Reads only the filters the API understands, and ignores anything else in the URL. */
function toFilters(params: Awaited<SearchParams>): JobFilters {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const status = one(params.status);
  const q = one(params.q)?.trim();
  return {
    status: JOB_STATUSES.includes(status as JobStatus) ? (status as JobStatus) : undefined,
    q: q || undefined,
    sort: one(params.sort) === "followUp" ? "followUp" : undefined,
  };
}

async function JobsView({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  const [t, locale, params] = await Promise.all([getTranslations("Jobs"), getLocale(), searchParams]);
  const view = toView(params);
  // The board shows every stage at once: its columns are the stages, so the table's stage tab does not apply.
  const filters = view === "board" ? { ...toFilters(params), status: undefined } : toFilters(params);
  // What every link and the search keep: the filters, and the view when it is the board.
  const query = { ...filters, view: view === "board" ? "board" : undefined };
  const jobs = await listJobs(filters);

  return (
    <div className="flex flex-col gap-4">
      <ViewSwitch filters={filters} view={view} />
      {view === "table" && <StageTabs filters={filters} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchBox pathname="/jobs" query={query} label={t("search.label")} submitLabel={t("search.submit")} />
        <SortLinks query={query} current={filters.sort} />
      </div>
      {jobs.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {filters.status || filters.q ? t("empty.filtered") : t("empty.none")}
        </p>
      ) : view === "board" ? (
        <JobsBoard columns={boardColumns(jobs)} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("columns.company")}</TableHead>
              <TableHead>{t("columns.title")}</TableHead>
              <TableHead>{t("columns.status")}</TableHead>
              <TableHead>{t("columns.followUp")}</TableHead>
              <TableHead>{t("columns.criteria")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jobs.map((job) => (
              <TableRow key={job.id}>
                <TableCell className="font-medium">
                  <Link href={`/jobs/${job.id}`} className="hover:underline">
                    {job.company}
                  </Link>
                </TableCell>
                <TableCell>
                  <Link href={`/jobs/${job.id}`} className="hover:underline">
                    {job.title}
                  </Link>
                </TableCell>
                <TableCell>
                  <JobStatusBadge status={job.status} />
                </TableCell>
                <TableCell>
                  {job.nextFollowUpOn ? (
                    <span title={job.nextFollowUpNote ?? undefined}>{formatDay(job.nextFollowUpOn, locale)}</span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <CriteriaBadges criteria={job.criteria} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

/** "All" plus a tab per stage. Each keeps the search and the sorting. */
async function StageTabs({ filters }: { filters: JobFilters }) {
  const [t, stages] = await Promise.all([getTranslations("Jobs"), getTranslations("JobStatus")]);
  const tabs: { status: JobStatus | undefined; label: string }[] = [
    { status: undefined, label: t("all") },
    ...JOB_STATUSES.map((status) => ({ status, label: stages(status) })),
  ];
  return (
    <nav aria-label={t("columns.status")} className="flex flex-wrap gap-1 border-b pb-2">
      {tabs.map(({ status, label }) => {
        const active = filters.status === status;
        return (
          <Link
            key={status ?? "all"}
            href={{ pathname: "/jobs", query: { ...filters, status } }}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm transition-colors",
              active ? "bg-secondary font-medium text-secondary-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Table or board, each keeping the search and the sorting; the stage tab stays with the table. */
async function ViewSwitch({ filters, view }: { filters: JobFilters; view: View }) {
  const t = await getTranslations("Jobs.view");
  const options = [
    { view: "table", label: t("table"), icon: Table2, query: { ...filters } },
    { view: "board", label: t("board"), icon: Columns3, query: { q: filters.q, sort: filters.sort, view: "board" } },
  ] as const;
  return (
    <nav aria-label={t("label")} className="flex gap-1 self-start rounded-lg border p-1">
      {options.map(({ view: option, label, icon: Icon, query }) => (
        <Link
          key={option}
          href={{ pathname: "/jobs", query }}
          aria-current={view === option ? "page" : undefined}
          className={cn(
            "flex items-center gap-1.5 rounded-md px-3 py-1 text-sm transition-colors",
            view === option
              ? "bg-secondary font-medium text-secondary-foreground"
              : "text-muted-foreground hover:bg-muted",
          )}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

async function SortLinks({ query, current }: { query: JobFilters & { view?: string }; current: JobSort | undefined }) {
  const t = await getTranslations("Jobs.sort");
  const options: { sort: JobSort | undefined; label: string }[] = [
    { sort: undefined, label: t("updated") },
    { sort: "followUp", label: t("followUp") },
  ];
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{t("label")}</span>
      {options.map(({ sort, label }) => {
        const active = current === sort;
        return (
          <Link
            key={sort ?? "updated"}
            href={{ pathname: "/jobs", query: { ...query, sort } }}
            aria-current={active ? "true" : undefined}
            className={cn("rounded-md px-2 py-1", active ? "bg-secondary font-medium" : "hover:bg-muted")}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}
