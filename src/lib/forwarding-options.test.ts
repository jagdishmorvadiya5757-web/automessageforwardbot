import { describe, expect, it } from "vitest";
import { forwardingOptions } from "./forwarding-options";
describe("forwarding options", () => {
  it("keeps old rules unchanged", () => expect(forwardingOptions({})).toEqual({clone_mode:false, regex_cleaner:false, regex_replacement:""}));
  it("accepts optional replacement username", () => expect(forwardingOptions({clone_mode:true,regex_cleaner:true,regex_replacement:" @MyChannel "})).toEqual({clone_mode:true,regex_cleaner:true,regex_replacement:"@MyChannel"}));
  it("rejects invalid username", () => expect(() => forwardingOptions({regex_replacement:"https://bad.example"})).toThrow("Telegram username"));
  it("rejects non-boolean options", () => expect(() => forwardingOptions({clone_mode:"false" as unknown as boolean})).toThrow("Invalid clone"));
});
