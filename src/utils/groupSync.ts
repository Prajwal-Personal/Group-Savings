import { ThemeCustomization } from '../types';
const THEME_KEY = 'squadstash_theme_2027_v1';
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

export function oldGroups(email: string): { name: string; goalName: string }[] {
  try {
    const data = JSON.parse(localStorage.getItem('squadstash_groups_2027_v2') || '{}');
    return Object.values(data as Record<string, { adminEmail: string; name: string; goalName: string }>)
      .filter(
        (g) => g.adminEmail === email && typeof g.name === 'string' && typeof g.goalName === 'string',
      )
      .map(({ name, goalName }) => ({ name, goalName }));
  } catch {
    return [];
  }
}
