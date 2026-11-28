// lib/auth/authorize.ts

import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { PermissionService } from "@/lib/services/auth/permission.service";
import type { PermissionCode, PermissionScope } from "@/types/rbac";

export interface AuthContext {
  userId: string;
  companyId: string;
  scope: PermissionScope;
  isAdmin: boolean;
}

export type AuthorizeResult =
  | { ok: true; ctx: AuthContext }
  | { ok: false; response: NextResponse };

function deny(status: 401 | 403, error: string): AuthorizeResult {
  return { ok: false, response: NextResponse.json({ error }, { status }) };
}

export async function authorize(
  permission: PermissionCode,
): Promise<AuthorizeResult> {
  const session = await getServerSession(authOptions);

  const userId = session?.user?.id;
  const companyId = session?.user?.company_id;

  if (!userId || !companyId) {
    return deny(401, "Unauthorized");
  }

  const access = await PermissionService.getUserAccess(userId, companyId);

  if (!access) {
    return deny(401, "Unauthorized");
  }

  if (access.isAdmin) {
    return {
      ok: true,
      ctx: { userId, companyId, scope: "company", isAdmin: true },
    };
  }

  const scope = access.permissions.get(permission);

  if (!scope) {
    return deny(403, "You do not have permission to do this");
  }

  return { ok: true, ctx: { userId, companyId, scope, isAdmin: false } };
}

export async function can(permission: PermissionCode): Promise<boolean> {
  const result = await authorize(permission);

  return result.ok;
}
