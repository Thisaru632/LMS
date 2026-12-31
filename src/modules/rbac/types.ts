export type RoleCode =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "SUPERVISOR"
  | "MANAGEMENT"
  | "EMPLOYEE"
  | "PARTNER_COORDINATOR";

export type Permission =
  | "org:read"
  | "org:manage"
  | "registrations:read"
  | "registrations:approve"
  | "users:read"
  | "users:manage"
  | "users:roles"
  | "pii:read"
  | "delegations:read"
  | "delegations:manage"
  | "courses:read"
  | "courses:manage"
  | "reports:read"
  | "reports:export"
  | "audit:read"
  | "settings:manage";

export interface OrgScope {
  global?: boolean;
  departmentIds?: string[];
  teamIds?: string[];
  partnerGroupIds?: string[];
  batchIds?: string[];
}

export interface AuthActor {
  userId: string;
  lmsId: string;
  username: string;
  email: string;
  fullName: string;
  profilePhotoFileId?: string;
  role: RoleCode;
  permissions: Permission[];
  orgScope: OrgScope;
  sessionId: string;
  sessionVersion: number;
}

export const ROLE_DEFAULT_PERMISSIONS: Record<RoleCode, Permission[]> = {
  SUPER_ADMIN: [
    "org:read",
    "org:manage",
    "registrations:read",
    "registrations:approve",
    "users:read",
    "users:manage",
    "users:roles",
    "pii:read",
    "delegations:read",
    "delegations:manage",
    "courses:read",
    "courses:manage",
    "reports:read",
    "reports:export",
    "audit:read",
    "settings:manage",
  ],
  ADMIN: [
    "org:read",
    "org:manage",
    "registrations:read",
    "registrations:approve",
    "users:read",
    "users:manage",
    "delegations:read",
    "delegations:manage",
    "courses:read",
    "courses:manage",
    "reports:read",
    "reports:export",
  ],
  SUPERVISOR: ["org:read", "users:read", "delegations:read", "courses:read", "reports:read"],
  MANAGEMENT: ["org:read", "courses:read", "reports:read", "reports:export"],
  EMPLOYEE: ["courses:read"],
  PARTNER_COORDINATOR: ["courses:read"],
};
