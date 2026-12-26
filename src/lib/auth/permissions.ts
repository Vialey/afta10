// Who may do what to whom. Pure rules, used by every staff action on the server and tested in isolation.
//
// - There is exactly one MASTER account. It controls every account and cannot be blocked,
//   removed or changed by anyone else.
// - ADMIN accounts are staff created by the master. Each admin only has the permissions the
//   master ticks for them. Admins can act on vendors and customers, never on other admins or the master.
// - Only the master creates admins, changes admin permissions, or blocks/removes admins.
import type { AdminPermissions } from "@/db/schema";

export type Role = "master" | "admin" | "vendor" | "customer";
export type StaffAction = "block" | "unblock" | "remove" | "restore" | "approveVendor" | "rejectVendor";

export interface Actor {
  id: string;
  role: Role;
  status: "active" | "blocked" | "removed";
  permissions?: AdminPermissions | null;
}

export interface Target {
  id: string;
  role: Role;
}

export const NO_PERMISSIONS: AdminPermissions = { blockAccounts: false, removeAccounts: false, manageOperations: false };

const NEEDS: Record<StaffAction, keyof AdminPermissions> = {
  block: "blockAccounts",
  unblock: "blockAccounts",
  remove: "removeAccounts",
  restore: "removeAccounts",
  approveVendor: "manageOperations",
  rejectVendor: "manageOperations",
};

/** Returns null when allowed, otherwise the reason it is not. */
export function whyNot(actor: Actor, action: StaffAction, target: Target): string | null {
  if (actor.status !== "active") return "Your account is not active.";
  if (actor.role === "vendor" || actor.role === "customer") return "Only Afta 10 staff can manage accounts.";
  if (target.role === "master") return "The master account cannot be changed by anyone.";
  if (actor.id === target.id) return "You cannot do this to your own account.";
  if ((action === "approveVendor" || action === "rejectVendor") && target.role !== "vendor") return "Only vendors are approved or rejected.";
  if (actor.role === "master") return null;
  // actor is an admin
  if (target.role === "admin") return "Only the master account can manage staff accounts.";
  const needed = NEEDS[action];
  if (!actor.permissions?.[needed]) return "The master account hasn't given you permission to do this.";
  return null;
}

export const can = (actor: Actor, action: StaffAction, target: Target) => whyNot(actor, action, target) === null;

/** Cancelling orders from the staff order desk: the master, or staff given "Manage operations". Every staff member can look. */
export const canManageOrders = (actor: Actor) =>
  actor.status === "active" && (actor.role === "master" || (actor.role === "admin" && !!actor.permissions?.manageOperations));

/** Only the master creates staff accounts and edits their permissions. */
export const canManageStaff = (actor: Actor) => actor.role === "master" && actor.status === "active";

export const PERMISSION_LABELS: Record<keyof AdminPermissions, { label: string; help: string }> = {
  blockAccounts: { label: "Block and unblock vendors", help: "Stops a vendor signing in and hides their store until unblocked." },
  removeAccounts: { label: "Remove vendors", help: "Closes a vendor account. Sales records are kept for the books." },
  manageOperations: { label: "Manage operations", help: "Approve or reject new vendors, and cancel orders from the staff order desk." },
};
