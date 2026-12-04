import { z } from "zod";
import type { CoverLetterContent } from "@/lib/api/types";
import type { ValidationMessages } from "./auth-schemas";

/** The messages the cover letter's form adds to the shared ones. */
export type CoverLetterValidationMessages = ValidationMessages & {
  url: string;
  paragraphs: (min: number, max: number) => string;
};

/** How many paragraphs a letter holds, as the API allows. */
export const PARAGRAPHS = { min: 2, max: 5 } as const;

// The same limits as the API's schema (kairo-api src/cover-letters/cover-letter-content.schema.ts); the API decides.
const required = (m: ValidationMessages, max: number) => z.string().trim().min(1, m.required).max(max, m.tooLong(max));
const optional = (m: ValidationMessages, max: number) => z.string().trim().max(max, m.tooLong(max));

/**
 * The whole letter as its edit form holds it (API decision 070): text everywhere, "" for an empty detail, and each
 * paragraph as `{ text }`, as React Hook Form's lists need.
 */
export function coverLetterFormSchema(m: CoverLetterValidationMessages) {
  return z.object({
    name: required(m, 100),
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
    greeting: required(m, 150),
    paragraphs: z
      .array(z.object({ text: required(m, 1200) }))
      .min(PARAGRAPHS.min, m.paragraphs(PARAGRAPHS.min, PARAGRAPHS.max))
      .max(PARAGRAPHS.max, m.paragraphs(PARAGRAPHS.min, PARAGRAPHS.max)),
    closing: required(m, 100),
  });
}
export type CoverLetterFormValues = z.input<ReturnType<typeof coverLetterFormSchema>>;

export function toCoverLetterForm({
  sender,
  greeting,
  paragraphs,
  closing,
}: CoverLetterContent): CoverLetterFormValues {
  return {
    name: sender.name,
    location: sender.location ?? "",
    email: sender.email ?? "",
    phone: sender.phone ?? "",
    links: sender.links.map((link) => ({ ...link })),
    greeting,
    paragraphs: paragraphs.map((text) => ({ text })),
    closing,
  };
}

export function fromCoverLetterForm(values: CoverLetterFormValues): CoverLetterContent {
  const toNullable = (value: string) => (value.trim() === "" ? null : value.trim());
  return {
    sender: {
      name: values.name.trim(),
      location: toNullable(values.location),
      email: toNullable(values.email),
      phone: toNullable(values.phone),
      links: values.links.map((link) => ({ label: link.label.trim(), url: link.url.trim() })),
    },
    greeting: values.greeting.trim(),
    paragraphs: values.paragraphs.map(({ text }) => text.trim()),
    closing: values.closing.trim(),
  };
}
