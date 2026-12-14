import { describe, expect, it } from "vitest";
import { principalHasCapability, type Principal } from "../../lib/authorization";
import { roleHasCapability, type Capability } from "../../lib/role-permissions";

describe("role permissions", () => {
  const cases: Array<[string, Capability, boolean]> = [
    ["volunteer", "register_family", true],
    ["volunteer", "add_stock", true],
    ["volunteer", "distribute", true],
    ["volunteer", "review_cases", false],
    ["volunteer", "view_reports", false],
    ["volunteer", "manage_staff_accounts", false],
    ["volunteer", "link_family_account", false],
    ["supervisor", "register_family", true],
    ["supervisor", "review_cases", true],
    ["supervisor", "view_reports", true],
    ["supervisor", "link_family_account", true],
    ["supervisor", "manage_staff_accounts", false],
    ["management", "register_family", true],
    ["management", "add_stock", true],
    ["management", "distribute", true],
    ["management", "review_cases", true],
    ["management", "view_reports", true],
    ["management", "manage_staff_accounts", true],
    ["management", "link_family_account", true],
    ["family", "family_self_service", true],
    ["family", "register_family", false],
    ["family", "view_stock", false],
    ["family", "add_stock", false],
    ["family", "distribute", false],
    ["family", "review_cases", false],
    ["family", "view_reports", false],
    ["family", "manage_staff_accounts", false],
    ["family", "link_family_account", false],
  ];

  it.each(cases)("%s has capability %s: %s", (role, capability, allowed) => {
    expect(roleHasCapability(role as "volunteer" | "supervisor" | "management" | "family", capability))
      .toBe(allowed);
  });

  it("restricts temporary-password accounts to the password-change capability", () => {
    const principal: Principal = {
      userId: "fake-temporary-user",
      name: "Made-up User",
      username: "madeup_user",
      role: "management",
      familyCnic: null,
      mustChangePassword: true,
    };
    expect(principalHasCapability(principal, "change_password")).toBe(true);
    expect(principalHasCapability(principal, "manage_staff_accounts")).toBe(false);
    expect(principalHasCapability(null, "change_password")).toBe(false);
  });
});
