import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { AccountMenu } from "./account-menu";
import { MainNav, NavLinks } from "./main-nav";

/**
 * The bar on every signed-in page: the app's name, a Demo badge on the demo account (API decision 057), its sections,
 * and the account menu (decision 044).
 */
export function AppHeader() {
  return (
    <header className="flex items-center gap-2 border-b px-4 py-2 sm:gap-4 print:hidden">
      <Link href="/" className="font-semibold tracking-tight">
        Kairo
      </Link>
      {/* Reads the session, like the account menu. */}
      <Suspense fallback={null}>
        <DemoBadge />
      </Suspense>
      {/* It reads the current path, which on routes with parameters (/jobs/[id]) is request-time data. */}
      <Suspense fallback={<NavLinks current={null} />}>
        <MainNav />
      </Suspense>
      <div className="ml-auto">
        {/* Reads the session, so it streams in after the rest of the bar. */}
        <Suspense fallback={null}>
          <Account />
        </Suspense>
      </div>
    </header>
  );
}

async function Account() {
  // The header is on every signed-in page, /password included; the pages themselves enforce a forced change.
  const user = await requireUser({ allowPendingPasswordChange: true });
  return <AccountMenu name={user.name} email={user.email} isAdmin={user.role === "admin"} />;
}

/** Marks the demo account of `pnpm seed:demo`, so its fictional data is never taken for real data. */
async function DemoBadge() {
  const user = await getCurrentUser();
  if (!user?.isDemo) {
    return null;
  }
  const t = await getTranslations("AppHeader");
  return (
    <Badge
      variant="outline"
      title={t("demoHint")}
      className="border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
    >
      {t("demo")}
    </Badge>
  );
}
