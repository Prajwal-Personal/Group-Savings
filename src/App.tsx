import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Gift,
  HeartHandshake,
  LogOut,
  Palette,
  RefreshCw,
  Shield,
  ShieldCheck,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { BossCard } from './components/BossCard';
import { ContributionModal } from './components/ContributionModal';
import { GoalArtwork } from './components/GoalArtwork';
import { ThemeCustomizer } from './components/ThemeCustomizer';
import {
  Contribution,
  GoalPreset,
  GroupData,
  LootMilestone,
  ThemeCustomization,
  UserSession,
} from './types';
import {
  CURRENCY,
  MILESTONES,
  PERSONAL_TARGET,
  TEST_RUN_SCHEDULE,
  canApproveContribution,
  getDemonMaxHp,
  getDemonRemainingHp,
  getGoalBlurPx,
  getGoalStageLabel,
  getJan2027DateLabel,
  getMemberApprovedContributions,
  getMemberApprovedTotal,
  getSquadApprovedTotal,
  getTileContributionStatus,
  getUnlockedDayCountForDate,
  getUnlockedMilestonesForMember,
  getUnlockedTestRunCountForDate,
  hasMemberPendingRequest,
  isComputerAfter8PM,
} from './utils/gameLogic';
import {
  getGroupByCode,
  loadSession,
  loadThemeConfig,
  saveGroup,
  saveSession,
  saveThemeConfig,
  subscribeToGroupSync,
} from './utils/groupSync';
import {
  playBossHitSound,
  playCoinDropSound,
  playLootUnlockSound,
  playNudgeSound,
} from './utils/sound';

const GOAL_PRESETS: { id: GoalPreset; label: string; defaultName: string }[] = [
  { id: 'goa', label: '🏖️ Goa Trip', defaultName: 'Goa Trip Fund' },
  { id: 'dinner', label: '🍽️ Dinner', defaultName: 'Weekend Dinner' },
  { id: 'concert', label: '🎤 Concert', defaultName: 'Concert Tickets' },
  { id: 'stash', label: '🏦 Stash', defaultName: 'Squad Emergency Stash' },
];

function nowTimeLabel(date: Date = new Date()): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

const CONFETTI_COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#ec4899', '#8b5cf6', '#facc15'];

interface SubmitTarget {
  dayKey: string;
  dayIndex: number;
  dateLabel: string;
  amount: number;
  isTestRun: boolean;
}

export default function App() {
  const [session, setSession] = useState<UserSession | null>(() => loadSession());
  const [group, setGroup] = useState<GroupData | null>(() => {
    const s = loadSession();
    return s ? getGroupByCode(s.groupCode) : null;
  });

  const [now, setNow] = useState<Date>(() => new Date());
  const [themeConfig, setThemeConfig] = useState<ThemeCustomization>(() => loadThemeConfig());
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [confettiKey, setConfettiKey] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [bossHit, setBossHit] = useState(false);
  const [lastDamage, setLastDamage] = useState<number | null>(null);
  const [submitTarget, setSubmitTarget] = useState<SubmitTarget | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [activeLootModal, setActiveLootModal] = useState<LootMilestone | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const refreshGroupFromStorage = useCallback(() => {
    if (!session) return;
    const latest = getGroupByCode(session.groupCode);
    if (latest) {
      setGroup(latest);
    }
  }, [session]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--bg-1', themeConfig.bg1);
    root.style.setProperty('--bg-2', themeConfig.bg2);
    root.style.setProperty('--accent', themeConfig.accent);
    root.style.setProperty('--accent-2', themeConfig.accent2);
    root.setAttribute('data-card-style', themeConfig.cardStyle);
    root.setAttribute('data-animations', themeConfig.animationsEnabled ? 'on' : 'off');
    saveThemeConfig(themeConfig);
  }, [themeConfig]);

  useEffect(() => {
    return subscribeToGroupSync(refreshGroupFromStorage);
  }, [refreshGroupFromStorage]);

  function updateGroup(updater: (prev: GroupData) => GroupData) {
    setGroup((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveGroup(next);
      return next;
    });
  }

  function triggerBossHit(amount: number) {
    setLastDamage(amount);
    setBossHit(false);
    requestAnimationFrame(() => setBossHit(true));
    setTimeout(() => setBossHit(false), 600);
  }

  function triggerConfetti() {
    if (!themeConfig.animationsEnabled) return;
    setConfettiKey(Date.now());
    setTimeout(() => setConfettiKey(0), 1900);
  }

  const squadTotalSaved = useMemo(() => (group ? getSquadApprovedTotal(group) : 0), [group]);
  const demonMaxHp = useMemo(
    () => (group ? getDemonMaxHp(group.members.length) : PERSONAL_TARGET),
    [group]
  );
  const bossRemainingHp = useMemo(() => (group ? getDemonRemainingHp(group) : PERSONAL_TARGET), [group]);
  const squadProgressPct = demonMaxHp > 0 ? Math.min(100, Math.round((squadTotalSaved / demonMaxHp) * 100)) : 0;
  const goalBlurPx = getGoalBlurPx(squadProgressPct);

  const unlockedMilestones = useMemo(
    () => (group && session ? getUnlockedMilestonesForMember(group, session.email) : []),
    [group, session]
  );
  const unlockedIds = new Set(unlockedMilestones.map((m) => m.id));

  if (!session || !group) {
    return (
      <>
        <div className="bg-orbs" aria-hidden="true">
          <div className="bg-orb bg-orb-1" />
          <div className="bg-orb bg-orb-2" />
        </div>
        <AuthGate
          onAuthenticated={(newSession) => {
            saveSession(newSession);
            setSession(newSession);
            setGroup(getGroupByCode(newSession.groupCode));
          }}
          onOpenCustomizer={() => setShowCustomizer(true)}
        />
        {showCustomizer && (
          <ThemeCustomizer
            config={themeConfig}
            onChange={setThemeConfig}
            onClose={() => setShowCustomizer(false)}
          />
        )}
      </>
    );
  }

  const adminEmail = (group.adminEmail || group.members[0]?.email || '').toLowerCase();
  const isAdmin = session.email.trim().toLowerCase() === adminEmail;
  const adminMember = group.members.find((m) => m.email.toLowerCase() === adminEmail);

  const unlockedDayCount = getUnlockedDayCountForDate(now);
  const unlockedTestRunCount = getUnlockedTestRunCountForDate(now);
  const after8PM = isComputerAfter8PM(now);
  const hasPendingRequest = hasMemberPendingRequest(group, session.email);
  const formattedClock = now.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const userApprovedList = getMemberApprovedContributions(group, session.email);
  const userApprovedTotal = getMemberApprovedTotal(group, session.email);
  const pendingContributions = group.contributions.filter((c) => c.status === 'pending');

  const activeDayIndex = unlockedDayCount > 0 ? unlockedDayCount : 1;
  const todayAmount = group.dailySchedule[activeDayIndex - 1] ?? 2;
  const todayDateLabel = getJan2027DateLabel(activeDayIndex);

  function handleLogout() {
    saveSession(null);
    setSession(null);
    setGroup(null);
  }

  function handleCopyCode() {
    navigator.clipboard?.writeText(group!.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  function handleSubmitContribution(payload: {
    name: string;
    email: string;
    amount: number;
    proofScreenshot: string;
  }) {
    if (!submitTarget) return;

    const newContribution: Contribution = {
      id: `contrib-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dayKey: submitTarget.dayKey,
      isTestRun: submitTarget.isTestRun,
      dayIndex: submitTarget.dayIndex,
      dateLabel: submitTarget.dateLabel,
      memberName: payload.name,
      memberEmail: payload.email,
      amount: payload.amount,
      proofScreenshot: payload.proofScreenshot,
      status: 'pending',
      createdAt: `${submitTarget.dateLabel} • ${nowTimeLabel(now)}`,
    };

    playNudgeSound(soundEnabled);
    updateGroup((prev) => ({
      ...prev,
      contributions: [newContribution, ...prev.contributions],
      feed: [
        {
          id: `f-${Date.now()}`,
          type: 'submit',
          actorName: payload.name,
          message: `submitted ${submitTarget.isTestRun ? 'Test Run ' : ''}${CURRENCY}${payload.amount} for ${submitTarget.dateLabel} — awaiting Admin approval!`,
          timestamp: nowTimeLabel(now),
        },
        ...prev.feed.slice(0, 24),
      ],
    }));
    setSubmitTarget(null);
  }

  function handleApproveContribution(c: Contribution) {
    if (!session || !canApproveContribution(c, session.email, adminEmail)) return;

    playCoinDropSound(soundEnabled);
    triggerConfetti();
    if (!c.isTestRun) {
      setTimeout(() => playBossHitSound(soundEnabled), 90);
      triggerBossHit(c.amount);
    }

    updateGroup((prev) => {
      const updatedContributions = prev.contributions.map((item) =>
        item.id === c.id
          ? {
              ...item,
              status: 'approved' as const,
              approvedByName: session.name,
              approvedByEmail: session.email,
            }
          : item
      );

      const updatedMembers = prev.members.map((m) =>
        m.email.toLowerCase() === c.memberEmail.toLowerCase()
          ? { ...m, streak: m.streak + 1, missedDay: false }
          : m
      );

      return {
        ...prev,
        members: updatedMembers,
        contributions: updatedContributions,
        feed: [
          {
            id: `f-${Date.now()}`,
            type: 'approve',
            actorName: `${session.name} (Admin)`,
            message: c.isTestRun
              ? `accepted ${c.memberName}'s Test Run ${CURRENCY}${c.amount} (${c.dateLabel}) — 0 Boss DMG.`
              : `approved ${c.memberName}'s ${CURRENCY}${c.amount} (${c.dateLabel})! Demon took ${c.amount} DMG!`,
            timestamp: nowTimeLabel(now),
          },
          ...prev.feed.slice(0, 24),
        ],
      };
    });
  }

  function handleRejectContribution(c: Contribution) {
    if (!session || !canApproveContribution(c, session.email, adminEmail)) return;
    playNudgeSound(soundEnabled);

    updateGroup((prev) => ({
      ...prev,
      contributions: prev.contributions.map((item) =>
        item.id === c.id ? { ...item, status: 'rejected' as const } : item
      ),
      feed: [
        {
          id: `f-${Date.now()}`,
          type: 'reject',
          actorName: `${session.name} (Admin)`,
          message: `rejected ${c.memberName}'s ${CURRENCY}${c.amount} (${c.dateLabel}) — please re-upload clear proof.`,
          timestamp: nowTimeLabel(now),
        },
        ...prev.feed.slice(0, 24),
      ],
    }));
  }

  function handleNudge(memberEmail: string, memberName: string) {
    playNudgeSound(soundEnabled);
    updateGroup((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.email === memberEmail ? { ...m, nudgedToday: true } : m
      ),
      feed: [
        {
          id: `nudge-${Date.now()}`,
          type: 'nudge',
          actorName: session!.name,
          message: `nudged ${memberName} to upload today's ${CURRENCY}${todayAmount} proof! 🔔`,
          timestamp: nowTimeLabel(now),
        },
        ...prev.feed.slice(0, 24),
      ],
    }));
  }

  function handleUseShield(memberEmail: string, memberName: string) {
    if (group!.shieldsRemaining <= 0) return;
    playNudgeSound(soundEnabled);
    updateGroup((prev) => ({
      ...prev,
      shieldsRemaining: prev.shieldsRemaining - 1,
      members: prev.members.map((m) =>
        m.email === memberEmail ? { ...m, missedDay: false } : m
      ),
      feed: [
        {
          id: `shield-${Date.now()}`,
          type: 'shield',
          actorName: session!.name,
          message: `used a Shared Streak Shield for ${memberName}! 🛡️`,
          timestamp: nowTimeLabel(now),
        },
        ...prev.feed.slice(0, 24),
      ],
    }));
  }

  return (
    <>
      <div className="bg-orbs" aria-hidden="true">
        <div className="bg-orb bg-orb-1" />
        <div className="bg-orb bg-orb-2" />
      </div>

      {confettiKey > 0 && (
        <div className="confetti-layer" key={confettiKey} aria-hidden="true">
          {Array.from({ length: 24 }).map((_, i) => (
            <span
              key={i}
              className="confetti-piece"
              style={{
                left: `${(i * 4.1 + 2) % 98}%`,
                background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                animationDelay: `${(i % 6) * 0.06}s`,
              }}
            />
          ))}
        </div>
      )}

      <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">₹</div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h1 style={{ margin: 0 }}>{group.name}</h1>
              {isAdmin && (
                <span className="badge accent">
                  <Crown size={12} /> Group Admin
                </span>
              )}
            </div>
            <div className="brand-sub">
              Logged in as <strong>{session.name}</strong> ({session.email})
            </div>
          </div>
        </div>

        <div className="topbar-controls">
          <span className="pill-btn" title="Synced with your computer date & time">
            <Clock size={14} /> {formattedClock}
          </span>

          <button className="pill-btn active" onClick={handleCopyCode} title="Copy Group Invite Code">
            <Copy size={14} /> Code: {group.code} {copiedCode ? '(Copied!)' : ''}
          </button>

          <button className="pill-btn" onClick={() => setShowCustomizer(true)}>
            <Palette size={15} /> Customize
          </button>

          <button className="pill-btn" onClick={() => setSoundEnabled((s) => !s)}>
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>

          <button className="pill-btn" onClick={refreshGroupFromStorage} title="Sync group state">
            <RefreshCw size={15} /> Sync
          </button>

          <button className="pill-btn" onClick={handleLogout} title="Switch user or group">
            <LogOut size={15} /> Switch / Logout
          </button>
        </div>
      </header>

      {/* Hero Row */}
      <section className="hero-grid">
        <BossCard
          currency={CURRENCY}
          squadTotalSaved={squadTotalSaved}
          demonMaxHp={demonMaxHp}
          bossRemainingHp={bossRemainingHp}
          memberCount={group.members.length}
          lastDamage={lastDamage}
          isHit={bossHit}
        />

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">🎯 Shared Goal Visualizer</h2>
            <span className="badge accent">{squadProgressPct}% Funded</span>
          </div>

          <div className="goal-frame">
            <GoalArtwork preset={group.goalPreset} blurPx={goalBlurPx} />
            <div className="goal-overlay">
              <input
                className="goal-input"
                value={group.goalName}
                onChange={(e) => updateGroup((prev) => ({ ...prev, goalName: e.target.value }))}
                aria-label="Shared goal name"
              />
              <div style={{ fontSize: '0.76rem', color: '#e2e8f0', marginTop: 4 }}>
                {getGoalStageLabel(squadProgressPct)}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            {GOAL_PRESETS.map((p) => (
              <button
                key={p.id}
                className={`action-btn ${group.goalPreset === p.id ? 'shield' : ''}`}
                onClick={() =>
                  updateGroup((prev) => ({
                    ...prev,
                    goalPreset: p.id,
                    goalName: p.defaultName,
                  }))
                }
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="milestone-pills">
            {[25, 50, 75, 100].map((pct) => (
              <div
                key={pct}
                className={`milestone-pill ${squadProgressPct >= pct ? 'reached' : ''}`}
              >
                {squadProgressPct >= pct ? '✓ ' : ''}
                {pct}%
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Workspace */}
      <main className="main-grid">
        {/* Left: Test Runs (Dec 24-31) + Jan 1-31, 2027 Grid */}
        <div className="stack">
          {hasPendingRequest && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                background: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid rgba(245, 158, 11, 0.45)',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
            >
              ⏳ You have <strong>1 pending request</strong> awaiting Admin review. Only 1 request can be open at a time — once accepted (stays closed) or rejected (you can retry), you can submit again.
            </div>
          )}

          {/* Pre-Season Test Runs: Dec 24 - Dec 31, 2026 */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">🧪 Test Runs (Dec 24 – Dec 31, 2026)</h2>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Warm-up ₹24 → ₹31 • Deals <strong>0 damage</strong> to the Demon Boss
                </div>
              </div>
              <span className="badge">0 Boss DMG</span>
            </div>

            <div className="tile-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
              {TEST_RUN_SCHEDULE.map((t, idx) => {
                const isRevealed = idx + 1 <= unlockedTestRunCount;
                const status = getTileContributionStatus(group, session.email, t.dayKey);
                const isApproved = status === 'approved';
                const isPending = status === 'pending';
                const isRejected = status === 'rejected';
                const canClick = isRevealed && !isApproved && !isPending && !hasPendingRequest;

                const cls = [
                  'ap-tile',
                  isApproved ? 'completed' : canClick ? 'available' : 'locked',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <button
                    key={t.dayKey}
                    className={cls}
                    style={{ aspectRatio: 'auto', padding: '12px 8px' }}
                    disabled={!canClick}
                    onClick={() =>
                      setSubmitTarget({
                        dayKey: t.dayKey,
                        dayIndex: t.dayOfMonth,
                        dateLabel: t.dateLabel,
                        amount: t.amount,
                        isTestRun: true,
                      })
                    }
                    title={
                      !isRevealed
                        ? `Unlocks on ${t.dateLabel}`
                        : isApproved
                        ? `${t.dateLabel}: Accepted (Closed)`
                        : isPending
                        ? `${t.dateLabel}: Pending Admin review`
                        : hasPendingRequest
                        ? 'Wait for your current pending request to be accepted or rejected'
                        : isRejected
                        ? `${t.dateLabel}: Rejected — tap to retry!`
                        : `Submit Test Run ${t.dateLabel} (${CURRENCY}${t.amount}, 0 Boss DMG)`
                    }
                  >
                    {isApproved && <span className="tile-badge">✓</span>}
                    {isPending && <span className="tile-badge">⏳</span>}
                    {isRejected && <span className="tile-badge">↻</span>}
                    <span className="tile-day">Dec {t.dayOfMonth}</span>
                    <span className="tile-val">{isRevealed ? `${CURRENCY}${t.amount}` : '🔒'}</span>
                    {isRejected && (
                      <span style={{ fontSize: '0.62rem', color: '#fbbf24', fontWeight: 700 }}>
                        Retry
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Main Season: Jan 1 - Jan 31, 2027 */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">📅 Jan 1 – Jan 31, 2027 Random Daily Drops</h2>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Your approved total: <strong>{CURRENCY}{userApprovedTotal}</strong> / {CURRENCY}{PERSONAL_TARGET} ({userApprovedList.length}/31 days approved)
                </div>
              </div>

              {unlockedDayCount > 0 ? (
                <button
                  className="pill-btn active"
                  disabled={hasPendingRequest}
                  onClick={() =>
                    setSubmitTarget({
                      dayKey: `jan-${activeDayIndex}`,
                      dayIndex: activeDayIndex,
                      dateLabel: todayDateLabel,
                      amount: todayAmount,
                      isTestRun: false,
                    })
                  }
                >
                  Submit {todayDateLabel} ({CURRENCY}{todayAmount})
                </button>
              ) : (
                <span className="badge warning">Starts Jan 1, 2027</span>
              )}
            </div>

            <div
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: unlockedDayCount > 0 ? 'var(--accent-soft)' : 'rgba(245, 158, 11, 0.14)',
                border: `1px solid ${unlockedDayCount > 0 ? 'var(--accent)' : 'rgba(245, 158, 11, 0.4)'}`,
                fontSize: '0.8rem',
                marginBottom: 14,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              {unlockedDayCount > 0 ? (
                <span>
                  🎲 Today ({todayDateLabel}) random draw: <strong>{CURRENCY}{todayAmount}</strong>
                </span>
              ) : (
                <span>
                  ⏳ Synced to computer date ({formattedClock}). Main tiles unlock on <strong>Jan 1, 2027</strong>.
                </span>
              )}
              <span style={{ color: 'var(--text-muted)', fontSize: '0.74rem' }}>
                1 random tile/day • Admin approval required to count
              </span>
            </div>

            <div className="tile-grid">
              {group.dailySchedule.map((val, idx) => {
                const dayNum = idx + 1;
                const dayKey = `jan-${dayNum}`;
                const isRevealed = dayNum <= unlockedDayCount;
                const status = getTileContributionStatus(group, session.email, dayKey, dayNum);
                const isApproved = status === 'approved';
                const isPending = status === 'pending';
                const isRejected = status === 'rejected';
                const canClick = isRevealed && !isApproved && !isPending && !hasPendingRequest;
                const isTough = val >= 50;

                const cls = [
                  'ap-tile',
                  isApproved ? 'completed' : canClick ? 'available' : 'locked',
                  isTough ? 'tough' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <button
                    key={dayNum}
                    className={cls}
                    disabled={!canClick}
                    onClick={() =>
                      setSubmitTarget({
                        dayKey,
                        dayIndex: dayNum,
                        dateLabel: getJan2027DateLabel(dayNum),
                        amount: val,
                        isTestRun: false,
                      })
                    }
                    title={
                      !isRevealed
                        ? `Unlocks on Jan ${dayNum}, 2027`
                        : isApproved
                        ? `Jan ${dayNum}: Accepted (Closed)`
                        : isPending
                        ? `Jan ${dayNum}: Pending Admin approval`
                        : hasPendingRequest
                        ? 'Wait for your current pending request to be accepted or rejected'
                        : isRejected
                        ? `Jan ${dayNum}: Rejected — tap to retry!`
                        : `Submit Jan ${dayNum}, 2027 (${CURRENCY}${val})`
                    }
                  >
                    {isTough && isRevealed && !isApproved && <span className="tile-badge">🔥</span>}
                    {isApproved && <span className="tile-badge">✓</span>}
                    {isPending && <span className="tile-badge">⏳</span>}
                    {isRejected && <span className="tile-badge">↻</span>}
                    <span className="tile-day">Jan {dayNum}</span>
                    <span className="tile-val">{isRevealed ? `${CURRENCY}${val}` : '🔒'}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Admin Approvals, Squad, Loot, Feed */}
        <div className="stack">
          {/* Admin Approval Queue */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">
                <Crown size={17} color="#facc15" /> Admin Approval Queue
              </h2>
              <span className={`badge ${pendingContributions.length > 0 ? 'warning' : 'accent'}`}>
                {pendingContributions.length} Pending
              </span>
            </div>

            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: 10 }}>
              Group Admin: <strong>{adminMember?.name ?? adminEmail}</strong> ({isAdmin ? 'You' : 'Creator'})
            </div>

            {pendingContributions.length === 0 ? (
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                No pending transactions right now.
              </div>
            ) : (
              <div className="member-list">
                {pendingContributions.map((c) => {
                  const canAct = canApproveContribution(c, session.email, adminEmail);
                  return (
                    <div key={c.id} className="approval-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div>
                          <strong style={{ fontSize: '0.9rem' }}>
                            {c.memberName} {c.isTestRun && <span className="badge">Test Run • 0 DMG</span>}
                          </strong>
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                            {c.memberEmail} • {c.dateLabel}
                          </div>
                        </div>
                        <span className="badge warning">{CURRENCY}{c.amount}</span>
                      </div>

                      <img
                        src={c.proofScreenshot}
                        alt={`Proof by ${c.memberName}`}
                        className="approval-thumb"
                        onClick={() => setPreviewImage(c.proofScreenshot)}
                        title="Click to enlarge proof screenshot"
                      />

                      {canAct ? (
                        <div className="member-actions">
                          <button
                            className="action-btn shield"
                            onClick={() => handleApproveContribution(c)}
                          >
                            <ShieldCheck size={13} /> Accept ({CURRENCY}{c.amount})
                          </button>
                          <button
                            className="action-btn nudge"
                            onClick={() => handleRejectContribution(c)}
                          >
                            <XCircle size={13} /> Reject
                          </button>
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          ⏳ Awaiting Group Admin ({adminMember?.name ?? adminEmail}) to accept or reject.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Squad Members & Shields */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">🤝 Squad ({group.members.length} Members)</h2>
              <span className="badge accent">🔥 {group.groupStreak}d Streak</span>
            </div>

            <div className="shield-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 700 }}>
                <Shield size={18} color="#38bdf8" />
                Shared Streak Shields
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {Array.from({ length: group.maxShields }).map((_, i) => (
                  <span
                    key={i}
                    className={`badge ${i < group.shieldsRemaining ? 'accent' : ''}`}
                    style={{ opacity: i < group.shieldsRemaining ? 1 : 0.4 }}
                  >
                    🛡️ {i < group.shieldsRemaining ? 'Ready' : 'Used'}
                  </span>
                ))}
              </div>
            </div>

            <div className="member-list">
              {group.members.map((m) => {
                const approvedTotal = getMemberApprovedTotal(group, m.email);
                const pct = Math.min(100, Math.round((approvedTotal / PERSONAL_TARGET) * 100));
                const isSelf = m.email.toLowerCase() === session.email.toLowerCase();
                const isMemberAdmin = m.email.toLowerCase() === adminEmail;
                const approvedToday =
                  unlockedDayCount > 0 &&
                  group.contributions.some(
                    (c) =>
                      c.dayIndex === unlockedDayCount &&
                      c.memberEmail.toLowerCase() === m.email.toLowerCase() &&
                      c.status === 'approved'
                  );

                return (
                  <div key={m.email} className="member-card">
                    <div className="member-top">
                      <div className="member-info">
                        <div className="member-avatar">{m.avatar}</div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                            {m.name} {isSelf && '(You)'}
                            {isMemberAdmin && (
                              <span className="badge accent" style={{ padding: '2px 6px', fontSize: '0.66rem' }}>
                                Admin
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                            {CURRENCY}{approvedTotal} / {CURRENCY}{PERSONAL_TARGET} • {m.streak}d streak
                          </div>
                        </div>
                      </div>

                      {approvedToday ? (
                        <span className="badge accent">
                          <CheckCircle2 size={12} /> Approved
                        </span>
                      ) : (
                        <span className="badge warning">Pending</span>
                      )}
                    </div>

                    <div className="member-bar-track">
                      <div
                        className="member-bar-fill"
                        style={{ width: `${pct}%`, background: m.color }}
                      />
                    </div>

                    {!isSelf && (
                      <div className="member-actions">
                        {!approvedToday && unlockedDayCount > 0 && (
                          <button
                            className={`action-btn ${after8PM ? 'nudge' : ''}`}
                            disabled={m.nudgedToday}
                            onClick={() => handleNudge(m.email, m.name)}
                          >
                            <BellRing size={12} />
                            {m.nudgedToday ? 'Nudged' : after8PM ? 'Nudge (8PM+)' : 'Nudge'}
                          </button>
                        )}

                        {m.missedDay && (
                          <button
                            className="action-btn shield"
                            disabled={group.shieldsRemaining <= 0}
                            onClick={() => handleUseShield(m.email, m.name)}
                          >
                            <HeartHandshake size={12} /> Use Shield
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Milestone Loot Boxes */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">🎁 Milestone Loot Boxes</h2>
              <span className="badge">{unlockedMilestones.length}/3 Unlocked</span>
            </div>

            <div className="loot-grid">
              {MILESTONES.map((m) => {
                const isUnlocked = unlockedIds.has(m.id);
                return (
                  <button
                    key={m.id}
                    className={`loot-box ${isUnlocked ? 'unlocked' : ''}`}
                    disabled={!isUnlocked}
                    onClick={() => {
                      playLootUnlockSound(soundEnabled);
                      setActiveLootModal(m);
                    }}
                  >
                    <Gift size={22} color={isUnlocked ? 'var(--accent)' : 'var(--text-muted)'} />
                    <div style={{ fontWeight: 700, fontSize: '0.78rem' }}>{m.title}</div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{m.subtitle}</div>
                    <span className={`badge ${isUnlocked ? 'accent' : ''}`} style={{ fontSize: '0.66rem' }}>
                      {isUnlocked ? 'Tap to Open!' : 'Locked'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Activity Feed */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">📣 Synced Squad Feed</h2>
              <span className="badge">Live</span>
            </div>

            <div className="feed-list">
              {group.feed.map((ev) => (
                <div key={ev.id} className="feed-item">
                  <div>
                    <strong>{ev.actorName}</strong> {ev.message}
                  </div>
                  <span className="feed-time">{ev.timestamp}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Contribution Submission Modal */}
      {submitTarget !== null && (
        <ContributionModal
          dayIndex={submitTarget.dayIndex}
          dateLabel={submitTarget.dateLabel}
          defaultName={session.name}
          defaultEmail={session.email}
          defaultAmount={submitTarget.amount}
          onClose={() => setSubmitTarget(null)}
          onSubmit={handleSubmitContribution}
        />
      )}

      {/* Fullscreen Proof Preview */}
      {previewImage && (
        <div className="modal-backdrop" onClick={() => setPreviewImage(null)}>
          <div className="modal-card" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Proof Screenshot</h3>
            <img
              src={previewImage}
              alt="Proof Full Preview"
              style={{ width: '100%', borderRadius: 12, marginBottom: 14 }}
            />
            <button className="pill-btn" onClick={() => setPreviewImage(null)}>
              Close
            </button>
          </div>
        </div>
      )}

      {/* Loot Box Modal */}
      {activeLootModal && (
        <div className="modal-backdrop" onClick={() => setActiveLootModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>🎁✨</div>
            <h2 style={{ margin: '0 0 6px' }}>{activeLootModal.rewardBadge}</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '0 0 14px' }}>
              {activeLootModal.subtitle}
            </p>
            <div
              style={{
                padding: '12px',
                borderRadius: 12,
                background: 'var(--accent-soft)',
                border: '1px solid var(--accent)',
                marginBottom: 18,
                fontWeight: 600,
                fontSize: '0.88rem',
              }}
            >
              Reward: {activeLootModal.rewardPerk}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="pill-btn" onClick={() => setActiveLootModal(null)}>
                Awesome!
              </button>
            </div>
          </div>
        </div>
      )}

      {showCustomizer && (
        <ThemeCustomizer
          config={themeConfig}
          onChange={setThemeConfig}
          onClose={() => setShowCustomizer(false)}
        />
      )}
    </div>
    </>
  );
}
