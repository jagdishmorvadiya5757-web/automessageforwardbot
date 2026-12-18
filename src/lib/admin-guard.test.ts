import { describe, expect, it, vi } from "vitest";
import { assertAdmin } from "./admin-guard.server";

describe("admin role guard", () => {
  it("allows only a server-confirmed admin role", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await expect(assertAdmin({ userId: "owner", supabase: { rpc } })).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledWith("has_role", { _user_id: "owner", _role: "admin" });
  });
  it("rejects a normal user", async () => {
    await expect(assertAdmin({ userId: "normal", supabase: { rpc: vi.fn().mockResolvedValue({ data: false, error: null }) } })).rejects.toThrow("Admin access required");
  });
  it("fails closed when the role check errors, even if data is truthy", async () => {
    await expect(assertAdmin({ userId: "owner", supabase: { rpc: vi.fn().mockResolvedValue({ data: true, error: { message: "Unavailable" } }) } })).rejects.toThrow("Admin access required");
  });
});
