import { describe, expect, it } from "vitest";
import { proposedLanguage } from "./cover-letter";

describe("proposedLanguage", () => {
  const spanish = "Buscamos una persona desarrolladora para el equipo de pagos, con experiencia en TypeScript.";
  const english = "We are hiring an engineer for the payments team, with experience in TypeScript.";

  it("keeps the letter's language, then the tailored CV's, then guesses the posting's", () => {
    expect(proposedLanguage({ letter: "es", tailoredCv: "en", description: english })).toBe("es");
    expect(proposedLanguage({ letter: null, tailoredCv: "en", description: spanish })).toBe("en");
    expect(proposedLanguage({ letter: null, tailoredCv: null, description: spanish })).toBe("es");
    expect(proposedLanguage({ letter: null, tailoredCv: null, description: english })).toBe("en");
  });
});
