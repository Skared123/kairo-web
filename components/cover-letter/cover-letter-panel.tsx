"use client";

import { AlertTriangle, Loader2, ShieldAlert, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { BlockerNotice } from "@/components/analysis/blocker-notice";
import { DownloadPdf } from "@/components/tailored-cv/download-pdf";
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
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { aiFailure, type AiFailure, type AnalysisBlocker } from "@/lib/analysis";
import { browserApi } from "@/lib/api/browser";
import type { CoverLetter } from "@/lib/api/types";
import { NOTE_MAX, pdfFileName, type LetterLanguage } from "@/lib/cover-letter";
import { cn } from "@/lib/utils";
import { CopyText } from "./copy-text";
import { EditLetter } from "./edit-letter";
import { Letter } from "./letter";

/**
 * The cover letter of a job (API decisions 067 to 070): what is missing to write it, the user's note, the language and
 * the button, then a reminder to check it, Download PDF, the letter with Edit and Copy text, and where each of its
 * claims comes from. Generating waits for Claude's answer, which can take a minute.
 */
export function CoverLetterPanel({
  jobId,
  company,
  letter,
  blocker,
  suggestedLanguage,
}: {
  jobId: string;
  /** The job's company, for the letter's heading and the PDF's file name. */
  company: string;
  letter: CoverLetter | null;
  blocker: AnalysisBlocker | null;
  /** The letter's, the tailored CV's or the posting's language (decision 054). */
  suggestedLanguage: LetterLanguage;
}) {
  const t = useTranslations("CoverLetter");
  const router = useRouter();
  const noteId = useId();
  const noteHintId = useId();
  const languageId = useId();
  // Generating again starts from the last note (decision 068).
  const [note, setNote] = useState(letter?.note ?? "");
  const [language, setLanguage] = useState<LetterLanguage>(suggestedLanguage);
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<AiFailure | null>(null);
  const [confirming, setConfirming] = useState(false);

  function generate() {
    setFailure(null);
    startTransition(async () => {
      try {
        const { response, error } = await browserApi.POST("/jobs/{jobId}/cover-letter", {
          params: { path: { jobId } },
          body: { language, note },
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

  const label = pending ? t("running") : failure ? t("retry") : letter ? t("generateAgain") : t("generate");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 print:hidden">
        {!letter && <p className="text-sm text-muted-foreground">{t("intro")}</p>}
        {blocker && <BlockerNotice blocker={blocker} jobId={jobId} />}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={noteId}>{t("note.label")}</Label>
          <Textarea
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={NOTE_MAX}
            rows={3}
            placeholder={t("note.placeholder")}
            aria-describedby={noteHintId}
            disabled={pending}
          />
          <p id={noteHintId} className="text-xs text-muted-foreground">
            {t("note.hint", { count: note.length, max: NOTE_MAX })}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={languageId} className="text-xs text-muted-foreground">
              {t("language")}
            </Label>
            <Select value={language} onValueChange={(value) => setLanguage(value as LetterLanguage)} disabled={pending}>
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
            // An edited letter asks first: generating again loses the edits (decision 070).
            onClick={() => (letter?.edited ? setConfirming(true) : generate())}
            disabled={pending || !!blocker}
            variant={letter ? "outline" : "default"}
          >
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {label}
          </Button>
          <span className="pb-2 text-xs text-muted-foreground">{pending ? t("wait") : t("sends")}</span>
        </div>
        {failure && <FieldError>{t(`failures.${failure}`)}</FieldError>}
      </div>

      {letter && <LetterView jobId={jobId} company={company} letter={letter} />}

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

function LetterView({ jobId, company, letter }: { jobId: string; company: string; letter: CoverLetter }) {
  const t = useTranslations("CoverLetter");
  const locale = useLocale();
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
        {(letter.cvChanged || letter.descriptionChanged) && (
          <div
            role="note"
            className={cn(
              "flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900",
              "dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
            )}
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div>
              {letter.cvChanged && <p>{t("changed.cv")}</p>}
              {letter.descriptionChanged && <p>{t("changed.description")}</p>}
              <p>{t("changed.generateAgain")}</p>
            </div>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          {t.rich("meta", { date: () => <ClientDate value={letter.createdAt} />, model: letter.model })}
          {letter.edited && ` ${t("edited")}`}
          {letter.language !== locale && ` ${t(`writtenIn.${letter.language}`)}`}
        </p>
      </div>
      <DownloadPdf fileName={pdfFileName(letter.content.sender.name, company, letter.language)} />
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <EditLetter jobId={jobId} content={letter.content} />
        <CopyText content={letter.content} />
      </div>
      <Letter letter={letter} company={company} />
      <Evidence letter={letter} />
    </>
  );
}

/** Each claim the letter makes about the user and where it comes from, so they can check it (decision 067). */
function Evidence({ letter }: { letter: CoverLetter }) {
  const t = useTranslations("CoverLetter.evidence");
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2 rounded-lg border p-4 text-sm print:hidden">
      <h2 id={headingId} className="font-medium">
        {t("title")}
      </h2>
      {letter.edited && <p className="text-xs text-muted-foreground">{t("asGenerated")}</p>}
      {letter.evidence.length === 0 ? (
        <p className="text-muted-foreground">{t("none")}</p>
      ) : (
        <ul className="flex flex-col gap-2 pl-5">
          {letter.evidence.map(({ claim, source }, index) => (
            <li key={`${index}-${claim}`} className="list-disc">
              <p>{claim}</p>
              <p className="text-muted-foreground">{t("source", { source })}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
