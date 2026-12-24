import { GroupData, GroupMember, UserSession } from '../types';
import { generateRandomDailySchedule, getJan2027DateLabel } from './gameLogic';

const GROUPS_KEY = 'squadstash_groups_2027_v1';
const SESSION_KEY = 'squadstash_session_2027_v1';
const SYNC_CHANNEL = 'squadstash_sync_2027';

const AVATARS = ['⚡', '🦊', '🐻', '🦉', '🐯', '🐼', '🦁', '🐙'];
const COLORS = ['#22c55e', '#38bdf8', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6'];

export function createSampleReceiptDataUrl(name: string, amount: number, dateLabel: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="200" viewBox="0 0 360 200">
    <rect width="360" height="200" rx="14" fill="#0f172a"/>
    <rect x="14" y="14" width="332" height="172" rx="10" fill="#1e293b" stroke="#22c55e" stroke-width="2"/>
    <text x="30" y="46" fill="#22c55e" font-family="sans-serif" font-size="14" font-weight="bold">✓ UPI PAYMENT SUCCESSFUL</text>
    <text x="30" y="90" fill="#f8fafc" font-family="sans-serif" font-size="30" font-weight="bold">₹${amount}.00</text>
    <text x="30" y="122" fill="#94a3b8" font-family="sans-serif" font-size="13">Paid by: ${name}</text>
    <text x="30" y="144" fill="#94a3b8" font-family="sans-serif" font-size="13">To: SquadStash Goa Pot • ${dateLabel}</text>
    <text x="30" y="168" fill="#64748b" font-family="monospace" font-size="11">UTR: 7021${Math.floor(100000 + Math.random() * 900000)}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function createDemoGroup(): GroupData {
  const schedule = generateRandomDailySchedule();
  const day1Amt = schedule[0];
  const day2Amt = schedule[1];

  return {
    code: 'SQUAD27',
    name: 'Goa 2027 Savers',
    adminEmail: 'maya@example.com',
    goalName: 'Goa Trip Fund',
    goalPreset: 'goa',
    dailySchedule: schedule,
    shieldsRemaining: 2,
    maxShields: 2,
    groupStreak: 1,
    members: [
      {
        email: 'maya@example.com',
        name: 'Maya',
        avatar: '🦊',
        color: '#38bdf8',
        streak: 1,
        missedDay: false,
        nudgedToday: false,
        cheeredToday: false,
      },
      {
        email: 'rohan@example.com',
        name: 'Rohan',
        avatar: '🐻',
        color: '#f59e0b',
        streak: 1,
        missedDay: false,
        nudgedToday: false,
        cheeredToday: false,
      },
    ],
    contributions: [
      {
        id: 'demo-c1',
        dayIndex: 1,
        dateLabel: getJan2027DateLabel(1),
        memberName: 'Maya',
        memberEmail: 'maya@example.com',
        amount: day1Amt,
        proofScreenshot: createSampleReceiptDataUrl('Maya', day1Amt, getJan2027DateLabel(1)),
        status: 'approved',
        approvedByName: 'Rohan',
        approvedByEmail: 'rohan@example.com',
        createdAt: 'Jan 1, 2027 • 7:45 PM',
      },
      {
        id: 'demo-c2',
        dayIndex: 2,
        dateLabel: getJan2027DateLabel(2),
        memberName: 'Rohan',
        memberEmail: 'rohan@example.com',
        amount: day2Amt,
        proofScreenshot: createSampleReceiptDataUrl('Rohan', day2Amt, getJan2027DateLabel(2)),
        status: 'pending',
        createdAt: 'Jan 2, 2027 • 8:05 PM',
      },
    ],
    feed: [
      {
        id: 'demo-f1',
        type: 'submit',
        actorName: 'Rohan',
        message: `submitted ₹${day2Amt} for Jan 2, 2027 — awaiting 1 peer approval!`,
        timestamp: '8:05 PM',
      },
      {
        id: 'demo-f2',
        type: 'approve',
        actorName: 'Rohan',
        message: `approved Maya's ₹${day1Amt} deposit for Jan 1, 2027!`,
        timestamp: '7:50 PM',
      },
    ],
  };
}

export function loadAllGroups(): Record<string, GroupData> {
  try {
    const raw = localStorage.getItem(GROUPS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, GroupData>;
      if (Object.keys(parsed).length > 0) return parsed;
    }
  } catch {
    // Fallback
  }
  const demo = createDemoGroup();
  const initial = { [demo.code]: demo };
  saveAllGroups(initial);
  return initial;
}

export function saveAllGroups(groups: Record<string, GroupData>): void {
  try {
    localStorage.setItem(GROUPS_KEY, JSON.stringify(groups));
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL);
      ch.postMessage({ type: 'GROUPS_UPDATED', timestamp: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore storage errors
  }
}

export function getGroupByCode(code: string): GroupData | null {
  const groups = loadAllGroups();
  return groups[code.trim().toUpperCase()] ?? null;
}

export function saveGroup(group: GroupData): void {
  const groups = loadAllGroups();
  groups[group.code] = group;
  saveAllGroups(groups);
}

export function generateGroupCode(groupName: string): string {
  const prefix = groupName
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4) || 'SQD';
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${num}`;
}

export function createGroupWithMember(
  groupName: string,
  goalName: string,
  creatorName: string,
  creatorEmail: string
): GroupData {
  const code = generateGroupCode(groupName);
  const member: GroupMember = {
    email: creatorEmail.trim().toLowerCase(),
    name: creatorName.trim(),
    avatar: AVATARS[0],
    color: COLORS[0],
    streak: 0,
    missedDay: false,
    nudgedToday: false,
    cheeredToday: false,
  };

  const newGroup: GroupData = {
    code,
    name: groupName.trim() || 'My Savings Squad',
    adminEmail: member.email,
    goalName: goalName.trim() || 'Goa Trip Fund',
    goalPreset: 'goa',
    dailySchedule: generateRandomDailySchedule(),
    shieldsRemaining: 2,
    maxShields: 2,
    groupStreak: 0,
    members: [member],
    contributions: [],
    feed: [
      {
        id: `join-${Date.now()}`,
        type: 'join',
        actorName: member.name,
        message: `created group ${code} for Jan 1–31, 2027!`,
        timestamp: 'Just now',
      },
    ],
  };

  saveGroup(newGroup);
  return newGroup;
}

export function joinGroupWithCode(
  code: string,
  memberName: string,
  memberEmail: string
): { group: GroupData | null; error?: string } {
  const normalizedCode = code.trim().toUpperCase();
  const group = getGroupByCode(normalizedCode);
  if (!group) {
    return { group: null, error: `No group found with code "${normalizedCode}". Try SQUAD27 or create a new group.` };
  }

  const normalizedEmail = memberEmail.trim().toLowerCase();
  const existing = group.members.find((m) => m.email.toLowerCase() === normalizedEmail);
  if (existing) {
    // Update name if changed and log them back in
    const updatedGroup: GroupData = {
      ...group,
      members: group.members.map((m) =>
        m.email.toLowerCase() === normalizedEmail ? { ...m, name: memberName.trim() || m.name } : m
      ),
    };
    saveGroup(updatedGroup);
    return { group: updatedGroup };
  }

  const idx = group.members.length;
  const newMember: GroupMember = {
    email: normalizedEmail,
    name: memberName.trim(),
    avatar: AVATARS[idx % AVATARS.length],
    color: COLORS[idx % COLORS.length],
    streak: 0,
    missedDay: false,
    nudgedToday: false,
    cheeredToday: false,
  };

  const updatedGroup: GroupData = {
    ...group,
    members: [...group.members, newMember],
    feed: [
      {
        id: `join-${Date.now()}`,
        type: 'join',
        actorName: newMember.name,
        message: `joined the squad! Demon Max HP scaled to ₹${(group.members.length + 1) * 992}.`,
        timestamp: 'Just now',
      },
      ...group.feed,
    ],
  };

  saveGroup(updatedGroup);
  return { group: updatedGroup };
}

export function loadSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as UserSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: UserSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore
  }
}

export function subscribeToGroupSync(onUpdate: () => void): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === GROUPS_KEY) {
      onUpdate();
    }
  };
  window.addEventListener('storage', handleStorage);

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(SYNC_CHANNEL);
    channel.onmessage = () => onUpdate();
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    if (channel) channel.close();
  };
}
