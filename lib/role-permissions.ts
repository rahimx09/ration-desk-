import type { AppRole } from "./authz-store";

export const CAPABILITIES = [
  "register_family",
  "view_stock",
  "add_stock",
  "distribute",
  "review_cases",
  "view_reports",
  "manage_staff_accounts",
  "link_family_account",
  "family_self_service",
  "change_password",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

const roleCapabilities: Record<AppRole, ReadonlySet<Capability>> = {
  volunteer: new Set(["register_family", "view_stock", "add_stock", "distribute", "change_password"]),
  supervisor: new Set([
    "register_family",
    "view_stock",
    "add_stock",
    "distribute",
    "review_cases",
    "view_reports",
    "link_family_account",
    "change_password",
  ]),
  management: new Set([
    "register_family",
    "view_stock",
    "add_stock",
    "distribute",
    "review_cases",
    "view_reports",
    "manage_staff_accounts",
    "link_family_account",
    "change_password",
  ]),
  family: new Set(["family_self_service", "change_password"]),
};

export function roleHasCapability(role: AppRole, capability: Capability): boolean {
  return roleCapabilities[role].has(capability);
}
