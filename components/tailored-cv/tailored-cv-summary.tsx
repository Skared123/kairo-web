"use client";

import { FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { ClientDate } from "@/components/client-date";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { TailoredCv } from "@/lib/api/types";

/** On a job's page: whether its tailored CV exists, when it was made, and the way to it (docs/design/v0.7). */
export function TailoredCvSummary({ jobId, tailoredCv }: { jobId: string; tailoredCv: TailoredCv | null }) {
  const t = useTranslations("TailoredCv.summary");
  const languages = useTranslations("TailoredCv.languages");
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">
        {tailoredCv
          ? t.rich("made", {
              date: () => <ClientDate value={tailoredCv.createdAt} />,
              language: languages(tailoredCv.language).toLowerCase(),
            })
          : t("none")}
        {tailoredCv?.edited && ` ${t("edited")}`}
      </p>
      <Button asChild variant={tailoredCv ? "outline" : "default"} size="sm">
        <Link href={`/jobs/${jobId}/cv`}>
          <FileText aria-hidden />
          {tailoredCv ? t("open") : t("create")}
        </Link>
      </Button>
    </div>
  );
}
