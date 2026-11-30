import { describe, expect, it } from "vitest";
import { cvFormSchema, MAX_CV_LENGTH } from "./cv-schema";

const m = {
  required: "required",
  email: "email",
  tooLong: (max: number) => `tooLong:${max}`,
  passwordsDontMatch: "passwordsDontMatch",
  samePassword: "samePassword",
};

describe("cvFormSchema", () => {
  it("takes a CV up to the API's limit, without the spaces around it", () => {
    expect(cvFormSchema(m).parse({ content: "  Ada Lovelace\nFullstack Engineer \n" })).toEqual({
      content: "Ada Lovelace\nFullstack Engineer",
    });
    expect(cvFormSchema(m).safeParse({ content: "x".repeat(MAX_CV_LENGTH) }).success).toBe(true);
  });

  it("says when it is too long", () => {
    const result = cvFormSchema(m).safeParse({ content: "x".repeat(MAX_CV_LENGTH + 1) });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([`tooLong:${MAX_CV_LENGTH}`]);
  });

  it("allows an empty CV, which clears it", () => {
    expect(cvFormSchema(m).parse({ content: "   " })).toEqual({ content: "" });
  });
});
