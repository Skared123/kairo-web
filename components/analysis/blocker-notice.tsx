import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { AnalysisBlocker } from "@/lib/analysis";

/** What stops an AI run (an analysis or a tailored CV), and where to fix it. */
export function BlockerNotice({ blocker, jobId }: { blocker: AnalysisBlocker; jobId: string }) {
  const t = useTranslations("Ai.blockers");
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
