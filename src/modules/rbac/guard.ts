import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/db";
import type { AuthActor, OrgScope, Permission } from "./types";

export class AuthError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 401, code = "UNAUTHORIZED") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function hasPermission(actor: AuthActor, permission: Permission): boolean {
  if (actor.role === "SUPER_ADMIN") return true;
  return actor.permissions.includes(permission);
}

export function assertPermission(actor: AuthActor, permission: Permission): void {
  if (!hasPermission(actor, permission)) {
    throw new AuthError(
      `Forbidden: missing required permission '${permission}'.`,
      403,
      "FORBIDDEN"
    );
  }
}

export interface TargetOrgPlacement {
  userId?: string;
  departmentId?: string;
  teamId?: string;
  partnerGroupId?: string;
  batchId?: string;
}

export interface SupervisorDelegationDoc {
  _id?: ObjectId;
  fromSupervisorId: string;
  toSupervisorId: string;
  scopes: OrgScope;
  startAt: Date;
  endAt: Date;
  reason: string;
  delegatedBy: string;
  revokedAt?: Date | null;
  createdAt: Date;
}

export function scopeMatchesTarget(
  scope: OrgScope,
  target: TargetOrgPlacement
): boolean {
  if (scope.global) return true;
  if (target.departmentId && scope.departmentIds?.includes(target.departmentId)) {
    return true;
  }
  if (target.teamId && scope.teamIds?.includes(target.teamId)) {
    return true;
  }
  if (
    target.partnerGroupId &&
    scope.partnerGroupIds?.includes(target.partnerGroupId)
  ) {
    return true;
  }
  if (target.batchId && scope.batchIds?.includes(target.batchId)) {
    return true;
  }
  return false;
}

/**
 * Evaluates whether an actor can access a target learner/record within their
 * own organizational scope OR an active, non-expired, non-revoked delegation.
 */
export async function canAccessScopedTarget(
  actor: AuthActor,
  target: TargetOrgPlacement,
  now = new Date()
): Promise<{ allowed: boolean; delegationId?: string }> {
  if (actor.role === "SUPER_ADMIN" || actor.orgScope.global) {
    return { allowed: true };
  }
  if (target.userId && target.userId === actor.userId) {
    return { allowed: true };
  }
  if (scopeMatchesTarget(actor.orgScope, target)) {
    return { allowed: true };
  }

  // Check active temporary supervisor delegations
  if (actor.role === "SUPERVISOR") {
    const col = await getCollection<SupervisorDelegationDoc>("supervisorDelegations");
    const activeDelegations = await col
      .find({
        toSupervisorId: actor.userId,
        startAt: { $lte: now },
        endAt: { $gte: now },
        $or: [{ revokedAt: null }, { revokedAt: { $exists: false } }],
      })
      .toArray();

    for (const del of activeDelegations) {
      if (scopeMatchesTarget(del.scopes, target)) {
        return { allowed: true, delegationId: del._id?.toHexString() };
      }
    }
  }

  return { allowed: false };
}

export async function assertScopedAccess(
  actor: AuthActor,
  target: TargetOrgPlacement
): Promise<{ delegationId?: string }> {
  const result = await canAccessScopedTarget(actor, target);
  if (!result.allowed) {
    throw new AuthError(
      "Forbidden: target record is outside your authorized organizational scope.",
      403,
      "OUT_OF_SCOPE"
    );
  }
  return { delegationId: result.delegationId };
}
