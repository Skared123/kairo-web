import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TailoredCvPanel } from "@/components/tailored-cv/tailored-cv-panel";
import { Link } from "@/i18n/navigation";
import { analysisBlocker } from "@/lib/analysis";
import { getAiStatus } from "@/lib/api/analysis";
import { getCv } from "@/lib/api/cv";
import { getJob } from "@/lib/api/jobs";
import { getTailoredCv } from "@/lib/api/tailored-cv";
import { requireUser } from "@/lib/auth";
import { guessLanguage } from "@/lib/guess-language";

/** The CV tailored to one job, in the Harvard format (docs/design/v0.7-tailored-cv.md). */
export default function TailoredCvPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-6 print:max-w-none print:p-0">
      {/* The job comes from the session and the URL: request-time data. */}
      <Suspense fallback={null}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const job = await getJob(id);
  if (!job) {
    // Missing, or another user's: the API answers 404 to both, and so does this page.
    notFound();
  }
  const [tailoredCv, ai, cv, t] = await Promise.all([
    getTailoredCv(id),
    getAiStatus(),
    getCv(),
    getTranslations("TailoredCv"),
  ]);
  const blocker = analysisBlocker({
    configured: ai.configured,
    hasCv: cv.content.trim() !== "",
    hasDescription: !!job.description?.trim(),
  });

  return (
    <>
      <div className="flex flex-col gap-2 print:hidden">
        <Link href={`/jobs/${job.id}`} className="text-sm text-muted-foreground hover:underline">
          ← {job.company} · {job.title}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      </div>
      <TailoredCvPanel
        jobId={job.id}
        company={job.company}
        tailoredCv={tailoredCv}
        blocker={blocker}
        suggestedLanguage={guessLanguage(job.description ?? "")}
      />
    </>
  );
}
