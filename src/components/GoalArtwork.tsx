import { GoalPreset } from '../types';

interface GoalArtworkProps {
  preset: GoalPreset;
  blurPx: number;
}

export function GoalArtwork({ preset, blurPx }: GoalArtworkProps) {
  const filterStyle = {
    filter: `blur(${blurPx}px)`,
    transform: blurPx === 0 ? 'scale(1)' : 'scale(1.06)',
  };

  if (preset === 'dinner') {
    return (
      <svg viewBox="0 0 400 160" className="goal-artwork" style={filterStyle} preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="dinnerBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#451a03" />
            <stop offset="100%" stopColor="#9a3412" />
          </linearGradient>
        </defs>
        <rect width="400" height="160" fill="url(#dinnerBg)" />
        <circle cx="90" cy="40" r="18" fill="#fde047" opacity="0.85" />
        <circle cx="310" cy="36" r="14" fill="#fb923c" opacity="0.7" />
        <ellipse cx="200" cy="130" rx="145" ry="26" fill="#7c2d12" />
        <circle cx="150" cy="108" r="24" fill="#fef3c7" />
        <circle cx="150" cy="108" r="16" fill="#ef4444" opacity="0.85" />
        <circle cx="245" cy="108" r="24" fill="#fef3c7" />
        <circle cx="245" cy="108" r="16" fill="#22c55e" opacity="0.85" />
        <rect x="192" y="68" width="16" height="44" rx="4" fill="#fbbf24" />
        <circle cx="200" cy="60" r="8" fill="#fde047" />
      </svg>
    );
  }

  if (preset === 'concert') {
    return (
      <svg viewBox="0 0 400 160" className="goal-artwork" style={filterStyle} preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="concertBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="100%" stopColor="#701a75" />
          </linearGradient>
        </defs>
        <rect width="400" height="160" fill="url(#concertBg)" />
        <polygon points="80,0 160,160 20,160" fill="#38bdf8" opacity="0.22" />
        <polygon points="320,0 380,160 240,160" fill="#f472b6" opacity="0.24" />
        <polygon points="200,0 265,160 135,160" fill="#facc15" opacity="0.18" />
        <rect x="95" y="100" width="210" height="45" rx="8" fill="#0f172a" opacity="0.85" />
        <circle cx="155" cy="86" r="10" fill="#e879f9" />
        <circle cx="200" cy="82" r="12" fill="#38bdf8" />
        <circle cx="245" cy="86" r="10" fill="#facc15" />
      </svg>
    );
  }

  if (preset === 'stash') {
    return (
      <svg viewBox="0 0 400 160" className="goal-artwork" style={filterStyle} preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="stashBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#064e3b" />
            <stop offset="100%" stopColor="#0f766e" />
          </linearGradient>
        </defs>
        <rect width="400" height="160" fill="url(#stashBg)" />
        <rect x="130" y="34" width="140" height="96" rx="16" fill="#022c22" stroke="#34d399" strokeWidth="4" />
        <circle cx="200" cy="82" r="24" fill="#10b981" opacity="0.3" stroke="#34d399" strokeWidth="3" />
        <circle cx="200" cy="82" r="8" fill="#fde047" />
        <circle cx="90" cy="115" r="14" fill="#facc15" />
        <circle cx="310" cy="115" r="14" fill="#facc15" />
      </svg>
    );
  }

  // Default: Goa Trip Fund (sunset beach + palm trees + waves)
  return (
    <svg viewBox="0 0 400 160" className="goal-artwork" style={filterStyle} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="goaSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#311042" />
          <stop offset="55%" stopColor="#ea580c" />
          <stop offset="100%" stopColor="#facc15" />
        </linearGradient>
      </defs>
      <rect width="400" height="160" fill="url(#goaSky)" />
      <circle cx="200" cy="82" r="34" fill="#fde047" />
      <rect x="0" y="96" width="400" height="36" fill="#0284c7" opacity="0.88" />
      <path d="M0 124 Q100 112 200 124 T400 124 L400 160 L0 160 Z" fill="#f59e0b" />
      <path d="M55 135 Q62 85 82 55" stroke="#1e293b" strokeWidth="6" fill="none" />
      <path d="M82 55 Q60 44 44 58 M82 55 Q102 42 118 56 M82 55 Q72 34 55 36 M82 55 Q98 62 110 76" stroke="#14532d" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M342 135 Q335 88 315 62" stroke="#1e293b" strokeWidth="6" fill="none" />
      <path d="M315 62 Q295 50 280 62 M315 62 Q335 48 352 60 M315 62 Q325 40 342 42" stroke="#14532d" strokeWidth="5" fill="none" strokeLinecap="round" />
    </svg>
  );
}
