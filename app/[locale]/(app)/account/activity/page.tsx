import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ActivityList } from "@/components/account-activity/activity-list";
import { Link } from "@/i18n/navigation";
import { getAccountActivity } from "@/lib/api/account-activity";
import { requireUser } from "@/lib/auth";

/** The user's password resets and changes (API decision 055), so a reset they did not ask for is noticed. */
export default async function AccountActivityPage() {
  const t = await getTranslations("AccountActivity");
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
      <p className="text-sm">
        {t.rich("hint", {
          link: (chunks) => (
            <Link href="/password" className="font-medium underline underline-offset-4">
              {chunks}
            </Link>
          ),
        })}
      </p>
      {/* The activity comes from the session: request-time data. */}
      <Suspense fallback={null}>
        <LoadedList />
      </Suspense>
    </main>
  );
}

async function LoadedList() {
  await requireUser();
  return <ActivityList events={await getAccountActivity()} />;
}
