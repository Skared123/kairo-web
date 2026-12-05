"use client";

import { MapPin, Video } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Interview, JobStatus } from "@/lib/api/types";
import { locationLink, offersMove, splitInterviews } from "@/lib/interviews";
import { useBrowserNow } from "@/lib/use-browser-now";
import { DeleteInterview } from "./delete-interview";
import { InterviewDialog, type InterviewContactOption } from "./interview-dialog";

/** The day and time of an interview in the browser's time zone and the page's language, such as "jue, 10 dic, 16:30". */
export function formatInterviewTime(startsAt: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(startsAt));
}

/**
 * A job's interviews on its page (v0.12 design): scheduling one, the upcoming ones, the soonest first, then the past
 * ones, the latest first, each with its time in the browser's time zone. The split needs the browser's clock, so the
 * list shows once the page runs in the browser.
 */
export function JobInterviews({
  jobId,
  jobStatus,
  interviews,
  contacts,
}: {
  jobId: string;
  jobStatus: JobStatus;
  interviews: Interview[];
  contacts: InterviewContactOption[];
}) {
  const t = useTranslations("Interviews");
  const now = useBrowserNow();
  const { upcoming, past } = now === null ? { upcoming: [], past: [] } : splitInterviews(interviews, now);

  return (
    <div className="flex flex-col gap-3">
      <div>
        <InterviewDialog mode="create" jobId={jobId} offerMove={offersMove(jobStatus)} contacts={contacts} />
      </div>
      {interviews.length === 0 && <p className="text-sm text-muted-foreground">{t("empty")}</p>}
      {upcoming.length > 0 && (
        <ul aria-label={t("upcoming")} className="divide-y rounded-lg border">
          {upcoming.map((interview) => (
            <InterviewItem key={interview.id} interview={interview} past={false} contacts={contacts} />
          ))}
        </ul>
      )}
      {past.length > 0 && (
        <>
          <h3 className="text-sm font-medium">{t("past")}</h3>
          <ul aria-label={t("past")} className="divide-y rounded-lg border">
            {past.map((interview) => (
              <InterviewItem key={interview.id} interview={interview} past contacts={contacts} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function InterviewItem({
  interview,
  past,
  contacts,
}: {
  interview: Interview;
  past: boolean;
  contacts: InterviewContactOption[];
}) {
  const t = useTranslations("Interviews");
  const locale = useLocale();
  const when = formatInterviewTime(interview.startsAt, locale);
  const link = locationLink(interview.location);
  const LocationIcon = interview.format === "in_person" ? MapPin : Video;

  return (
    <li className="flex flex-col gap-2 p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col">
          <p className="font-medium">
            <time dateTime={interview.startsAt}>{when}</time>
            {interview.durationMinutes && (
              <span className="text-muted-foreground"> · {t("minutes", { count: interview.durationMinutes })}</span>
            )}
          </p>
          <p className="text-muted-foreground">
            {t(`kind.${interview.kind}`)} · {t(`format.${interview.format}`)}
          </p>
        </div>
        <div className="flex shrink-0">
          <InterviewDialog mode="edit" interview={interview} label={when} past={past} contacts={contacts} />
          <DeleteInterview id={interview.id} label={when} />
        </div>
      </div>
      {interview.location && (
        <p className="flex min-w-0 items-center gap-1.5">
          <LocationIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          {link ? (
            <a href={link} target="_blank" rel="noreferrer" className="truncate underline-offset-4 hover:underline">
              {interview.location}
            </a>
          ) : (
            <span className="truncate">{interview.location}</span>
          )}
        </p>
      )}
      {interview.contacts.length > 0 && (
        <p>
          <span className="text-muted-foreground">{t("with")}: </span>
          {interview.contacts.map((contact, index) => (
            <span key={contact.id}>
              {index > 0 && ", "}
              <Link href={`/contacts/${contact.id}`} className="underline-offset-4 hover:underline">
                {contact.name}
              </Link>
            </span>
          ))}
        </p>
      )}
      {interview.notes && <p className="whitespace-pre-wrap text-muted-foreground">{interview.notes}</p>}
      {past &&
        (interview.debrief ? (
          <div>
            <p className="font-medium">{t("debrief")}</p>
            <p className="whitespace-pre-wrap">{interview.debrief}</p>
          </div>
        ) : (
          <div>
            <InterviewDialog mode="debrief" interview={interview} label={when} past contacts={contacts} />
          </div>
        ))}
    </li>
  );
}
