import { z } from "zod";
import type { ValidationMessages } from "./auth-schemas";

/** The API's limit (kairo-api src/cv/cv.schemas.ts); the API still decides. */
export const MAX_CV_LENGTH = 50_000;

/** The CV form: one text field. Empty is allowed: saving it clears the CV. */
export function cvFormSchema(m: ValidationMessages) {
  return z.object({
    content: z.string().trim().max(MAX_CV_LENGTH, m.tooLong(MAX_CV_LENGTH)),
  });
}

export type CvFormValues = z.input<ReturnType<typeof cvFormSchema>>;
