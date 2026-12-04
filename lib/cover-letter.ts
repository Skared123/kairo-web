import type { CoverLetterContent } from "./api/types";
import { guessLanguage } from "./guess-language";

export type LetterLanguage = "es" | "en";

/** The most a note may hold, as the API allows (API decision 068). */
export const NOTE_MAX = 1000;

/**
 * The language proposed for a job's letter (API decision 054): the letter's own once there is one, else the tailored
 * CV's, so both go out in the same language, else the posting's, guessed from its description.
 */
export function proposedLanguage({
  letter,
  tailoredCv,
  description,
}: {
  letter: LetterLanguage | null;
  tailoredCv: LetterLanguage | null;
  description: string;
}): LetterLanguage {
  return letter ?? tailoredCv ?? guessLanguage(description);
}

/**
 * The letter as plain text, for a form's cover letter field (API decision 069): the greeting, the paragraphs, the
 * closing and the name, a blank line between parts. The sender's details stay out: forms ask for them apart.
 */
export function letterText({ sender, greeting, paragraphs, closing }: CoverLetterContent): string {
  return [greeting, ...paragraphs, `${closing}\n${sender.name}`].join("\n\n");
}

/** Words that belong to the letter, in its own language rather than the page's, as the tailored CV's headings do. */
const LETTER_WORDS: Record<LetterLanguage, { coverLetter: string }> = {
  es: { coverLetter: "Carta de presentación" },
  en: { coverLetter: "Cover letter" },
};

/** The name browsers suggest for the PDF, such as "Ada Lovelace - Cover letter - Initech" (API decision 069). */
export function pdfFileName(name: string, company: string, language: LetterLanguage): string {
  return `${name} - ${LETTER_WORDS[language].coverLetter} - ${company}`;
}

/** The day at the top of the letter, written out in its language: "3 de diciembre de 2026", "December 3, 2026". */
export function letterDate(day: Date, language: LetterLanguage): string {
  return new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(day);
}
