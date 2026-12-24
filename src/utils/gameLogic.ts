import { Contribution, GroupData, LootMilestone } from '../types';

export const AP_TILES: number[] = Array.from({ length: 31 }, (_, i) => (i + 1) * 2);
export const PERSONAL_TARGET = 992; // 2 + 4 + 6 + ... + 62 = 992
export const CURRENCY = '₹';

export const MILESTONES: LootMilestone[] = [
  {
    id: 'day10',
    title: 'Warm-Up Complete',
    subtitle: '10 approved days (110+ INR)',
    requiredTiles: 10,
    requiredAmount: 110,
    rewardBadge: '🔥 Warm-Up Complete',
    rewardPerk: 'Unlocks Mint Ledger Theme',
    unlockedTheme: 'mint',
  },
  {
    id: 'day20',
    title: 'Halfway Hero',
    subtitle: '20 approved days (420+ INR)',
    requiredTiles: 20,
    requiredAmount: 420,
    rewardBadge: '🛡️ Halfway Hero',
    rewardPerk: 'Unlocks Peach Sunset Theme + Coffee Treat Pool Perk',
    unlockedTheme: 'peach',
  },
  {
    id: 'day31',
    title: 'AP Master',
    subtitle: 'All 31 days approved (992 INR)',
    requiredTiles: 31,
    requiredAmount: 992,
    rewardBadge: '👑 AP Master Trophy',
    rewardPerk: '1.25x Next-Month Multiplier + Warm Sand Gold Theme',
    unlockedTheme: 'sand',
  },
];

/**
 * Generates a random permutation of [2, 4, 6, ..., 62] so each day
 * from Jan 1, 2027 to Jan 31, 2027 gets 1 random contribution amount.
 */
export function generateRandomDailySchedule(): number[] {
  const arr = [...AP_TILES];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getJan2027DateLabel(dayIndex: number): string {
  const clamped = Math.max(1, Math.min(31, dayIndex));
  return `Jan ${clamped}, 2027`;
}

export function getDemonMaxHp(memberCount: number): number {
  return PERSONAL_TARGET * Math.max(1, memberCount);
}

export function getApprovedContributions(group: GroupData): Contribution[] {
  return group.contributions.filter((c) => c.status === 'approved' && !c.isTestRun);
}

export function getMemberApprovedContributions(group: GroupData, email: string): Contribution[] {
  const normalized = email.trim().toLowerCase();
  return group.contributions.filter(
    (c) => c.status === 'approved' && !c.isTestRun && c.memberEmail.toLowerCase() === normalized
  );
}

export function hasMemberPendingRequest(group: GroupData, email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return group.contributions.some(
    (c) => c.status === 'pending' && c.memberEmail.toLowerCase() === normalized
  );
}

export function getTileContributionStatus(
  group: GroupData,
  email: string,
  dayKey: string,
  fallbackDayIndex?: number
): 'none' | 'pending' | 'approved' | 'rejected' {
  const normalized = email.trim().toLowerCase();
  // Contributions are prepended newest-first, so first match is the latest attempt
  const match = group.contributions.find((c) => {
    if (c.memberEmail.toLowerCase() !== normalized) return false;
    if (c.dayKey) return c.dayKey === dayKey;
    return fallbackDayIndex !== undefined && !c.isTestRun && c.dayIndex === fallbackDayIndex;
  });
  return match ? match.status : 'none';
}

export function getMemberApprovedTotal(group: GroupData, email: string): number {
  return getMemberApprovedContributions(group, email).reduce((sum, c) => sum + c.amount, 0);
}

export function getSquadApprovedTotal(group: GroupData): number {
  return getApprovedContributions(group).reduce((sum, c) => sum + c.amount, 0);
}

export function getDemonRemainingHp(group: GroupData): number {
  const maxHp = getDemonMaxHp(group.members.length);
  return Math.max(0, maxHp - getSquadApprovedTotal(group));
}

export interface TestRunDay {
  dayKey: string;
  dayOfMonth: number;
  dateLabel: string;
  amount: number;
}

export const TEST_RUN_SCHEDULE: TestRunDay[] = Array.from({ length: 8 }, (_, i) => {
  const day = 24 + i;
  return {
    dayKey: `test-2026-12-${day}`,
    dayOfMonth: day,
    dateLabel: `Dec ${day}, 2026`,
    amount: day,
  };
});

export function getUnlockedTestRunCountForDate(now: Date): number {
  const year = now.getFullYear();
  const month = now.getMonth(); // 11 = Dec
  const date = now.getDate();

  if (year < 2026 || (year === 2026 && month < 11)) return 0;
  if (year === 2026 && month === 11) {
    if (date < 24) return 0;
    return Math.min(8, date - 24 + 1);
  }
  return 8;
}

/**
 * Returns how many days (0..31) of the Jan 1 - Jan 31, 2027 challenge are
 * unlocked based on the user's computer date/time.
 */
export function getUnlockedDayCountForDate(now: Date): number {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0 = Jan

  if (year < 2027) return 0;
  if (year > 2027 || month > 0) return 31;
  return Math.max(1, Math.min(31, now.getDate()));
}

export function isComputerAfter8PM(now: Date): boolean {
  return now.getHours() >= 20;
}

export function canApproveContribution(
  contribution: Contribution,
  actorEmail: string,
  adminEmail: string
): boolean {
  if (contribution.status !== 'pending') return false;
  return actorEmail.trim().toLowerCase() === adminEmail.trim().toLowerCase();
}

export function getGoalBlurPx(progressPct: number): number {
  if (progressPct >= 100) return 0;
  if (progressPct >= 75) return 2;
  if (progressPct >= 50) return 5;
  if (progressPct >= 25) return 10;
  return 18;
}

export function getGoalStageLabel(progressPct: number): string {
  if (progressPct >= 100) return '100% Unlocked — Crystal Clear!';
  if (progressPct >= 75) return '75%+ Final Stretch';
  if (progressPct >= 50) return '50%+ Halfway Revealed';
  if (progressPct >= 25) return '25%+ Coming Into Focus';
  return '0–24% Mystery Silhouette';
}

export function getUnlockedMilestonesForMember(group: GroupData, email: string): LootMilestone[] {
  const approved = getMemberApprovedContributions(group, email);
  const count = approved.length;
  const total = approved.reduce((sum, c) => sum + c.amount, 0);
  return MILESTONES.filter((m) => count >= m.requiredTiles || total >= m.requiredAmount);
}
