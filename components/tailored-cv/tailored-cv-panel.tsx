"use client";

import { AlertTriangle, ChevronRight, Loader2, ShieldAlert, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { BlockerNotice } from "@/components/analysis/blocker-notice";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ClientDate } from "@/components/client-date";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRouter } from "@/i18n/navigation";
import { aiFailure, type AiFailure, type AnalysisBlocker } from "@/lib/analysis";
import { browserApi } from "@/lib/api/browser";
import type { TailoredCv } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { DownloadPdf } from "./download-pdf";
import { HarvardCv } from "./harvard-cv";
import { EditSection, type CvSection } from "./section-editor";

type Language = TailoredCv["language"];

/**
 * The tailored CV of a job (API decisions 051 to 054): what is missing to generate it, the language and the button,
 * then a reminder to check it, what Claude changed and why, and the CV in the Harvard layout. Generating waits for
 * Claude's answer, which can take a minute.
 */
export function TailoredCvPanel({
  jobId,
  company,
  tailoredCv,
  blocker,
  suggestedLanguage,
}: {
  jobId: string;
  /** The job's company, for the PDF's file name. */
  company: string;
  tailoredCv: TailoredCv | null;
  blocker: AnalysisBlocker | null;
  /** The posting's language, guessed from its description (decision 054). */
  suggestedLanguage: Language;
}) {
  const t = useTranslations("TailoredCv");
  const router = useRouter();
  const languageId = useId();
  const [language, setLanguage] = useState<Language>(tailoredCv?.language ?? suggestedLanguage);
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<AiFailure | null>(null);
  const [confirming, setConfirming] = useState(false);

  function generate() {
    setFailure(null);
    startTransition(async () => {
      try {
        const { response, error } = await browserApi.POST("/jobs/{jobId}/tailored-cv", {
          params: { path: { jobId } },
          body: { language },
        });
        if (!response.ok) {
          setFailure(aiFailure(response.status, (error as { error?: string } | undefined)?.error));
          return;
        }
      } catch {
        setFailure("unexpected");
        return;
      }
      startTransition(() => router.refresh());
    });
  }

  const label = pending ? t("running") : failure ? t("retry") : tailoredCv ? t("generateAgain") : t("generate");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 print:hidden">
        {!tailoredCv && <p className="text-sm text-muted-foreground">{t("intro")}</p>}
        {blocker && <BlockerNotice blocker={blocker} jobId={jobId} />}

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={languageId} className="text-xs text-muted-foreground">
              {t("language")}
            </Label>
            <Select value={language} onValueChange={(value) => setLanguage(value as Language)} disabled={pending}>
              <SelectTrigger id={languageId} className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="es">{t("languages.es")}</SelectItem>
                <SelectItem value="en">{t("languages.en")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            // An edited CV asks first: generating again loses the edits (decision 052).
            onClick={() => (tailoredCv?.edited ? setConfirming(true) : generate())}
            disabled={pending || !!blocker}
            variant={tailoredCv ? "outline" : "default"}
          >
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {label}
          </Button>
          <span className="pb-2 text-xs text-muted-foreground">{pending ? t("wait") : t("sends")}</span>
        </div>
        {failure && <FieldError>{t(`failures.${failure}`)}</FieldError>}
      </div>

      {tailoredCv && <TailoredCvView jobId={jobId} company={company} tailoredCv={tailoredCv} />}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("regenerate.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("regenerate.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("regenerate.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={generate}>{t("regenerate.confirm")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function TailoredCvView({ jobId, company, tailoredCv }: { jobId: string; company: string; tailoredCv: TailoredCv }) {
  const t = useTranslations("TailoredCv");
  const locale = useLocale();
  const { content } = tailoredCv;
  const edit = (section: CvSection) => <EditSection jobId={jobId} content={content} section={section} />;
  // The sections the CV does not have yet, which can be added (decision 052).
  const missing: CvSection[] = [
    ...(content.summary ? [] : (["summary"] as const)),
    ...(content.experience.length > 0 ? [] : (["experience"] as const)),
    ...(content.projects.length > 0 ? [] : (["projects"] as const)),
    ...(content.education.length > 0 ? [] : (["education"] as const)),
    ...(content.skills.length > 0 ? [] : (["skills"] as const)),
  ];
  return (
    <>
      <div className="flex flex-col gap-3 print:hidden">
        <p
          className={cn(
            "flex items-start gap-2 rounded-lg border border-sky-300 bg-sky-50 p-3 text-sm text-sky-950",
            "dark:border-sky-800 dark:bg-sky-950 dark:text-sky-100",
          )}
        >
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("check")}
        </p>
        {(tailoredCv.cvChanged || tailoredCv.descriptionChanged) && (
          <div
            role="note"
            className={cn(
              "flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900",
              "dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
            )}
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div>
              {tailoredCv.cvChanged && <p>{t("changed.cv")}</p>}
              {tailoredCv.descriptionChanged && <p>{t("changed.description")}</p>}
              <p>{t("changed.generateAgain")}</p>
            </div>
          </div>
        )}
        {tailoredCv.changes.length > 0 && (
          <details className="group rounded-lg border p-3 text-sm">
            <summary
              className={cn(
                "flex cursor-pointer list-none items-center gap-1 font-medium",
                "[&::-webkit-details-marker]:hidden",
              )}
            >
              <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden />
              {t("changes", { count: tailoredCv.changes.length })}
            </summary>
            <ul className="mt-2 flex flex-col gap-2 pl-5">
              {tailoredCv.changes.map((change, index) => (
                <li key={`${index}-${change.change}`} className="list-disc">
                  <p>{change.change}</p>
                  <p className="text-muted-foreground">{change.reason}</p>
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="text-xs text-muted-foreground">
          {t.rich("meta", { date: () => <ClientDate value={tailoredCv.createdAt} />, model: tailoredCv.model })}
          {tailoredCv.edited && ` ${t("edited")}`}
          {tailoredCv.language !== locale && ` ${t(`writtenIn.${tailoredCv.language}`)}`}
        </p>
      </div>
      <DownloadPdf fileName={`${content.header.name} - CV - ${company}`} />
      <HarvardCv
        cv={tailoredCv}
        actions={{
          header: edit("header"),
          summary: edit("summary"),
          experience: edit("experience"),
          projects: edit("projects"),
          education: edit("education"),
          skills: edit("skills"),
        }}
      />
      {missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground print:hidden">
          {t("addSections")}
          {missing.map((section) => (
            <EditSection key={section} jobId={jobId} content={content} section={section} adding />
          ))}
        </div>
      )}
    </>
  );
}
