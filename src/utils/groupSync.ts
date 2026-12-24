import { GroupData, GroupMember, ThemeCustomization, UserSession } from '../types';
import { generateRandomDailySchedule } from './gameLogic';

const GROUPS_KEY = 'squadstash_groups_2027_v2';
const SESSION_KEY = 'squadstash_session_2027_v2';
const THEME_KEY = 'squadstash_theme_2027_v1';
const SYNC_CHANNEL = 'squadstash_sync_2027_v2';

const AVATARS = ['⚡', '🦊', '🐻', '🦉', '🐯', '🐼', '🦁', '🐙'];
const COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'];

export const DEFAULT_THEME_CONFIG: ThemeCustomization = {
  preset: 'cloud',
  bg1: '#f7f6ff',
  bg2: '#eeeaff',
  accent: '#7046ed',
  accent2: '#9664ff',
  cardStyle: 'glass',
  animationsEnabled: true,
};

export function loadThemeConfig(): ThemeCustomization {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (
        saved.preset === 'cloud' &&
        saved.bg1 === '#f0fdf4' &&
        saved.bg2 === '#e0f2fe' &&
        saved.accent === '#10b981' &&
        saved.accent2 === '#0ea5e9'
      ) {
        return {
          ...saved,
          ...DEFAULT_THEME_CONFIG,
          cardStyle: saved.cardStyle,
          animationsEnabled: saved.animationsEnabled,
        };
      }
      return { ...DEFAULT_THEME_CONFIG, ...saved };
    }
  } catch {
    // Ignore
  }
  return DEFAULT_THEME_CONFIG;
}

export function saveThemeConfig(config: ThemeCustomization): void {
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify(config));
  } catch {
    // Ignore
  }
}

export function createSampleReceiptDataUrl(name: string, amount: number, dateLabel: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="200" viewBox="0 0 360 200">
    <rect width="360" height="200" rx="14" fill="#f8fafc"/>
    <rect x="14" y="14" width="332" height="172" rx="10" fill="#ffffff" stroke="#10b981" stroke-width="2"/>
    <text x="30" y="46" fill="#059669" font-family="sans-serif" font-size="14" font-weight="bold">PRACTICE ONLY • NO PAYMENT</text>
    <text x="30" y="90" fill="#0f172a" font-family="sans-serif" font-size="30" font-weight="bold">₹${amount}.00</text>
    <text x="30" y="122" fill="#475569" font-family="sans-serif" font-size="13">Member: ${name.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>
    <text x="30" y="144" fill="#475569" font-family="sans-serif" font-size="13">To: SquadStash Pot • ${dateLabel}</text>
    <text x="30" y="168" fill="#64748b" font-family="monospace" font-size="11">Sample receipt • Test run only</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function loadAllGroups(): Record<string, GroupData> {
  const raw = localStorage.getItem(GROUPS_KEY);
  if (!raw) return {};
  const groups = JSON.parse(raw);
  if (!groups || typeof groups !== 'object' || Array.isArray(groups)) throw Error('Invalid group data');
  return groups;
}

export function saveAllGroups(groups: Record<string, GroupData>): void {
  localStorage.setItem(GROUPS_KEY, JSON.stringify(groups));
  try {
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
  try {
    const group = loadAllGroups()[code.trim().toUpperCase()];
    if (
      !group ||
      ![group.members, group.feed, group.contributions, group.dailySchedule].every(Array.isArray) ||
      group.dailySchedule.length !== 31
    )
      return null;
    return group;
  } catch {
    return null;
  }
}

export function saveGroup(group: GroupData): void {
  const groups = loadAllGroups();
  groups[group.code] = group;
  saveAllGroups(groups);
}

export function generateGroupCode(groupName: string): string {
  const prefix =
    groupName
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
  creatorEmail: string,
): GroupData {
  const groups = loadAllGroups();
  let code = generateGroupCode(groupName);
  for (let i = 0; groups[code]; i++) {
    if (i >= 32) throw Error('No free code');
    code = generateGroupCode(groupName);
  }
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
        message: `created group ${code} for Dec 24–31 test runs & Jan 2027!`,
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
  memberEmail: string,
): { group: GroupData | null; error?: string } {
  const normalizedCode = code.trim().toUpperCase();
  const group = getGroupByCode(normalizedCode);
  if (!group) {
    return {
      group: null,
      error: `Code not found. Use the browser where this group was created.`,
    };
  }

  const normalizedEmail = memberEmail.trim().toLowerCase();
  const existing = group.members.find((m) => m.email.toLowerCase() === normalizedEmail);
  if (existing) return { group };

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
    const session = raw && JSON.parse(raw);
    return session &&
      typeof session.email === 'string' &&
      getGroupByCode(session.groupCode)?.members.some((m) => m.email === session.email)
      ? session
      : null;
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
    if (!e.key || e.key === GROUPS_KEY) {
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
