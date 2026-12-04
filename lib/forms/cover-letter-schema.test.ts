import { describe, expect, it } from "vitest";
import type { CoverLetterContent } from "@/lib/api/types";
import { coverLetterFormSchema, fromCoverLetterForm, toCoverLetterForm } from "./cover-letter-schema";

const m = {
  required: "required",
  email: "email",
  tooLong: (max: number) => `tooLong:${max}`,
  passwordsDontMatch: "passwordsDontMatch",
  samePassword: "samePassword",
  url: "url",
  paragraphs: (min: number, max: number) => `paragraphs:${min}-${max}`,
};

const content: CoverLetterContent = {
  sender: {
    name: "Ada Lovelace",
    location: null,
    email: "ada@example.com",
    phone: null,
    links: [{ label: "GitHub", url: "https://github.com/example" }],
  },
  greeting: "Dear Laura,",
  paragraphs: ["First paragraph.", "Second paragraph."],
  closing: "Best regards,",
};

const errorsOf = (values: unknown) =>
  coverLetterFormSchema(m)
    .safeParse(values)
    .error?.issues.map((issue) => issue.message) ?? [];

describe("the cover letter form", () => {
  it("round-trips a letter, empty details as null and text trimmed", () => {
    const form = toCoverLetterForm(content);
    expect(form).toMatchObject({
      location: "",
      phone: "",
      paragraphs: [{ text: "First paragraph." }, { text: "Second paragraph." }],
    });
    expect(fromCoverLetterForm(form)).toEqual(content);
    expect(fromCoverLetterForm({ ...form, greeting: "  Hi,  ", phone: "   " })).toMatchObject({
      greeting: "Hi,",
      sender: { phone: null },
    });
  });

  it("holds the API's limits", () => {
    const form = toCoverLetterForm(content);
    expect(errorsOf(form)).toEqual([]);
    expect(errorsOf({ ...form, greeting: " " })).toEqual(["required"]);
    expect(errorsOf({ ...form, paragraphs: [{ text: "Only one." }] })).toEqual(["paragraphs:2-5"]);
    expect(errorsOf({ ...form, paragraphs: Array.from({ length: 6 }, () => ({ text: "A paragraph." })) })).toEqual([
      "paragraphs:2-5",
    ]);
    expect(errorsOf({ ...form, paragraphs: [{ text: "x".repeat(1201) }, { text: "Ok." }] })).toEqual(["tooLong:1200"]);
    expect(errorsOf({ ...form, links: [{ label: "Site", url: "javascript:alert(1)" }] })).toEqual(["url"]);
  });
});
