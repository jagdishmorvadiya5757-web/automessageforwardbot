import { describe, expect, it } from "vitest";
import { matchesUserSearch } from "./admin-search";

const user = { name: "Jagdish Morvadiya", phone: "919274126698", publicId: "FF-7K3Q9X2M" };

describe("admin user search", () => {
  it("finds a user by name", () => {
    expect(matchesUserSearch(user, "jagdish")).toBe(true);
    expect(matchesUserSearch(user, "ramesh")).toBe(false);
  });
  it("finds a user by phone number, however it is typed", () => {
    expect(matchesUserSearch(user, "+91 92741 26698")).toBe(true);
    expect(matchesUserSearch(user, "26698")).toBe(true);
    expect(matchesUserSearch(user, "55555")).toBe(false);
  });
  it("finds a user by public account ID", () => {
    expect(matchesUserSearch(user, "ff-7k3q9x2m")).toBe(true);
    expect(matchesUserSearch(user, "7K3Q")).toBe(true);
    expect(matchesUserSearch(user, "FF-AAAAAAAA")).toBe(false);
  });
  it("shows everyone when the search is empty", () => {
    expect(matchesUserSearch({ name: null, phone: null, publicId: null }, "  ")).toBe(true);
  });
});
