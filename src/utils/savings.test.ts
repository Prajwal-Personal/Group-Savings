import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import {
  canSubmit,
  getSquadApprovedTotal,
  getTileContributionStatus,
  getUnlockedMilestonesForMember,
  withStreaks,
} from './gameLogic';
import {
  createGroupWithMember,
  joinGroupWithCode,
  loadSession,
  saveGroup,
  saveSession,
} from './groupSync';
import type { Contribution, GroupData } from '../types';

const email = 'admin@example.com';
let group: GroupData;
const date = new Date(2027, 0, 5);
beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  group = createGroupWithMember('Weekend', 'Goa', 'Maya', email);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
function row(day: number, status: Contribution['status'] = 'approved'): Contribution {
  return {
    dayIndex: day,
    dayKey: 'jan-' + day,
    id: String(day),
    amount: group.dailySchedule[day - 1],
    memberName: 'Maya',
    memberEmail: email,
    status,
    proofScreenshot: '',
    createdAt: '',
    dateLabel: '',
  };
}
describe('Contribution integrity', () => {
  it('locks future days and other profiles, blocks every second open submission', () => {
    expect(canSubmit(group, email, 6, false, date)).toBe(false);
    expect(canSubmit(group, 'other', 5, false, date)).toBe(false);
    expect(canSubmit(group, email, 5, false, date)).toBe(true);
    group.contributions = [row(4, 'pending')];
    expect(canSubmit(group, email, 5, false, date)).toBe(false);
    expect(canSubmit(group, email, 24, true, date)).toBe(false);
    group.contributions[0].status = 'rejected';
    expect(canSubmit(group, email, 4, false, date)).toBe(true);
  });
  it('never reopens or double-counts an approval even with duplicate legacy attempts', () => {
    group.contributions = [row(4, 'rejected'), row(4), { ...row(4), dayKey: undefined }];
    expect(getSquadApprovedTotal(group)).toBe(group.dailySchedule[3]);
    expect(getTileContributionStatus(group, email, 'jan-4', 4)).toBe('approved');
    expect(canSubmit(group, email, 4, false, date)).toBe(false);
  });
  it('counts approved days for badges even with large amounts first', () => {
    group.dailySchedule.sort((a, b) => b - a);
    group.contributions = Array.from({ length: 9 }, (_, i) => row(i + 1));
    expect(getUnlockedMilestonesForMember(group, email)).toHaveLength(0);
    group.contributions.push(row(10));
    expect(getUnlockedMilestonesForMember(group, email)).toHaveLength(1);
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
  it('restores only sessions backed by a member', () => {
    saveSession({ name: 'Maya', email, groupCode: group.code });
    expect(loadSession()?.email).toBe(email);
    saveSession({ name: 'Maya', email: 'unknown', groupCode: group.code });
    expect(loadSession()).toBeNull();
  });
  it('handles mixed case codes and returning members without overwriting names', () => {
    const result = joinGroupWithCode(group.code.toLowerCase(), 'Other', email.toUpperCase());
    expect(result.group?.members).toEqual(group.members);
  });
  it('surfaces quota failures without erasing the last good save', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw Error('quota');
    });
    expect(() => saveGroup({ ...group, name: 'changed' })).toThrow('quota');
    expect(joinGroupWithCode(group.code, 'Maya', email).group?.name).toBe('Weekend');
  });
});
