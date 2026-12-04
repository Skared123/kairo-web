import { describe, expect, it } from "vitest";
import { letterDate, letterText, pdfFileName, proposedLanguage } from "./cover-letter";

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

describe("pdfFileName", () => {
  it("names the file in the letter's language", () => {
    expect(pdfFileName("Ada Lovelace", "Initech", "en")).toBe("Ada Lovelace - Cover letter - Initech");
    expect(pdfFileName("Ada Lovelace", "Initech", "es")).toBe("Ada Lovelace - Carta de presentación - Initech");
  });
});

describe("letterDate", () => {
  it("writes the day out in the letter's language", () => {
    const day = new Date(2026, 11, 3, 10);
    expect(letterDate(day, "es")).toBe("3 de diciembre de 2026");
    expect(letterDate(day, "en")).toBe("December 3, 2026");
  });
});
