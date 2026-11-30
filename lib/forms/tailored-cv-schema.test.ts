import { describe, expect, it } from "vitest";
import type { TailoredCvContent } from "@/lib/api/types";
import {
  experienceFormSchema,
  fromExperienceForm,
  fromHeaderForm,
  fromSkillsForm,
  headerFormSchema,
  items,
  lines,
  skillsFormSchema,
  toExperienceForm,
  toHeaderForm,
  toSkillsForm,
} from "./tailored-cv-schema";

const m = {
  required: "required",
  email: "email",
  tooLong: (max: number) => `tooLong:${max}`,
  passwordsDontMatch: "passwordsDontMatch",
  samePassword: "samePassword",
  url: "url",
  tooManyLines: (max: number) => `tooManyLines:${max}`,
  tooLongLine: (max: number) => `tooLongLine:${max}`,
};

const content: TailoredCvContent = {
  header: {
    name: "Ada Lovelace",
    headline: null,
    location: "Guadalajara",
    email: "ada@example.com",
    phone: null,
    links: [{ label: "GitHub", url: "https://github.com/example" }],
  },
  summary: null,
  experience: [
    {
      organization: "Acme Robotics",
      location: null,
      role: "Senior Engineer",
      start: "2022",
      end: null,
      bullets: ["Built APIs.", "Led the monorepo move."],
    },
  ],
  projects: [],
  education: [],
  skills: [{ label: "Languages", items: ["TypeScript", "Go"] }],
};

const messages = (result: { error?: { issues: { message: string }[] } }) =>
  (result.error?.issues ?? []).map((issue) => issue.message);

describe("lines and items", () => {
  it("keep the non-empty ones, trimmed", () => {
    expect(lines("  Built APIs. \n\n Led the move.\n")).toEqual(["Built APIs.", "Led the move."]);
    expect(items(" TypeScript, , Go ,")).toEqual(["TypeScript", "Go"]);
  });
});

describe("the edit forms", () => {
  it("round-trip each section through its form", () => {
    expect(fromHeaderForm(toHeaderForm(content))).toEqual(content.header);
    expect(fromExperienceForm(toExperienceForm(content))).toEqual(content.experience);
    expect(fromSkillsForm(toSkillsForm(content))).toEqual(content.skills);
  });

  it("send null for an empty field, and one bullet per line", () => {
    const form = toExperienceForm(content);
    form.entries[0].end = "  ";
    form.entries[0].bullets = "Built APIs.\n\n  Wrote tests.  ";
    expect(fromExperienceForm(form)[0]).toMatchObject({ end: null, bullets: ["Built APIs.", "Wrote tests."] });
  });

  it("keep the API's limits", () => {
    const nine = Array.from({ length: 9 }, () => "A.").join("\n");
    const tooMany = { ...toExperienceForm(content).entries[0], bullets: nine };
    expect(messages(experienceFormSchema(m).safeParse({ entries: [tooMany] }))).toEqual(["tooManyLines:8"]);
    const longLine = { ...tooMany, bullets: "x".repeat(301) };
    expect(messages(experienceFormSchema(m).safeParse({ entries: [longLine] }))).toEqual(["tooLongLine:300"]);
    const noName = { ...toHeaderForm(content), name: " " };
    expect(messages(headerFormSchema(m).safeParse(noName))).toEqual(["required"]);
  });

  it("take only http or https links", () => {
    const header = { ...toHeaderForm(content), links: [{ label: "Site", url: "javascript:alert(1)" }] };
    expect(messages(headerFormSchema(m).safeParse(header))).toEqual(["url"]);
  });

  it("need at least one skill in a group", () => {
    expect(messages(skillsFormSchema(m).safeParse({ groups: [{ label: "Tools", items: " , " }] }))).toEqual([
      "required",
    ]);
  });
});
