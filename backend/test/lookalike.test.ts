import { describe, it, expect } from "vitest";
import { skeleton, looksLike, findImitated, distance } from "../src/lookalike.js";

describe("skeleton", () => {
  it("folds the usual tricks", () => {
    for (const fake of ["iegitname", "1egitname", "legitname0", "legitname123", "legitnamesupport", "officiallegitname",
      "leggitname", "legltname", "iegitnameadmin", "reallegitname"]) {
      expect(skeleton(fake), fake).toBe(skeleton("legitname"));
    }
    expect(skeleton("rnaria")).toBe(skeleton("maria"));
  });
});

describe("looksLike", () => {
  it("catches lookalikes of a verified name", () => {
    for (const fake of ["iegitname", "legitname0", "legitnamesupport", "legitnane", "legitnam", "legitnamee"]) {
      expect(looksLike(fake, "legitname"), fake).toBe(true);
    }
  });
  it("does not flag the name itself or unrelated names", () => {
    for (const ok of ["legitname", "legacy", "bob", "gitname", "namelegit", "alice"]) {
      expect(looksLike(ok, "legitname"), ok).toBe(false);
    }
  });
  it("is strict for short names", () => {
    expect(looksLike("b0b", "bob")).toBe(true);
    expect(looksLike("bobsupport", "bob")).toBe(true);
    expect(looksLike("rob", "bob")).toBe(false);
    expect(looksLike("bod", "bob")).toBe(false);
  });
  it("findImitated", () => {
    expect(findImitated("gangfun0", ["legitname", "gangfun"])).toBe("gangfun");
    expect(findImitated("hello", ["legitname", "gangfun"])).toBeNull();
  });
  it("distance", () => {
    expect(distance("kitten", "sitting", 5)).toBe(3);
    expect(distance("abc", "abc")).toBe(0);
  });
});
