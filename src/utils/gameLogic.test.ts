import { describe, expect, it } from 'vitest';
import { GroupData } from '../types';
import {
  AP_TILES,
  PERSONAL_TARGET,
  TEST_RUN_SCHEDULE,
  canApproveContribution,
  generateRandomDailySchedule,
  getDemonMaxHp,
  getDemonRemainingHp,
  getGoalBlurPx,
  getJan2027DateLabel,
  getMemberApprovedTotal,
  getSquadApprovedTotal,
  getTileContributionStatus,
  getUnlockedDayCountForDate,
  getUnlockedTestRunCountForDate,
  hasMemberPendingRequest,
  isComputerAfter8PM,
} from './gameLogic';

describe('SquadStash 2027 Logic', () => {
  it('generates a random 31-day Jan 2027 schedule containing 2..62 summing to 992', () => {
    const schedule = generateRandomDailySchedule();
    expect(schedule).toHaveLength(31);
    const sorted = [...schedule].sort((a, b) => a - b);
    expect(sorted).toEqual(AP_TILES);
    expect(schedule.reduce((s, v) => s + v, 0)).toBe(PERSONAL_TARGET);
    expect(getJan2027DateLabel(1)).toBe('Jan 1, 2027');
    expect(getJan2027DateLabel(31)).toBe('Jan 31, 2027');
  });

  it('syncs unlocked days and 8PM status with computer date/time', () => {
    expect(getUnlockedDayCountForDate(new Date(2026, 11, 24, 11, 0))).toBe(0);
    expect(getUnlockedDayCountForDate(new Date(2027, 0, 1, 9, 0))).toBe(1);
    expect(getUnlockedDayCountForDate(new Date(2027, 0, 15, 21, 0))).toBe(15);
    expect(getUnlockedDayCountForDate(new Date(2027, 0, 31, 10, 0))).toBe(31);
    expect(getUnlockedDayCountForDate(new Date(2027, 1, 5, 10, 0))).toBe(31);

    expect(isComputerAfter8PM(new Date(2027, 0, 1, 19, 59))).toBe(false);
    expect(isComputerAfter8PM(new Date(2027, 0, 1, 20, 0))).toBe(true);
  });

  it('unlocks Dec 24-31 test runs (Rs 24..31), deals 0 Boss DMG, and enforces 1 pending request with retry on reject', () => {
    expect(TEST_RUN_SCHEDULE.map((t) => t.amount)).toEqual([24, 25, 26, 27, 28, 29, 30, 31]);
    expect(getUnlockedTestRunCountForDate(new Date(2026, 11, 23))).toBe(0);
    expect(getUnlockedTestRunCountForDate(new Date(2026, 11, 24))).toBe(1);
    expect(getUnlockedTestRunCountForDate(new Date(2026, 11, 31))).toBe(8);

    const group: GroupData = {
      code: 'TEST27',
      name: 'Test Squad',
      adminUid: 'admin@test.com',
      goalName: 'Goa Trip',
      goalPreset: 'goa',
      dailySchedule: [...AP_TILES],
      shieldsRemaining: 2,
      maxShields: 2,
      groupStreak: 0,
      members: [
        {
          uid: 'admin@test.com',
          name: 'Admin',
          avatar: '⚡',
          color: '#22c55e',
          streak: 0,
          missedDay: false,
          nudgedToday: false,
          cheeredToday: false,
        },
        {
          uid: 'b@test.com',
          name: 'B',
          avatar: '🦊',
          color: '#38bdf8',
          streak: 0,
          missedDay: false,
          nudgedToday: false,
          cheeredToday: false,
        },
      ],
      contributions: [
        {
          id: 't1',
          dayKey: 'test-2026-12-24',
          isTestRun: true,
          dayIndex: 24,
          dateLabel: 'Dec 24, 2026',
          memberName: 'B',
          memberUid: 'b@test.com',
          amount: 24,
          proofScreenshot: 'data:image/png;base64,abc',
          status: 'pending',
          createdAt: 'Dec 24, 2026',
        },
      ],
      feed: [],
    };

    expect(hasMemberPendingRequest(group, 'b@test.com')).toBe(true);
    expect(getTileContributionStatus(group, 'b@test.com', 'test-2026-12-24')).toBe('pending');

    // Rejected -> no longer pending, tile status is rejected (can retry)
    group.contributions[0].status = 'rejected';
    expect(hasMemberPendingRequest(group, 'b@test.com')).toBe(false);
    expect(getTileContributionStatus(group, 'b@test.com', 'test-2026-12-24')).toBe('rejected');

    // Approved Test Run -> stays closed, deals 0 Boss DMG
    group.contributions.unshift({
      ...group.contributions[0],
      id: 't2',
      status: 'approved',
    });
    expect(getTileContributionStatus(group, 'b@test.com', 'test-2026-12-24')).toBe('approved');
    expect(getSquadApprovedTotal(group)).toBe(0);
    expect(getDemonRemainingHp(group)).toBe(1984);
  });

  it('scales Demon Health as 992 * number of people in group', () => {
    expect(getDemonMaxHp(1)).toBe(992);
    expect(getDemonMaxHp(3)).toBe(2976);
    expect(getDemonMaxHp(5)).toBe(4960);
  });

  it('only allows the group creator (admin) to accept or reject contributions', () => {
    const group: GroupData = {
      code: 'TEST27',
      name: 'Test Squad',
      adminUid: 'admin@test.com',
      goalName: 'Goa Trip',
      goalPreset: 'goa',
      dailySchedule: [...AP_TILES],
      shieldsRemaining: 2,
      maxShields: 2,
      groupStreak: 0,
      members: [
        {
          uid: 'admin@test.com',
          name: 'Admin',
          avatar: '⚡',
          color: '#22c55e',
          streak: 0,
          missedDay: false,
          nudgedToday: false,
          cheeredToday: false,
        },
        {
          uid: 'b@test.com',
          name: 'B',
          avatar: '🦊',
          color: '#38bdf8',
          streak: 0,
          missedDay: false,
          nudgedToday: false,
          cheeredToday: false,
        },
      ],
      contributions: [
        {
          id: 'c1',
          dayIndex: 1,
          dateLabel: 'Jan 1, 2027',
          memberName: 'B',
          memberUid: 'b@test.com',
          amount: 42,
          proofScreenshot: 'data:image/png;base64,abc',
          status: 'pending',
          createdAt: 'Jan 1, 2027',
        },
      ],
      feed: [],
    };

    expect(getSquadApprovedTotal(group)).toBe(0);
    expect(getMemberApprovedTotal(group, 'b@test.com')).toBe(0);
    expect(getDemonRemainingHp(group)).toBe(1984);

    // Non-admin member cannot approve; group admin can
    expect(canApproveContribution(group.contributions[0], 'b@test.com', group.adminUid)).toBe(false);
    expect(canApproveContribution(group.contributions[0], 'admin@test.com', group.adminUid)).toBe(true);

    // Once approved by admin, it counts toward total and reduces Demon HP
    group.contributions[0].status = 'approved';
    group.contributions[0].approvedByUid = 'admin@test.com';
    expect(getSquadApprovedTotal(group)).toBe(42);
    expect(getMemberApprovedTotal(group, 'b@test.com')).toBe(42);
    expect(getDemonRemainingHp(group)).toBe(1984 - 42);
  });

  it('unblurs goal visualizer at 25%, 50%, 75%, and 100%', () => {
    expect(getGoalBlurPx(10)).toBe(18);
    expect(getGoalBlurPx(25)).toBe(10);
    expect(getGoalBlurPx(50)).toBe(5);
    expect(getGoalBlurPx(75)).toBe(2);
    expect(getGoalBlurPx(100)).toBe(0);
  });
});
