import { KeyRound, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { ClientDate } from "@/components/client-date";
import { Badge } from "@/components/ui/badge";
import type { AccountEvent } from "@/lib/api/types";

/** The user's password resets and changes, newest first (API decision 055). */
export function ActivityList({ events }: { events: AccountEvent[] }) {
  const t = useTranslations("AccountActivity");
  if (events.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
    );
  }
  return (
    <ul className="divide-y rounded-lg border">
      {events.map((event) => {
        const Icon = event.type === "password_reset" ? ShieldAlert : KeyRound;
        return (
          <li key={event.id} className="flex items-start gap-3 px-4 py-3">
            <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-medium">{t(`types.${event.type}`)}</span>
              <span className="text-xs text-muted-foreground">
                <ClientDate value={event.occurredAt} />
              </span>
            </div>
            {event.type === "password_reset" && event.seenAt === null && <Badge variant="outline">{t("new")}</Badge>}
          </li>
        );
      })}
    </ul>
  );
}
