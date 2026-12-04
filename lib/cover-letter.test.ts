import { describe, expect, it } from "vitest";
import { letterText, proposedLanguage } from "./cover-letter";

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

describe("letterText", () => {
  it("is the greeting, the paragraphs, the closing and the name, without the sender's details", () => {
    const text = letterText({
      sender: { name: "Ada Lovelace", location: "Guadalajara", email: "ada@example.com", phone: null, links: [] },
      greeting: "Dear Laura,",
      paragraphs: ["First.", "Second."],
      closing: "Best regards,",
    });
    expect(text).toBe("Dear Laura,\n\nFirst.\n\nSecond.\n\nBest regards,\nAda Lovelace");
    expect(text).not.toContain("ada@example.com");
  });
});
