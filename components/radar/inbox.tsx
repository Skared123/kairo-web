"use client";

import { CircleCheck, ExternalLink, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ClientDate } from "@/components/client-date";
import { JobStatusBadge } from "@/components/job-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";
import type { paths } from "@/lib/api/schema";
import type { RadarPosting } from "@/lib/api/types";

type AddedJob = paths["/radar/postings/{id}/add"]["post"]["responses"][201]["content"]["application/json"];

/**
 * The Radar's inbox (API decision 059): each new posting, added to the jobs or dismissed for good with one click. The
 * job just added stays named above the list, with the jobs it may duplicate, as the job form does (API decision 031).
 */
export function Inbox({ postings, hasSources }: { postings: RadarPosting[]; hasSources: boolean }) {
  const t = useTranslations("Radar.inbox");
  const [added, setAdded] = useState<AddedJob | null>(null);

  return (
    <div className="flex flex-col gap-3">
      {added && <AddedNotice job={added} />}
      {postings.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          {hasSources ? t("empty") : t("noSources")}
        </p>
      ) : (
        <ul className="divide-y rounded-lg border" aria-label={t("title")}>
          {postings.map((posting) => (
            <PostingLine key={posting.id} posting={posting} onAdded={setAdded} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PostingLine({ posting, onAdded }: { posting: RadarPosting; onAdded: (job: AddedJob) => void }) {
  const t = useTranslations("Radar.inbox");
  const validation = useTranslations("Validation");
  const router = useRouter();
  const [pending, setPending] = useState<"add" | "dismiss" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(action: "add" | "dismiss") {
    setPending(action);
    setError(null);
    try {
      const params = { params: { path: { id: posting.id } } };
      const { response, data } =
        action === "add"
          ? await browserApi.POST("/radar/postings/{id}/add", params)
          : { ...(await browserApi.POST("/radar/postings/{id}/dismiss", params)), data: undefined };
      // 404 and 409: removed or already added in another tab; the refresh shows how things are.
      if (response.ok || response.status === 404 || response.status === 409) {
        if (data) {
          onAdded(data);
        }
        router.refresh();
        return;
      }
      setError(validation("unexpected"));
    } catch {
      setError(validation("unexpected"));
    } finally {
      setPending(null);
    }
  }

  const details = [posting.source.company, posting.location, posting.team].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-wrap items-start gap-3 px-4 py-3">
      <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
        {posting.url ? (
          <a
            href={posting.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-fit items-center gap-1.5 font-medium hover:underline"
            aria-label={t("open", { title: posting.title })}
          >
            {posting.title}
            <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          </a>
        ) : (
          <span className="font-medium">{posting.title}</span>
        )}
        <span className="text-sm text-muted-foreground">{details}</span>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {posting.remote && <Badge variant="outline">{t("remote")}</Badge>}
          <span>{t.rich("found", { date: () => <ClientDate value={posting.firstSeenAt} /> })}</span>
          {posting.alreadyInJobs && <span className="text-amber-700 dark:text-amber-400">{t("alreadyInJobs")}</span>}
          {posting.closedAt && <span className="text-destructive">{t("closed")}</span>}
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        <Button size="sm" onClick={() => run("add")} disabled={pending !== null}>
          {pending === "add" ? t("adding") : t("add")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => run("dismiss")} disabled={pending !== null}>
          {pending === "dismiss" ? t("dismissing") : t("dismiss")}
        </Button>
      </div>
    </li>
  );
}

/** The job just made from a posting, and the user's jobs it may be the same as. */
function AddedNotice({ job }: { job: AddedJob }) {
  const t = useTranslations("Radar.inbox");
  const duplicates = job.possibleDuplicates.length > 0;
  return (
    <div
      role="status"
      className={
        duplicates
          ? "flex flex-col gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4"
          : "flex flex-col gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4"
      }
    >
      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
        {duplicates ? <TriangleAlert className="size-4" aria-hidden /> : <CircleCheck className="size-4" aria-hidden />}
        {t("added", { company: job.company, title: job.title })}
        <Link href={`/jobs/${job.id}`} className="underline underline-offset-4">
          {t("seeJob")}
        </Link>
      </p>
      {duplicates && (
        <>
          <p className="text-sm text-muted-foreground">{t("duplicates")}</p>
          <ul className="flex flex-col gap-1">
            {job.possibleDuplicates.map((duplicate) => (
              <li key={duplicate.id} className="flex flex-wrap items-center gap-2 text-sm">
                <Link href={`/jobs/${duplicate.id}`} className="font-medium hover:underline">
                  {duplicate.company} · {duplicate.title}
                </Link>
                <JobStatusBadge status={duplicate.status} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
