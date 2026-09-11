// Pure, framework-neutral application status logic.
// Shared by the server action (validation) and the client view (rendering),
// and directly unit-testable without React or "use server" constraints.

export const APPLICATION_STATUSES = [
  "sent",
  "rejected",
  "cancelled",
  "in_stages",
  "expired",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

const STATUS_SET: ReadonlySet<string> = new Set(APPLICATION_STATUSES);

export function isValidStatus(value: string): value is ApplicationStatus {
  return STATUS_SET.has(value);
}

export const STALE_THRESHOLD_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days elapsed between the submission date (YYYY-MM-DD) and `now`. */
export function daysSince(submissionDate: string, now: number = Date.now()): number {
  const sent = new Date(`${submissionDate}T00:00:00`).getTime();
  return Math.floor((now - sent) / DAY_MS);
}

/**
 * A "sent" application with no progress is stale after 30 days.
 * Any other status (rejected, cancelled, in_stages, expired) is never stale.
 */
export function isStale(
  status: ApplicationStatus,
  submissionDate: string,
  now: number = Date.now(),
): boolean {
  return status === "sent" && daysSince(submissionDate, now) > STALE_THRESHOLD_DAYS;
}
