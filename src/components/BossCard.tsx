interface BossCardProps {
  goal: string;
  currency: string;
  squadTotalSaved: number;
  demonMaxHp: number;
  bossRemainingHp: number;
  memberCount: number;
  lastDamage: number | null;
  isHit: boolean;
}

export function BossCard({
  goal,
  currency,
  squadTotalSaved,
  demonMaxHp,
  bossRemainingHp,
  memberCount,
  lastDamage,
  isHit,
}: BossCardProps) {
  const hpPct = demonMaxHp > 0 ? Math.max(0, Math.min(100, (bossRemainingHp / demonMaxHp) * 100)) : 0;
  const progressPct =
    demonMaxHp > 0 ? Math.min(100, Math.floor((squadTotalSaved / demonMaxHp) * 100)) : 0;
  const defeated = bossRemainingHp <= 0;

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPct / 100) * circumference;

  return (
    <div className="card quest">
      <div className="card-header">
        <h2 className="card-title">{goal}</h2>
        <span className={`badge ${defeated ? 'accent' : 'danger'}`}>
          {defeated
            ? '🏆 Demon Defeated!'
            : `₹992 × ${memberCount} = ${currency}${demonMaxHp.toLocaleString()} goal`}
        </span>
      </div>

      <div className="boss-layout">
        <div className={`boss-avatar-wrap ${isHit ? 'hit' : ''}`}>
          {lastDamage !== null && isHit && (
            <span className="dmg-float">
              -{currency}
              {lastDamage} DMG!
            </span>
          )}
          <svg viewBox="0 0 100 100" width="84" height="84" aria-label="Demon Boss">
            <rect
              x="20"
              y="22"
              width="60"
              height="58"
              rx="16"
              fill={defeated ? '#334155' : '#991b1b'}
              stroke="#f87171"
              strokeWidth="3"
            />
            <polygon points="24,26 14,8 36,20" fill="#fbbf24" />
            <polygon points="76,26 86,8 64,20" fill="#fbbf24" />
            {defeated ? (
              <>
                <path
                  d="M33 44 L43 52 M43 44 L33 52"
                  stroke="#94a3b8"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  d="M57 44 L67 52 M67 44 L57 52"
                  stroke="#94a3b8"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </>
            ) : (
              <>
                <circle cx="38" cy="48" r="6" fill="#fef08a" />
                <circle cx="62" cy="48" r="6" fill="#fef08a" />
                <circle cx="38" cy="48" r="2.5" fill="#0f172a" />
                <circle cx="62" cy="48" r="2.5" fill="#0f172a" />
              </>
            )}
            <path
              d="M34 65 Q50 58 66 65"
              stroke="#fecaca"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
            <polygon points="40,63 44,70 48,63" fill="#fff" />
            <polygon points="52,63 56,70 60,63" fill="#fff" />
          </svg>
        </div>

        <div className="boss-stats">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <strong style={{ fontSize: '1.15rem' }}>
              {currency}
              {bossRemainingHp.toLocaleString()} boss HP left
            </strong>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              of {currency}
              {demonMaxHp.toLocaleString()}
            </span>
          </div>

          <div
            className="hp-bar-track"
            role="progressbar"
            aria-label="Boss health"
            aria-valuenow={bossRemainingHp}
            aria-valuemax={demonMaxHp}
          >
            <div className="hp-bar-fill" style={{ width: `${hpPct}%` }} />
          </div>

          <div className="boss-meta">
            <span>Approved deposits deal 1:1 damage</span>
            <span>
              Saved so far: {currency}
              {squadTotalSaved.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="ring-wrap" title="Shared Group Progress Ring">
          <svg width="84" height="84" viewBox="0 0 84 84">
            <circle
              cx="42"
              cy="42"
              r={radius}
              fill="none"
              stroke="rgba(148, 163, 184, 0.18)"
              strokeWidth="8"
            />
            <circle
              cx="42"
              cy="42"
              r={radius}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              transform="rotate(-90 42 42)"
              style={{ transition: 'stroke-dashoffset 0.45s ease' }}
            />
            <text
              x="42"
              y="46"
              textAnchor="middle"
              fill="var(--text)"
              fontSize="14"
              fontWeight="800"
              fontFamily="Space Grotesk, sans-serif"
            >
              {progressPct === 0 && squadTotalSaved > 0 ? '<1' : progressPct}%
            </text>
          </svg>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            Goal progress
          </span>
        </div>
      </div>
    </div>
  );
}
