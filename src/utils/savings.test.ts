import { describe, it, expect, beforeEach } from 'vitest';
import {
  canSubmit,
  getSquadApprovedTotal,
  getTileContributionStatus,
  getUnlockedMilestonesForMember,
  withStreaks,
} from './gameLogic';
import type { Contribution, GroupData } from '../types';
import { generateRandomDailySchedule } from './gameLogic';
const uid = 'AdminUser';
let group: GroupData;
const date = new Date(2027, 0, 5);
beforeEach(() => {
  group = {
    code: 'EXAMPLE',
    name: 'Weekend',
    goalName: 'Goa',
    goalPreset: 'goa',
    adminUid: uid,
    dailySchedule: generateRandomDailySchedule(),
    members: [
      {
        uid,
        name: 'Maya',
        avatar: '',
        color: '',
        streak: 0,
        missedDay: false,
        nudgedToday: false,
        cheeredToday: false,
      },
    ],
    contributions: [],
    feed: [],
    shieldsRemaining: 2,
    maxShields: 2,
    groupStreak: 0,
  };
});
function row(day: number, status: Contribution['status'] = 'approved'): Contribution {
  return {
    dayIndex: day,
    dayKey: 'jan-' + day,
    id: String(day),
    amount: group.dailySchedule[day - 1],
    memberName: 'Maya',
    memberUid: uid,
    status,
    proofScreenshot: '',
    createdAt: '',
    dateLabel: '',
  };
}
describe('Contribution integrity', () => {
  it('locks future days and other profiles, blocks every second open submission', () => {
    expect(canSubmit(group, uid, 6, false, date)).toBe(false);
    expect(canSubmit(group, 'other', 5, false, date)).toBe(false);
    expect(canSubmit(group, uid, 5, false, date)).toBe(true);
    group.contributions = [row(4, 'pending')];
    expect(canSubmit(group, uid, 5, false, date)).toBe(false);
    expect(canSubmit(group, uid, 24, true, date)).toBe(false);
    group.contributions[0].status = 'rejected';
    expect(canSubmit(group, uid, 4, false, date)).toBe(true);
  });
  it('never reopens or double-counts an approval even with duplicate legacy attempts', () => {
    group.contributions = [row(4, 'rejected'), row(4), { ...row(4), dayKey: undefined }];
    expect(getSquadApprovedTotal(group)).toBe(group.dailySchedule[3]);
    expect(getTileContributionStatus(group, uid, 'jan-4', 4)).toBe('approved');
    expect(canSubmit(group, uid, 4, false, date)).toBe(false);
  });
  it('counts approved days for badges even with large amounts first', () => {
    group.dailySchedule.sort((a, b) => b - a);
    group.contributions = Array.from({ length: 9 }, (_, i) => row(i + 1));
    expect(getUnlockedMilestonesForMember(group, uid)).toHaveLength(0);
    group.contributions.push(row(10));
    expect(getUnlockedMilestonesForMember(group, uid)).toHaveLength(1);
  });
  it('calculates consecutive days, excludes practice and handles backfill and shields', () => {
    group.contributions = [row(2), row(1), { ...row(3), isTestRun: true }, row(4)];
    expect(withStreaks(group, date).groupStreak).toBe(1);
    group.members[0].shieldDays = [3];
    expect(withStreaks(group, date).groupStreak).toBe(4);
    expect(withStreaks(group, new Date(2027, 0, 6)).members[0].missedDay).toBe(true);
    group.contributions.push(row(5));
    expect(withStreaks(group, date).groupStreak).toBe(5);
  });
  it('does not merge case-sensitive identities', () => {
    group.contributions = [row(1)];
    expect(getTileContributionStatus(group, uid.toLowerCase(), 'jan-1', 1)).toBe('none');
  });
});
