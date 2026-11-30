import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { getCv } from "@/lib/api/cv";
import { requireUser } from "@/lib/auth";
import { CvForm } from "./cv-form";

/** The user's CV as text (API decision 045), which the AI analysis compares with each posting. */
export default async function CvPage() {
  const t = await getTranslations("Cv");
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
      {/* The CV comes from the session: request-time data. */}
      <Suspense fallback={null}>
        <LoadedForm />
      </Suspense>
    </main>
  );
}

async function LoadedForm() {
  await requireUser();
  return <CvForm cv={await getCv()} />;
}
