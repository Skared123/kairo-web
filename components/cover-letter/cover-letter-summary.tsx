"use client";

import { Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { ClientDate } from "@/components/client-date";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { CoverLetter } from "@/lib/api/types";

/** On a job's page: whether its cover letter exists, when it was made, and the way to it (docs/design/v0.10). */
export function CoverLetterSummary({ jobId, letter }: { jobId: string; letter: CoverLetter | null }) {
  const t = useTranslations("CoverLetter.summary");
  const languages = useTranslations("CoverLetter.languages");
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">
        {letter
          ? t.rich("made", {
              date: () => <ClientDate value={letter.createdAt} />,
              language: languages(letter.language).toLowerCase(),
            })
          : t("none")}
        {letter?.edited && ` ${t("edited")}`}
      </p>
      <Button asChild variant={letter ? "outline" : "default"} size="sm">
        <Link href={`/jobs/${jobId}/cover-letter`}>
          <Mail aria-hidden />
          {letter ? t("open") : t("create")}
        </Link>
      </Button>
    </div>
  );
}
