const DAY = 86400000,
  BANGKOK_OFFSET = 7 * 3600000;
export const PAYOUT_SCHEDULE = Object.freeze({
  version: 1,
  frequency: 'weekly',
  timezone: 'Asia/Bangkok',
  cutoffWeekday: 0,
  cutoffTime: '23:59:59.999',
  plannedPayoutWeekday: 3,
  reviewHours: 48,
  holidayHandling: 'next_business_day_subject_to_provider',
  projected: true,
  settlementEnabled: false,
});

// Calendar dates use Bangkok time regardless of the server's local timezone.
// This calculates a proposed round, never payment eligibility or a bank instruction.
export function weeklyPayoutProjection(completedAt) {
  if (
    !Number.isSafeInteger(completedAt) ||
    completedAt < 0 ||
    !Number.isFinite(new Date(completedAt + 9 * DAY).getTime())
  )
    throw new RangeError('Invalid completion timestamp');
  const payoutEligibleAt = completedAt + PAYOUT_SCHEDULE.reviewHours * 3600000;
  const localDay = Math.floor((payoutEligibleAt + BANGKOK_OFFSET) / DAY);
  const weekday = new Date(localDay * DAY).getUTCDay();
  const payoutCutoffAt = (localDay + ((7 - weekday) % 7) + 1) * DAY - BANGKOK_OFFSET - 1;
  const plannedPayoutAt = payoutCutoffAt + 1 + 2 * DAY;
  return { payoutEligibleAt, payoutCutoffAt, plannedPayoutAt };
}
