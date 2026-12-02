import type { ReactNode } from "react";
import type { TailoredCv } from "@/lib/api/types";
import { dateRange, displayUrl, HARVARD_LABELS } from "@/lib/harvard-labels";
import { cn } from "@/lib/utils";

/**
 * A tailored CV in the Harvard layout (API decision 053): a centered header, then sections under ruled headings, in a
 * serif font, black on white like paper whatever the theme. The headings follow the CV's language, not the page's.
 * Everything is the model's or the user's text, shown as text; links are only ever http or https (the API checks).
 */
export function HarvardCv({ cv, actions }: { cv: Pick<TailoredCv, "content" | "language">; actions?: SectionActions }) {
  const { header, summary, experience, projects, education, skills } = cv.content;
  const labels = HARVARD_LABELS[cv.language];
  const contact = [header.location, header.email, header.phone].filter((part): part is string => !!part);
  const contactLine: { key: string; node: ReactNode }[] = [
    ...contact.map((part) => ({ key: part, node: part })),
    ...header.links.map((link) => ({
      key: link.url,
      node: (
        <a href={link.url} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
          {displayUrl(link.url)}
        </a>
      ),
    })),
  ];

  return (
    <article
      lang={cv.language}
      className={cn(
        "mx-auto flex w-full max-w-[8.5in] flex-col gap-4 bg-white px-10 py-9",
        "font-serif text-[13px] leading-snug text-black shadow-sm ring-1 ring-black/10",
        // On paper, the page's margins come from @page (globals.css): no frame, no padding of its own.
        "print:max-w-none print:p-0 print:shadow-none print:ring-0",
      )}
    >
      <header className="flex flex-col items-center gap-1 text-center">
        <h2 className="text-2xl font-bold tracking-wide">{header.name}</h2>
        {header.headline && <p className="text-sm">{header.headline}</p>}
        {contactLine.length > 0 && (
          <p className="flex flex-wrap justify-center gap-x-2">
            {contactLine.map(({ key, node }, index) => (
              <ContactPart key={key} last={index === contactLine.length - 1}>
                {node}
              </ContactPart>
            ))}
          </p>
        )}
        {actions?.header}
      </header>

      {summary && (
        <Section title={labels.summary} action={actions?.summary}>
          <p>{summary}</p>
        </Section>
      )}

      {experience.length > 0 && (
        <Section title={labels.experience} action={actions?.experience}>
          {experience.map((job, index) => (
            <Entry
              key={`${index}-${job.organization}`}
              title={job.organization}
              place={job.location}
              subtitle={job.role}
              dates={dateRange(job.start, job.end, labels.present, true)}
              bullets={job.bullets}
            />
          ))}
        </Section>
      )}

      {projects.length > 0 && (
        <Section title={labels.projects} action={actions?.projects}>
          {projects.map((project, index) => (
            <div key={`${index}-${project.name}`} className="flex flex-col gap-0.5">
              <p>
                <span className="font-bold">{project.name}</span>
                {project.description && <span>. {project.description}</span>}
              </p>
              <Bullets items={project.bullets} />
            </div>
          ))}
        </Section>
      )}

      {education.length > 0 && (
        <Section title={labels.education} action={actions?.education}>
          {education.map((school, index) => (
            <Entry
              key={`${index}-${school.institution}`}
              title={school.institution}
              place={school.location}
              subtitle={school.degree}
              dates={dateRange(school.start, school.end, labels.present, false)}
              bullets={school.details}
            />
          ))}
        </Section>
      )}

      {skills.length > 0 && (
        <Section title={labels.skills} action={actions?.skills}>
          <ul className="flex flex-col gap-0.5">
            {skills.map((group, index) => (
              <li key={`${index}-${group.label}`}>
                <span className="font-bold">{group.label}:</span> {group.items.join(", ")}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </article>
  );
}

/** Something to show beside a section's heading, such as its Edit button (decision 052). Hidden in print. */
export type SectionActions = Partial<
  Record<"header" | "summary" | "experience" | "projects" | "education" | "skills", ReactNode>
>;

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <div className="flex items-end justify-between gap-2 border-b border-black pb-0.5">
        <h3 className="text-[13px] font-bold uppercase tracking-wider">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A role or a school: the name and place on one line, the title and dates on the next, then the bullets. */
function Entry({
  title,
  place,
  subtitle,
  dates,
  bullets,
}: {
  title: string;
  place: string | null;
  subtitle: string;
  dates: string;
  bullets: string[];
}) {
  return (
    <div className="flex flex-col gap-0.5 break-inside-avoid">
      <p className="flex justify-between gap-4">
        <span className="font-bold">{title}</span>
        {place && <span>{place}</span>}
      </p>
      <p className="flex justify-between gap-4">
        <span className="italic">{subtitle}</span>
        {dates && <span className="shrink-0">{dates}</span>}
      </p>
      <Bullets items={bullets} />
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  if (items.length === 0) {
    return null;
  }
  return (
    <ul className="list-disc pl-5">
      {items.map((item, index) => (
        <li key={`${index}-${item}`}>{item}</li>
      ))}
    </ul>
  );
}

/**
 * One part of the contact line, with a dot after every part but the last. The dot belongs to the part before it,
 * held to its last word by a no-break space, so a wrapped line starts with the next part, never with a dot.
 */
function ContactPart({ last, children }: { last: boolean; children: ReactNode }) {
  return (
    <span>
      {children}
      {!last && <span aria-hidden>{"\u00a0·"}</span>}
    </span>
  );
}
