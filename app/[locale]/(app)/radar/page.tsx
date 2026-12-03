import { getTranslations } from "next-intl/server";
import { Suspense, useId, type ReactNode } from "react";
import { AddSourceForm } from "@/components/radar/add-source-form";
import { CheckNow } from "@/components/radar/check-now";
import { FilterForm } from "@/components/radar/filter-form";
import { Inbox } from "@/components/radar/inbox";
import { SourceList } from "@/components/radar/source-list";
import { getRadarInbox, getRadarSettings, getRadarSources } from "@/lib/api/radar";
import { requireUser } from "@/lib/auth";

/**
 * The Radar (docs/design/v0.8-radar.md): its inbox of new postings and Check now, the companies it watches on their
 * public job boards, and the filter for what reaches the inbox.
 */
export default async function RadarPage() {
  const t = await getTranslations("Radar");
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
      {/* The inbox, the companies and the filter come from the session: request-time data. */}
      <Suspense fallback={null}>
        <LoadedRadar />
      </Suspense>
    </main>
  );
}

async function LoadedRadar() {
  await requireUser();
  const [t, sources, settings, postings] = await Promise.all([
    getTranslations("Radar"),
    getRadarSources(),
    getRadarSettings(),
    getRadarInbox(),
  ]);
  return (
    <>
      <Section title={t("inbox.title")} description={t("inbox.description")}>
        <CheckNow lastRunAt={settings.lastRunAt} />
        <Inbox postings={postings} hasSources={sources.length > 0} />
      </Section>
      <Section title={t("companies.title")} description={t("companies.description")}>
        <AddSourceForm />
        <SourceList sources={sources} />
        <p className="text-xs text-muted-foreground">{t("companies.privacy")}</p>
      </Section>
      <Section title={t("filter.title")} description={t("filter.description")}>
        <FilterForm settings={settings} />
      </Section>
    </>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}
