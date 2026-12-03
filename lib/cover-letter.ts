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
