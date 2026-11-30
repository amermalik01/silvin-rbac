// app/api/setup/users/errors.ts

import { NextResponse } from "next/server";

import type { UserWriteResult } from "@/lib/services/auth/user.service";

type FailedReason = Extract<UserWriteResult, { ok: false }>["reason"];

const USER_ERRORS: Record<FailedReason, { error: string; status: number }> = {
  not_found: { error: "User not found", status: 404 },
  email_taken: { error: "This email is already used by another user", status: 409 },
  employee_not_found: { error: "Employee not found", status: 404 },
  employee_taken: { error: "This employee already has a login", status: 409 },
  self_disable: { error: "You cannot turn off your own sign-in", status: 409 },
};

export function userErrorResponse(reason: FailedReason) {
  const { error, status } = USER_ERRORS[reason];

  return NextResponse.json({ error }, { status });
}
