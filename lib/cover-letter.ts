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
