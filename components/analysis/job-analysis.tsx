"use client";

import { AlertTriangle, Check, CircleDashed, Loader2, Sparkles, X, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition, type ReactNode } from "react";
import { GapToLearning, TopicToTask } from "@/components/analysis/analysis-actions";
import { ClientDate } from "@/components/client-date";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Link, useRouter } from "@/i18n/navigation";
import { analysisFailure, sortRequirements, type AnalysisBlocker, type AnalysisFailure } from "@/lib/analysis";
import { skillKey } from "@/lib/forms/learning-schema";
import { browserApi } from "@/lib/api/browser";
import type { Analysis, AnalysisRequirement, Skill } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const MATCH_STYLE: Record<AnalysisRequirement["match"], { icon: LucideIcon; className: string }> = {
  met: { icon: Check, className: "text-emerald-600 dark:text-emerald-400" },
  partial: { icon: CircleDashed, className: "text-amber-600 dark:text-amber-400" },
  missing: { icon: X, className: "text-destructive" },
};

const FIT_STYLE: Record<Analysis["fit"], string> = {
  high: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  medium: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  low: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
};

/**
 * The AI analysis of a job (API decisions 046 to 048): what is missing to run it, the button, and the latest analysis.
 * The run waits for Claude's answer, which can take a minute; the button stays disabled until the page shows it.
 * The model's text is shown as text only (CLAUDE.md, hard rules), and creates nothing without a click: gaps become
 * learning items and topics become tasks, knowing the user's `skills` and the job's `taskTitles` to say what is there.
 */
export function JobAnalysis({
  jobId,
  analysis,
  blocker,
  skills,
  taskTitles,
}: {
  jobId: string;
  analysis: Analysis | null;
  blocker: AnalysisBlocker | null;
  skills: Skill[];
  taskTitles: string[];
}) {
  const t = useTranslations("Analysis");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<AnalysisFailure | null>(null);

  function run() {
    setFailure(null);
    startTransition(async () => {
      try {
        const { response, error } = await browserApi.POST("/jobs/{jobId}/analysis", {
          params: { path: { jobId } },
          body: { language: locale === "en" ? "en" : "es" },
        });
        if (!response.ok) {
          setFailure(analysisFailure(response.status, (error as { error?: string } | undefined)?.error));
          return;
        }
      } catch {
        setFailure("unexpected");
        return;
      }
      startTransition(() => router.refresh());
    });
  }

  const label = pending ? t("running") : failure ? t("retry") : analysis ? t("runAgain") : t("run");
  return (
    <div className="flex flex-col gap-4">
      {!analysis && <p className="text-sm text-muted-foreground">{t("intro")}</p>}
      {blocker && <BlockerNotice blocker={blocker} jobId={jobId} />}

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={run} disabled={pending || !!blocker} variant={analysis ? "outline" : "default"}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
          {label}
        </Button>
        <span className="text-xs text-muted-foreground">{pending ? t("wait") : t("sends")}</span>
      </div>
      {failure && <FieldError>{t(`failures.${failure}`)}</FieldError>}

      {analysis && <AnalysisView jobId={jobId} analysis={analysis} skills={skills} taskTitles={taskTitles} />}
    </div>
  );
}

/** What stops the analysis, and where to fix it. */
function BlockerNotice({ blocker, jobId }: { blocker: AnalysisBlocker; jobId: string }) {
  const t = useTranslations("Analysis.blockers");
  const link =
    blocker === "cv_missing"
      ? { href: "/cv", label: t("goToCv") }
      : blocker === "description_missing"
        ? { href: `/jobs/${jobId}/edit`, label: t("editJob") }
        : null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-dashed p-3 text-sm">
      <span>{t(blocker)}</span>
      {link && (
        <Link href={link.href} className="font-medium underline underline-offset-4">
          {link.label}
        </Link>
      )}
    </p>
  );
}

function AnalysisView({
  jobId,
  analysis,
  skills,
  taskTitles,
}: {
  jobId: string;
  analysis: Analysis;
  skills: Skill[];
  taskTitles: string[];
}) {
  const t = useTranslations("Analysis");
  const locale = useLocale();
  // A skill the user already studies: one with items. A topic already on the job: a task with that title.
  const studied = (skill: string) =>
    skills.find((candidate) => candidate.itemCount > 0 && skillKey(candidate.name) === skillKey(skill)) ?? null;
  const tasks = new Set(taskTitles.map((title) => title.trim()));
  return (
    <div className="flex flex-col gap-6">
      {(analysis.cvChanged || analysis.descriptionChanged) && (
        <div
          role="note"
          className={cn(
            "flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900",
            "dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
          )}
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            {analysis.cvChanged && <p>{t("changed.cv")}</p>}
            {analysis.descriptionChanged && <p>{t("changed.description")}</p>}
            <p>{t("changed.runAgain")}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-2 text-sm font-medium">
          {t("fit.label")}{" "}
          <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", FIT_STYLE[analysis.fit])}>
            {t(`fit.${analysis.fit}`)}
          </span>
        </p>
        <p className="text-sm">{analysis.fitReason}</p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">{t("requirements")}</h3>
        <ul className="divide-y rounded-lg border">
          {sortRequirements(analysis.requirements).map((requirement, index) => (
            <RequirementLine
              key={`${index}-${requirement.text}`}
              requirement={requirement}
              action={
                requirement.skill && requirement.match !== "met" ? (
                  <GapToLearning skill={requirement.skill} existing={studied(requirement.skill)} />
                ) : null
              }
            />
          ))}
        </ul>
      </div>

      {analysis.prepTopics.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("prep")}</h3>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
            {analysis.prepTopics.map((topic, index) => (
              <li key={`${index}-${topic.topic}`}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="font-medium">{topic.topic}</p>
                  <TopicToTask jobId={jobId} topic={topic.topic} added={tasks.has(topic.topic.trim())} />
                </div>
                <p className="text-muted-foreground">{topic.why}</p>
              </li>
            ))}
          </ol>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {t.rich("meta", { date: () => <ClientDate value={analysis.createdAt} />, model: analysis.model })}
        {analysis.language !== locale && ` ${t(`writtenIn.${analysis.language}`)}`}
      </p>
    </div>
  );
}

function RequirementLine({ requirement, action }: { requirement: AnalysisRequirement; action: ReactNode }) {
  const t = useTranslations("Analysis");
  const { icon: Icon, className } = MATCH_STYLE[requirement.match];
  return (
    <li className="flex items-start gap-3 p-3 text-sm">
      <Icon className={cn("mt-0.5 size-4 shrink-0", className)} aria-hidden />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p>
          <span className="sr-only">{t(`match.${requirement.match}`)}: </span>
          <span className="font-medium">{requirement.text}</span>{" "}
          <span className="ml-1 text-xs text-muted-foreground">{t(`importance.${requirement.importance}`)}</span>
        </p>
        {requirement.evidence && <p className="text-muted-foreground">{requirement.evidence}</p>}
        {action && <div className="pt-1">{action}</div>}
      </div>
    </li>
  );
}
