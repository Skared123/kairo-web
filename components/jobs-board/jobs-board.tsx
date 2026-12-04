"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Link } from "@/i18n/navigation";
import type { Job } from "@/lib/api/types";
import { formatDay } from "@/lib/format-day";
import type { BoardColumn } from "@/lib/jobs-board";
import { cn } from "@/lib/utils";

/**
 * The jobs as a board (API decisions 074 to 076): the open stages as columns, then the closed ones folded, each with its
 * count. On a wide screen the columns share the width, so the whole board fits; on a phone they scroll sideways inside
 * the board, about one a screen, snapping to each.
 */
export function JobsBoard({ columns }: { columns: BoardColumn[] }) {
  return (
    <div className="-mx-6 overflow-x-auto px-6 pb-2">
      <div className="flex items-start gap-3 max-md:snap-x max-md:snap-mandatory">
        {columns.map((column) =>
          column.closed ? (
            <FoldedColumn key={column.status} column={column} />
          ) : (
            <Column key={column.status} column={column} />
          ),
        )}
      </div>
    </div>
  );
}

/** An open stage: its name, its count and its cards. */
function Column({ column, onFold }: { column: BoardColumn; onFold?: () => void }) {
  const t = useTranslations("Jobs.board");
  const stages = useTranslations("JobStatus");
  // The column is named by its stage alone, not by its count or its fold button.
  const nameId = useId();
  const name = stages(column.status);
  return (
    <section
      aria-labelledby={nameId}
      className={cn(
        "flex w-[min(80vw,15rem)] shrink-0 snap-start flex-col gap-2 rounded-lg bg-muted/50 p-2",
        "md:w-auto md:min-w-44 md:flex-1",
      )}
    >
      <h2 className="flex items-center justify-between gap-2 px-1 text-sm font-medium">
        {onFold ? (
          <button
            type="button"
            onClick={onFold}
            aria-expanded
            className="flex items-center gap-1 rounded hover:underline"
            aria-label={t("fold", { stage: name })}
          >
            <ChevronLeft className="size-4" aria-hidden />
            <span id={nameId}>{name}</span>
          </button>
        ) : (
          <span id={nameId}>{name}</span>
        )}
        <span className="text-xs font-normal tabular-nums text-muted-foreground">{column.jobs.length}</span>
      </h2>
      {column.jobs.length === 0 ? (
        <p className="rounded-md border border-dashed px-2 py-4 text-center text-xs text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {column.jobs.map((job) => (
            <li key={job.id}>
              <Card job={job} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** A closed stage, folded to its name and count until opened (decision 075). */
function FoldedColumn({ column }: { column: BoardColumn }) {
  const t = useTranslations("Jobs.board");
  const stages = useTranslations("JobStatus");
  const [open, setOpen] = useState(false);
  if (open) {
    return <Column column={column} onFold={() => setOpen(false)} />;
  }
  const name = stages(column.status);
  return (
    <section className="shrink-0 snap-start">
      <h2>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          aria-label={t("unfold", { stage: name, count: column.jobs.length })}
          className={cn(
            "flex w-11 flex-col items-center gap-2 rounded-lg bg-muted/50 px-2 py-3 text-sm font-medium",
            "text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          )}
        >
          <ChevronRight className="size-4" aria-hidden />
          <span className="tabular-nums">{column.jobs.length}</span>
          <span className="[writing-mode:vertical-rl]">{name}</span>
        </button>
      </h2>
    </section>
  );
}

/** A job on the board: what it is, when to follow up, and the way to it. */
function Card({ job }: { job: Job }) {
  const t = useTranslations("Jobs.board");
  const locale = useLocale();
  return (
    <article className="flex flex-col gap-1 rounded-md border bg-background p-3 text-sm shadow-xs">
      <p className="font-medium">{job.company}</p>
      <Link href={`/jobs/${job.id}`} className="text-muted-foreground hover:text-foreground hover:underline">
        {job.title}
      </Link>
      {job.nextFollowUpOn && (
        <p className="text-xs text-muted-foreground" title={job.nextFollowUpNote ?? undefined}>
          {t("followUp", { day: formatDay(job.nextFollowUpOn, locale) })}
        </p>
      )}
    </article>
  );
}
