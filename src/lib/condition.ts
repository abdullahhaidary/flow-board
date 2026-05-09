/** Penalties and bonuses are capped so a single dimension cannot dominate the score. */

export const OVERDUE_PENALTY_PER_TASK = 3;
export const OVERDUE_PENALTY_CAP = 30;

export const STALE_DAYS_THRESHOLD = 14;
export const STALE_PENALTY_PER_TASK = 1;
export const STALE_PENALTY_CAP = 15;

export const DUE_SOON_DAYS = 3;
export const DUE_SOON_PENALTY_PER_TASK = 1;
export const DUE_SOON_PENALTY_CAP = 10;

export const DONE_LAST7_BONUS_PER_TASK = 1;
export const DONE_LAST7_BONUS_CAP = 10;

export const TIER_GREEN_MIN = 80;
export const TIER_AMBER_MIN = 50;

export type ConditionTier =
  | Readonly<{
      readonly kind: "green";
      readonly label: "Green";
    }>
  | Readonly<{
      readonly kind: "amber";
      readonly label: "Amber";
    }>
  | Readonly<{
      readonly kind: "red";
      readonly label: "Red";
    }>;

export function tierFromScore(score: number): ConditionTier {
  if (score >= TIER_GREEN_MIN) {
    return { kind: "green", label: "Green" };
  }
  if (score >= TIER_AMBER_MIN) {
    return { kind: "amber", label: "Amber" };
  }
  return { kind: "red", label: "Red" };
}

export function computeConditionScore(input: {
  readonly overdueCount: number;
  readonly staleCount: number;
  readonly dueSoonNotStartedCount: number;
  readonly doneLast7Count: number;
}): number {
  let s = 100;
  s -= Math.min(
    input.overdueCount * OVERDUE_PENALTY_PER_TASK,
    OVERDUE_PENALTY_CAP,
  );
  s -= Math.min(
    input.staleCount * STALE_PENALTY_PER_TASK,
    STALE_PENALTY_CAP,
  );
  s -= Math.min(
    input.dueSoonNotStartedCount * DUE_SOON_PENALTY_PER_TASK,
    DUE_SOON_PENALTY_CAP,
  );
  s += Math.min(
    input.doneLast7Count * DONE_LAST7_BONUS_PER_TASK,
    DONE_LAST7_BONUS_CAP,
  );
  return Math.round(Math.max(0, Math.min(100, s)));
}
