import { Radar } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** On Today, how many new postings wait in the Radar's inbox (API decision 059). Nothing when there are none. */
export function RadarLine({ count }: { count: number }) {
  const t = useTranslations("Today.radar");
  if (count === 0) {
    return null;
  }
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border p-3 text-sm">
      <Radar className="size-4 text-muted-foreground" aria-hidden />
      <span>{t("found", { count })}</span>
      <Link href="/radar" className="font-medium underline underline-offset-4">
        {t("link")}
      </Link>
    </p>
  );
}
