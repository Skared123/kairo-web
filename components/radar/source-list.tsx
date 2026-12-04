import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { ClientDate } from "@/components/client-date";
import type { RadarSource } from "@/lib/api/types";
import { PROVIDER_NAMES } from "@/lib/radar";
import { cn } from "@/lib/utils";
import { RemoveSourceButton, RenameSourceDialog } from "./source-actions";

/** The companies the Radar watches, each with its board, its last check and what went wrong, if anything. */
export function SourceList({ sources }: { sources: RadarSource[] }) {
  const t = useTranslations("Radar.companies");
  if (sources.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
    );
  }
  return (
    <ul className="divide-y rounded-lg border" aria-label={t("title")}>
      {sources.map((source) => (
        <li key={source.id} className="flex items-start gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate font-medium">{source.company}</span>
            <a
              href={source.careersUrl}
              target="_blank"
              rel="noreferrer"
              className={cn(
                "inline-flex w-fit items-center gap-1 text-xs text-muted-foreground",
                "hover:text-foreground hover:underline",
              )}
            >
              {PROVIDER_NAMES[source.provider]} · {source.board}
              <ExternalLink className="size-3" aria-hidden />
            </a>
            <span className="text-xs text-muted-foreground">
              {source.lastCheckedAt
                ? t.rich("checkedAt", { date: () => <ClientDate value={source.lastCheckedAt!} /> })
                : t("neverChecked")}
            </span>
            {source.lastError && <span className="text-xs text-destructive">{t(`lastError.${source.lastError}`)}</span>}
          </div>
          <div className="flex shrink-0 gap-1">
            <RenameSourceDialog source={source} />
            <RemoveSourceButton source={source} />
          </div>
        </li>
      ))}
    </ul>
  );
}
