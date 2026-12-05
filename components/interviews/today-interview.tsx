"use client";

import { CalendarClock, MessageSquareText } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ItemLink, JobLink, Meta } from "@/components/tasks/item-parts";
import type { Task, TodayInterview as TodayInterviewData } from "@/lib/api/types";
import { endsAt, locationLink } from "@/lib/interviews";

/**
 * An interview in Today (API decision 079): its time, its job, kind, format, location and contacts, and its prep, the
 * job's open tasks with a link to the job's analysis. The tasks keep their checkboxes in their own sections; here
 * they are only listed. Once it is over, it asks how it went instead, on the job's Interviews section.
 */
export function TodayInterview({
  interview,
  openTasks,
  withDay,
  now,
  dayLabel,
}: {
  interview: TodayInterviewData;
  /** The job's open tasks: its prep. */
  openTasks: Task[];
  /** Whether the time shows its day too; not in the Today section, whose title says it. */
  withDay: boolean;
  now: number;
  dayLabel: (day: string) => string;
}) {
  const t = useTranslations("Today.interview");
  const interviews = useTranslations("Interviews");
  const locale = useLocale();
  const start = new Date(interview.startsAt);
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(start);
  const when = withDay ? `${dayLabel(localDayOf(start))}, ${time}` : time;
  const over = endsAt(interview) <= now;
  const link = locationLink(interview.location);
  const job = interview.job;

  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-sm">
          <span className="font-medium">{t("label", { when })}</span>: <JobLink job={job} />
        </span>
        <Meta>
          {interviews(`kind.${interview.kind}`)}
          {interviews(`format.${interview.format}`)}
          {interview.durationMinutes && interviews("minutes", { count: interview.durationMinutes })}
          {interview.contacts.length > 0 &&
            `${interviews("with")} ${interview.contacts.map((contact) => contact.name).join(", ")}`}
        </Meta>
        {interview.location &&
          (link ? (
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              className="truncate text-xs underline decoration-muted-foreground/40 underline-offset-2 hover:decoration-foreground"
            >
              {interview.location}
            </a>
          ) : (
            <span className="truncate text-xs">{interview.location}</span>
          ))}
        {over ? (
          <p className="flex flex-wrap items-center gap-x-2 text-sm">
            <span className="text-muted-foreground">{t("over")}</span>
            <MessageSquareText className="size-3.5 text-muted-foreground" aria-hidden />
            <ItemLink href={`/jobs/${job.id}#interviews-${job.id}`}>{interviews("askDebrief")}</ItemLink>
          </p>
        ) : (
          <div className="flex flex-col gap-1 rounded-md bg-muted/50 px-3 py-2 text-xs">
            <p className="font-medium">{t("prep")}</p>
            {openTasks.length > 0 ? (
              <ul aria-label={t("prepFor", { job: `${job.company} · ${job.title}` })} className="list-disc pl-4">
                {openTasks.map((task) => (
                  <li key={task.id}>
                    {task.title}
                    {task.dueOn && <span className="text-muted-foreground"> · {dayLabel(task.dueOn)}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">{t("noPrep")}</p>
            )}
            <ItemLink href={`/jobs/${job.id}#analysis-${job.id}`}>{t("analysis")}</ItemLink>
          </div>
        )}
      </div>
    </li>
  );
}

/** The calendar day of a moment in the browser's time zone, as YYYY-MM-DD. */
function localDayOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
