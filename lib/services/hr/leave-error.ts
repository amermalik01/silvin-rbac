// lib/services/hr/leave-error.ts

export class LeaveError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
  }
}
