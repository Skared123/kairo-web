"use client";

import { Check, GraduationCap, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";

/**
 * A gap the analysis found, turned into a learning item by a click (API decision 047): "Study Kubernetes", to start,
 * with that skill. When the user already studies the skill, a link to those items instead.
 */
export function GapToLearning({ skill, existing }: { skill: string; existing: { id: string } | null }) {
  const t = useTranslations("Analysis.actions");
  const validation = useTranslations("Validation");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (existing) {
    return (
      <Link
        href={{ pathname: "/learning", query: { skillId: existing.id } }}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
      >
        <GraduationCap className="size-3.5" aria-hidden />
        {t("inLearning")}
      </Link>
    );
  }

  function add() {
    setError(null);
    startTransition(async () => {
      try {
        const { response } = await browserApi.POST("/learning", {
          body: { title: t("studyTitle", { skill }), kind: "other", skills: [skill] },
        });
        if (!response.ok) {
          setError(validation("unexpected"));
          return;
        }
      } catch {
        setError(validation("unexpected"));
        return;
      }
      // The refresh brings the new skill, and this becomes the link to it.
      startTransition(() => router.refresh());
    });
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="xs"
        onClick={add}
        disabled={pending}
        aria-label={t("addLearning", { skill })}
      >
        <Plus aria-hidden />
        {t("learning")}
      </Button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </span>
  );
}

/**
 * A topic to prepare, turned into a task on the job by a click (API decision 047). Once the job has a task with that
 * title, it says so instead.
 */
export function TopicToTask({ jobId, topic, added }: { jobId: string; topic: string; added: boolean }) {
  const t = useTranslations("Analysis.actions");
  const validation = useTranslations("Validation");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (added) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
        <Check className="size-3.5" aria-hidden />
        {t("inTasks")}
      </span>
    );
  }

  function add() {
    setError(null);
    startTransition(async () => {
      try {
        const { response } = await browserApi.POST("/tasks", { body: { title: topic, jobId } });
        if (!response.ok) {
          setError(validation("unexpected"));
          return;
        }
      } catch {
        setError(validation("unexpected"));
        return;
      }
      // The refresh brings the task, in the Tasks section and here.
      startTransition(() => router.refresh());
    });
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button variant="outline" size="xs" onClick={add} disabled={pending} aria-label={t("addTask", { topic })}>
        <Plus aria-hidden />
        {t("task")}
      </Button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </span>
  );
}
