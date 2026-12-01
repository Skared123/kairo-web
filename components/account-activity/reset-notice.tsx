"use client";

import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ClientDate } from "@/components/client-date";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { browserApi } from "@/lib/api/browser";
import type { AccountEvent } from "@/lib/api/types";

/**
 * On Today, while there are resets by the admin the user has not dismissed (API decision 055). Got it hides the
 * notice; the resets stay on the Account activity page.
 */
export function ResetNotice({ resets }: { resets: AccountEvent[] }) {
  const t = useTranslations("AccountActivity.notice");
  const validation = useTranslations("Validation");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (resets.length === 0) {
    return null;
  }
  // Newest first, as the API lists them.
  const latest = resets[0];

  async function dismiss() {
    setPending(true);
    setError(null);
    try {
      const { response } = await browserApi.POST("/account/activity/seen");
      if (!response.ok) {
        setError(validation("unexpected"));
        return;
      }
      router.refresh();
    } catch {
      setError(validation("unexpected"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div role="note" className="flex items-start gap-3 rounded-lg border border-amber-500/50 bg-amber-500/10 p-4">
      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-sm font-medium">
          {t.rich("message", { count: resets.length, date: () => <ClientDate value={latest.occurredAt} /> })}
        </p>
        <p className="text-sm text-muted-foreground">{t("hint")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="outline" onClick={dismiss} disabled={pending}>
            {t("gotIt")}
          </Button>
          <Link href="/account/activity" className="text-sm font-medium underline underline-offset-4">
            {t("seeActivity")}
          </Link>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}
