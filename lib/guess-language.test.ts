import { describe, expect, it } from "vitest";
import { guessLanguage } from "./guess-language";

describe("guessLanguage", () => {
  it("tells a posting in English from one in Spanish", () => {
    expect(
      guessLanguage("We are hiring a Senior Engineer with 5+ years of experience in TypeScript and our cloud."),
    ).toBe("en");
    expect(
      guessLanguage("Buscamos una persona con experiencia en TypeScript y más de 5 años en el desarrollo de APIs."),
    ).toBe("es");
  });

  it("is not fooled by English technology names in a Spanish posting", () => {
    expect(guessLanguage("Requisitos: React, Node.js, GraphQL y Kubernetes en la nube de AWS para el equipo.")).toBe(
      "es",
    );
  });

  it("says English when it cannot tell", () => {
    expect(guessLanguage("")).toBe("en");
    expect(guessLanguage("TypeScript, React, Kubernetes")).toBe("en");
  });
});
