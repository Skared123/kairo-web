"use client";

import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ClientDate } from "@/components/client-date";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";
import type { RadarCheckSummary } from "@/lib/api/types";

/**
 * Checks the user's companies now (API decision 061), and says what the check did. One request per company, one at a
 * time, so it can take a while.
 */
export function CheckNow({ lastRunAt }: { lastRunAt: string | null }) {
  const t = useTranslations("Radar.check");
  const validation = useTranslations("Validation");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [summary, setSummary] = useState<RadarCheckSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function check() {
    setPending(true);
    setSummary(null);
    setError(null);
    try {
      const { response, data } = await browserApi.POST("/radar/check");
      if (response.status === 409) {
        setError(t("running"));
        return;
      }
      if (!data) {
        setError(validation("unexpected"));
        return;
      }
      setSummary(data);
      router.refresh();
    } catch {
      setError(validation("unexpected"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={check} disabled={pending}>
          <RefreshCw className={pending ? "animate-spin" : undefined} aria-hidden />
          {pending ? t("checking") : t("button")}
        </Button>
        <span className="text-sm text-muted-foreground">
          {lastRunAt ? t.rich("lastRun", { date: () => <ClientDate value={lastRunAt} /> }) : t("never")}
        </span>
      </div>
      {summary && (
        <p role="status" className="text-sm">
          {t("summary", { checked: summary.checked, found: summary.newPostings })}
          {summary.failed > 0 && <span className="text-destructive"> {t("failed", { failed: summary.failed })}</span>}
        </p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
