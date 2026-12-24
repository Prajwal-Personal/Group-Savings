export type AppTheme = 'cloud' | 'mint' | 'peach' | 'lavender' | 'sky' | 'sand' | 'midnight';

export type CardStyle = 'paper' | 'glass';

export interface ThemeCustomization {
  preset: AppTheme;
  isDark?: boolean;
  bg1: string;
  bg2: string;
  accent: string;
  accent2: string;
  cardStyle: CardStyle;
  animationsEnabled: boolean;
}

export type GoalPreset = 'goa' | 'dinner' | 'concert' | 'stash';

export interface UserSession {
  name: string;
  email: string;
  groupCode: string;
}

export interface GroupMember {
  email: string;
  name: string;
  avatar: string;
  color: string;
  streak: number;
  missedDay: boolean;
  shieldDays?: number[];
  lastNudgeDay?: number;
  nudgedToday: boolean;
  cheeredToday: boolean;
}

export type ContributionStatus = 'pending' | 'approved' | 'rejected';

export interface Contribution {
  id: string;
  dayKey?: string; // e.g., "test-2026-12-24" or "jan-1"
  isTestRun?: boolean;
  dayIndex: number; // 1..31 (Jan 1..31, 2027) or 24..31 (Dec 24..31, 2026)
  dateLabel: string; // e.g., "Dec 24, 2026" or "Jan 1, 2027"
  memberName: string;
  memberEmail: string;
  amount: number;
  proofScreenshot: string; // Data URL of uploaded screenshot
  status: ContributionStatus;
  approvedByName?: string;
  approvedByEmail?: string;
  createdAt: string;
}

export interface FeedEvent {
  id: string;
  type: 'submit' | 'approve' | 'reject' | 'nudge' | 'cheer' | 'shield' | 'join';
  actorName: string;
  message: string;
  timestamp: string;
}

export interface LootMilestone {
  id: 'day10' | 'day20' | 'day31';
  title: string;
  subtitle: string;
  requiredTiles: number;
  requiredAmount: number;
  rewardBadge: string;
  rewardPerk: string;
  unlockedTheme?: AppTheme;
}

export interface GroupData {
  code: string;
  name: string;
  adminEmail: string;
  goalName: string;
  goalPreset: GoalPreset;
  /** 31 shuffled AP values (2..62), index 0 = Jan 1, 2027 ... index 30 = Jan 31, 2027 */
  dailySchedule: number[];
  shieldsRemaining: number;
  maxShields: number;
  groupStreak: number;
  members: GroupMember[];
  contributions: Contribution[];
  feed: FeedEvent[];
}
