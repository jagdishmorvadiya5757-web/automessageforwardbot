import { describe, expect, it } from "vitest";
import { PUBLIC_ID_RE, generatePublicId, normalizePublicId } from "./public-id";
import { isRealName, maskPhone } from "./display-name";

describe("public account ID", () => {
  it("is FF- plus 8 characters without 0, O, 1 or I", () => {
    for (let i = 0; i < 500; i++) {
      const id = generatePublicId();
      expect(id).toMatch(/^FF-[A-Z0-9]{8}$/);
      expect(id.slice(3)).not.toMatch(/[0O1I]/);
      expect(PUBLIC_ID_RE.test(id)).toBe(true);
    }
  });

  it("gives different users different IDs", () => {
    const ids = new Set(Array.from({ length: 2000 }, () => generatePublicId()));
    expect(ids.size).toBe(2000);
  });

  it("accepts an ID typed in lower case or without the prefix", () => {
    expect(normalizePublicId(" ff-7k3q9x2m ")).toBe("FF-7K3Q9X2M");
    expect(normalizePublicId("7K3Q9X2M")).toBe("FF-7K3Q9X2M");
    expect(normalizePublicId("FF-7K3Q9X0M")).toBeNull();
    expect(normalizePublicId("11111111-1111-4111-8111-111111111111")).toBeNull();
  });
});

describe("name onboarding", () => {
  it("needs a name of 2 to 40 characters", () => {
    expect(isRealName("J")).toBe(false);
    expect(isRealName("Jo")).toBe(true);
    expect(isRealName("a".repeat(40))).toBe(true);
    expect(isRealName("a".repeat(41))).toBe(false);
    expect(isRealName("")).toBe(false);
    expect(isRealName(null)).toBe(false);
  });

  it("does not count a phone number as a name", () => {
    expect(isRealName("+919274126698")).toBe(false);
    expect(isRealName("91 92741 26698")).toBe(false);
    expect(isRealName("Jagdish 2")).toBe(true);
  });
});

describe("masked phone", () => {
  it("shows +91 92••• ••698 for the owner's number", () => {
    expect(maskPhone("+919274126698")).toBe("+91 92••• ••698");
    expect(maskPhone("919274126698")).toBe("+91 92••• ••698");
  });
  it("is empty when there is no number", () => {
    expect(maskPhone(null)).toBe("");
  });
});
