import { z } from "zod";
import type { TailoredCvContent } from "@/lib/api/types";
import type { ValidationMessages } from "./auth-schemas";

/** The messages the tailored CV's forms add to the shared ones. */
export type TailoredCvValidationMessages = ValidationMessages & {
  url: string;
  tooManyLines: (max: number) => string;
  tooLongLine: (max: number) => string;
};

// The same limits as the API's schema (kairo-api src/tailored-cv/tailored-cv-content.schema.ts); the API still decides.
const required = (m: ValidationMessages, max: number) => z.string().trim().min(1, m.required).max(max, m.tooLong(max));
const optional = (m: ValidationMessages, max: number) => z.string().trim().max(max, m.tooLong(max));

/** The non-empty lines of a text, trimmed: one bullet per line. */
export function lines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** The non-empty items of a comma-separated text, trimmed. */
export function items(text: string): string[] {
  return text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/** A text area holding up to `max` lines of up to `lineMax` characters each. */
const lineList = (m: TailoredCvValidationMessages, max: number, lineMax: number) =>
  z
    .string()
    .refine((text) => lines(text).length <= max, m.tooManyLines(max))
    .refine((text) => lines(text).every((line) => line.length <= lineMax), m.tooLongLine(lineMax));

const toText = (value: string | null) => value ?? "";
const toNullable = (value: string) => (value.trim() === "" ? null : value.trim());

// Each section of the CV as its edit form holds it: text everywhere, "" for an empty field, bullets one per line and
// skills separated by commas. `fromXForm()` turns the values back into the section as the API takes it.

export function headerFormSchema(m: TailoredCvValidationMessages) {
  return z.object({
    name: required(m, 100),
    headline: optional(m, 150),
    location: optional(m, 100),
    email: optional(m, 320),
    phone: optional(m, 50),
    links: z
      .array(
        z.object({
          label: required(m, 50),
          url: z.url({ protocol: /^https?$/, error: m.url }).max(300, m.tooLong(300)),
        }),
      )
      .max(5),
  });
}
export type HeaderFormValues = z.input<ReturnType<typeof headerFormSchema>>;

export function toHeaderForm({ header }: TailoredCvContent): HeaderFormValues {
  return {
    name: header.name,
    headline: toText(header.headline),
    location: toText(header.location),
    email: toText(header.email),
    phone: toText(header.phone),
    links: header.links.map((link) => ({ ...link })),
  };
}

export function fromHeaderForm(values: HeaderFormValues): TailoredCvContent["header"] {
  return {
    name: values.name.trim(),
    headline: toNullable(values.headline),
    location: toNullable(values.location),
    email: toNullable(values.email),
    phone: toNullable(values.phone),
    links: values.links.map((link) => ({ label: link.label.trim(), url: link.url.trim() })),
  };
}

export function summaryFormSchema(m: TailoredCvValidationMessages) {
  return z.object({ summary: optional(m, 600) });
}
export type SummaryFormValues = z.input<ReturnType<typeof summaryFormSchema>>;

export function experienceFormSchema(m: TailoredCvValidationMessages) {
  return z.object({
    entries: z
      .array(
        z.object({
          organization: required(m, 150),
          location: optional(m, 100),
          role: required(m, 150),
          start: required(m, 30),
          end: optional(m, 30),
          bullets: lineList(m, 8, 300),
        }),
      )
      .max(10),
  });
}
export type ExperienceFormValues = z.input<ReturnType<typeof experienceFormSchema>>;

export function toExperienceForm({ experience }: TailoredCvContent): ExperienceFormValues {
  return {
    entries: experience.map((job) => ({
      organization: job.organization,
      location: toText(job.location),
      role: job.role,
      start: job.start,
      end: toText(job.end),
      bullets: job.bullets.join("\n"),
    })),
  };
}

export function fromExperienceForm({ entries }: ExperienceFormValues): TailoredCvContent["experience"] {
  return entries.map((job) => ({
    organization: job.organization.trim(),
    location: toNullable(job.location),
    role: job.role.trim(),
    start: job.start.trim(),
    end: toNullable(job.end),
    bullets: lines(job.bullets),
  }));
}

export function projectsFormSchema(m: TailoredCvValidationMessages) {
  return z.object({
    entries: z
      .array(z.object({ name: required(m, 150), description: optional(m, 300), bullets: lineList(m, 6, 300) }))
      .max(6),
  });
}
export type ProjectsFormValues = z.input<ReturnType<typeof projectsFormSchema>>;

export function toProjectsForm({ projects }: TailoredCvContent): ProjectsFormValues {
  return {
    entries: projects.map((project) => ({
      name: project.name,
      description: toText(project.description),
      bullets: project.bullets.join("\n"),
    })),
  };
}

export function fromProjectsForm({ entries }: ProjectsFormValues): TailoredCvContent["projects"] {
  return entries.map((project) => ({
    name: project.name.trim(),
    description: toNullable(project.description),
    bullets: lines(project.bullets),
  }));
}

export function educationFormSchema(m: TailoredCvValidationMessages) {
  return z.object({
    entries: z
      .array(
        z.object({
          institution: required(m, 150),
          location: optional(m, 100),
          degree: required(m, 200),
          start: optional(m, 30),
          end: optional(m, 30),
          details: lineList(m, 4, 300),
        }),
      )
      .max(6),
  });
}
export type EducationFormValues = z.input<ReturnType<typeof educationFormSchema>>;

export function toEducationForm({ education }: TailoredCvContent): EducationFormValues {
  return {
    entries: education.map((school) => ({
      institution: school.institution,
      location: toText(school.location),
      degree: school.degree,
      start: toText(school.start),
      end: toText(school.end),
      details: school.details.join("\n"),
    })),
  };
}

export function fromEducationForm({ entries }: EducationFormValues): TailoredCvContent["education"] {
  return entries.map((school) => ({
    institution: school.institution.trim(),
    location: toNullable(school.location),
    degree: school.degree.trim(),
    start: toNullable(school.start),
    end: toNullable(school.end),
    details: lines(school.details),
  }));
}

export function skillsFormSchema(m: TailoredCvValidationMessages) {
  return z.object({
    groups: z
      .array(
        z.object({
          label: required(m, 50),
          items: z
            .string()
            .refine((text) => items(text).length >= 1, m.required)
            .refine((text) => items(text).length <= 30, m.tooManyLines(30))
            .refine((text) => items(text).every((item) => item.length <= 60), m.tooLongLine(60)),
        }),
      )
      .max(8),
  });
}
export type SkillsFormValues = z.input<ReturnType<typeof skillsFormSchema>>;

export function toSkillsForm({ skills }: TailoredCvContent): SkillsFormValues {
  return { groups: skills.map((group) => ({ label: group.label, items: group.items.join(", ") })) };
}

export function fromSkillsForm({ groups }: SkillsFormValues): TailoredCvContent["skills"] {
  return groups.map((group) => ({ label: group.label.trim(), items: items(group.items) }));
}
