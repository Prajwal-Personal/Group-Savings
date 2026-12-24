import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Share2,
  PiggyBank,
  CalendarDays,
  FlaskConical,
  UsersRound,
  Activity,
  LockKeyhole,
  BellRing,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Gift,
  HeartHandshake,
  LogOut,
  Palette,
  Shield,
  ShieldCheck,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { BossCard } from './components/BossCard';
import { ContributionModal } from './components/ContributionModal';
import { ThemeCustomizer } from './components/ThemeCustomizer';
import { Contribution, GroupData, LootMilestone, ThemeCustomization, UserSession } from './types';
import {
  CURRENCY,
  MILESTONES,
  PERSONAL_TARGET,
  TEST_RUN_SCHEDULE,
  canSubmit,
  withStreaks,
  canApproveContribution,
  getDemonMaxHp,
  getDemonRemainingHp,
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
import { loadThemeConfig, saveThemeConfig } from './utils/groupSync';
import {auth} from './utils/firebase';
import { watchGroup, submitProof, decide, reactToMember, indiaTime } from './utils/cloud';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { playBossHitSound, playCoinDropSound, playLootUnlockSound, playNudgeSound } from './utils/sound';

const CONFETTI_COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#ec4899', '#8b5cf6', '#facc15'];

interface SubmitTarget {
  dayKey: string;
  dayIndex: number;
  dateLabel: string;
  amount: number;
  isTestRun: boolean;
}

export default function App() {
  const [user, setUser] = useState<User | null>();
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  if (user === undefined)
    return (
      <main className="welcome" role="status">
        Connecting to SquadStash…
      </main>
    );
  return <Workspace key={user?.uid ?? 'guest'} user={user} />;
}
function Workspace({ user }: { user: User | null }) {
  const [code, setCode] = useState(() => {
    try {
      return user ? (sessionStorage.getItem('squad:' + user.uid) ?? '') : '';
    } catch {
      return '';
    }
  });
  useEffect(() => {
    if (!user) return;
    try {
      if (code) sessionStorage.setItem('squad:' + user.uid, code);
      else sessionStorage.removeItem('squad:' + user.uid);
    } catch {
      /* optional tab preference */
    }
  }, [user, code]);
  const [stored, setGroup] = useState<GroupData | null>(null);
  const [live, setLive] = useState(false);
  const [failed, setFailed] = useState(false);
  const me = stored?.members.find((m) => m.uid === user?.uid);
  const session: UserSession | null =
    user && me ? { uid: user.uid, name: me.name, groupCode: code } : null;
  const [now, setNow] = useState(indiaTime);
  const [themeConfig, setThemeConfig] = useState<ThemeCustomization>(() => loadThemeConfig());
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [confettiKey, setConfettiKey] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem('squadstash-muted') !== 'yes';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('squadstash-muted', soundEnabled ? 'no' : 'yes');
    } catch {
      /* Per-tab preference only. */
    }
  }, [soundEnabled]);
  const [bossHit, setBossHit] = useState(false);
  const [lastDamage, setLastDamage] = useState<number | null>(null);
  const [submitTarget, setSubmitTarget] = useState<SubmitTarget | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [activeLootModal, setActiveLootModal] = useState<LootMilestone | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const group = useMemo(() => stored && withStreaks(stored, now), [stored, now]);
  const [squadTab, setSquadTab] = useState(false);
  const swipeStart = useRef({ x: 0, y: 0 });
  const [notice, setNotice] = useState('');
  const timerRef = useRef<number>(0);
  function toast(message: string) {
    setNotice(message);
    clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setNotice(''), 3500);
  }
  useEffect(() => {
    const modal = document.querySelector<HTMLElement>('.modal-backdrop .modal-card');
    if (!modal) return;
    const previous = document.activeElement as HTMLElement;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', modal.querySelector('h2,h3')?.textContent || 'Details');
    const controls = () =>
      Array.from(modal.querySelectorAll<HTMLElement>('button:enabled,input:enabled'));
    controls()[0]?.focus();
    function handle(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSubmitTarget(null);
        setShowCustomizer(false);
        setPreviewImage(null);
        setActiveLootModal(null);
      }
      if (e.key === 'Tab') {
        const items = controls(),
          first = items[0],
          last = items[items.length - 1];
        if (document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first)?.focus();
        }
      }
    }
    document.addEventListener('keydown', handle);
    return () => {
      document.removeEventListener('keydown', handle);
      previous?.focus();
    };
  }, [submitTarget, showCustomizer, previewImage, activeLootModal]);

  useEffect(() => {
    if (!user || !code) return;
    return watchGroup(
      code,
      user.uid,
      (data, online) => {
        setGroup(data);
        setLive(online);
      },
      () => setFailed(true),
    );
  }, [user, code]);
  const previous = useRef<GroupData | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = stored;
    if (!stored || !before || !user) return;
    if (previewImage && !stored.contributions.some((c) => c.proofScreenshot === previewImage))
      setPreviewImage(null);
    for (const c of stored.contributions) {
      if (!before.contributions.some((old) => old.id === c.id && old.status === 'pending')) continue;
      if (c.status === 'rejected' && c.memberUid === user.uid)
        toast('Submission declined. You can try again.');
      if (c.status !== 'approved') continue;
      const badges = getUnlockedMilestonesForMember(stored, c.memberUid);
      const reward =
        getDemonRemainingHp(stored) === 0
          ? '🏆 Goal reached!'
          : badges.length > getUnlockedMilestonesForMember(before, c.memberUid).length
            ? c.memberName + ' earned ' + badges[badges.length - 1].rewardBadge
            : '';
      toast(
        reward ||
          (c.isTestRun ? 'Practice approved!' : '₹' + c.amount + ' added to ' + stored.goalName + '!'),
      );
      triggerConfetti();
      playCoinDropSound(soundEnabled);
      if (!c.isTestRun) {
        triggerBossHit(c.amount);
        setTimeout(() => playBossHitSound(soundEnabled), 90);
      }
    }
  }, [stored, user]);
  useEffect(() => {
    const timer = setInterval(() => setNow(indiaTime()), 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--bg-1', themeConfig.bg1);
    root.style.setProperty('--bg-2', themeConfig.bg2);
    root.style.setProperty('--accent', themeConfig.accent);
    root.style.setProperty('--accent-2', themeConfig.accent2);
    root.setAttribute('data-mode', themeConfig.isDark ? 'dark' : 'light');
    root.setAttribute('data-card-style', themeConfig.cardStyle);
    root.setAttribute('data-animations', themeConfig.animationsEnabled ? 'on' : 'off');
    saveThemeConfig(themeConfig);
  }, [themeConfig]);

  function triggerBossHit(amount: number) {
    setLastDamage(amount);
    setBossHit(false);
    requestAnimationFrame(() => setBossHit(true));
    setTimeout(() => setBossHit(false), 600);
  }

  function triggerConfetti() {
    if (!themeConfig.animationsEnabled) return;

    const key = Date.now();
    setConfettiKey(key);
    setTimeout(() => setConfettiKey((current) => (current === key ? 0 : current)), 2200);
  }

  const squadTotalSaved = useMemo(() => (group ? getSquadApprovedTotal(group) : 0), [group]);
  const demonMaxHp = useMemo(
    () => (group ? getDemonMaxHp(group.members.length) : PERSONAL_TARGET),
    [group],
  );
  const bossRemainingHp = useMemo(() => (group ? getDemonRemainingHp(group) : PERSONAL_TARGET), [group]);

  const unlockedMilestones = useMemo(
    () => (group && session ? getUnlockedMilestonesForMember(group, session.uid) : []),
    [group, session],
  );
  const unlockedIds = new Set(unlockedMilestones.map((m) => m.id));

  function switchGroup() {
    setCode('');
    setGroup(null);
    setLive(false);
    setFailed(false);
    setSquadTab(false);
    setNotice('');
    setCopiedCode(false);
    setSubmitTarget(null);
    setPreviewImage(null);
    setActiveLootModal(null);
  }
  if (code && (failed || !session || !group))
    return (
      <main className="welcome">
        <section className="auth-card" style={{ margin: 'auto' }}>
          <h2>{failed ? 'Could not connect' : 'Opening group…'}</h2>
          <p>{failed ? 'Check your internet connection and try again.' : ''}</p>
          <button className="pill-btn" onClick={switchGroup}>
            My groups
          </button>
        </section>
      </main>
    );
  if (!session || !group) {
    return (
      <>
        <div className="bg-orbs" aria-hidden="true">
          <div className="bg-orb bg-orb-1" />
          <div className="bg-orb bg-orb-2" />
        </div>
        <AuthGate
          user={user}
          onAuthenticated={(next) => {
            setCode(next);
            triggerConfetti();
            window.scrollTo(0, 0);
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

  const adminUid = group.adminUid || group.members[0]?.uid || '';
  const isAdmin = session.uid.trim() === adminUid;
  const adminMember = group.members.find((m) => m.uid === adminUid);

  const unlockedDayCount = getUnlockedDayCountForDate(now);
  const unlockedTestRunCount = getUnlockedTestRunCountForDate(now);
  const after8PM = isComputerAfter8PM(now);
  const hasPendingRequest = hasMemberPendingRequest(group, session.uid);
  const formattedClock = now.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const userApprovedList = getMemberApprovedContributions(group, session.uid);
  const userApprovedTotal = getMemberApprovedTotal(group, session.uid);
  const pendingContributions = group.contributions.filter(
    (c) => c.status === 'pending' && (isAdmin || c.memberUid === session.uid),
  );

  const activeDayIndex = unlockedDayCount > 0 ? unlockedDayCount : 1;
  const todayAmount = group.dailySchedule[activeDayIndex - 1] ?? 2;
  const todayDateLabel = getJan2027DateLabel(activeDayIndex);

  const inJanuary = now.getFullYear() === 2027 && now.getMonth() === 0;
  const shieldDay = inJanuary ? unlockedDayCount - 1 : unlockedDayCount;
  async function share() {
    try {
      await navigator.share({
        title: 'SquadStash',
        text: 'Join ' + group!.name + ' on SquadStash with code ' + code,
        url: location.origin,
      });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') await handleCopyCode();
    }
  }
  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(group!.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      toast('Copy this group code manually • ' + group!.code);
    }
  }

  async function save(work: () => Promise<void>) {
    if (!navigator.onLine || !live) {
      toast('Wait for a live connection and try again.');
      return false;
    }
    try {
      await work();
      return true;
    } catch {
      toast('Update failed. Check the latest group activity and try again.');
      return false;
    }
  }
  async function handleSubmitContribution(proof: string) {
    if (!submitTarget || !session || !group) return;
    const { dayIndex, isTestRun } = submitTarget;
    if (!canSubmit(group, session.uid, dayIndex, isTestRun, indiaTime())) {
      setSubmitTarget(null);
      toast('This day is unavailable.');
      return;
    }
    if (await save(() => submitProof(code, session.uid, dayIndex, isTestRun, proof))) {
      setSubmitTarget(null);
      toast('Submitted for admin review');
      playNudgeSound(soundEnabled);
    }
  }
  async function review(c: Contribution, approve: boolean) {
    if (!isAdmin || !c.proofScreenshot) return;
    if ((await save(() => decide(code, c, approve))) && !approve)
      toast('Rejected. The member can retry.');
  }
  async function action(target: string, kind: 'nudge' | 'shield') {
    if (!group || !session) return;
    if (
      await save(() =>
        reactToMember(
          group,
          session.uid,
          target,
          kind,
          kind === 'shield' ? shieldDay : unlockedDayCount,
        ),
      )
    )
      playNudgeSound(soundEnabled);
  }
  return (
    <>
      <div className="bg-orbs" aria-hidden="true">
        <div className="bg-orb bg-orb-1" />
        <div className="bg-orb bg-orb-2" />
      </div>

      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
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
            <div className="brand-badge">
              <PiggyBank />
            </div>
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
                Logged in as <strong>{session.name}</strong> ({user?.email})
              </div>
            </div>
          </div>

          <div className="topbar-controls">
            <span role="status" className={live ? 'badge accent' : 'badge warning'}>
              {live ? '● Live' : 'Reconnecting…'}
            </span>
            <span className="pill-btn" title="India Standard Time">
              <Clock size={14} /> {formattedClock} IST
            </span>

            <button className="pill-btn active" onClick={handleCopyCode} title="Copy Group Invite Code">
              <Copy size={14} /> Code: {group.code} {copiedCode ? '(Copied!)' : ''}
            </button>

            {typeof navigator.share === 'function' && (
              <button className="pill-btn" onClick={share}>
                <Share2 size={15} />
                Share invite
              </button>
            )}
            <button
              className="pill-btn active"
              onClick={() => setShowCustomizer(true)}
              title="Customize colors & background"
            >
              <Palette size={15} /> Theme
            </button>

            <button
              className="pill-btn"
              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
              onClick={() => setSoundEnabled((s) => !s)}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>

            <button className="pill-btn" onClick={switchGroup}>
              <UsersRound size={15} />
              My groups
            </button>
            <button
              className="pill-btn"
              onClick={() => {
                switchGroup();
                void signOut(auth);
              }}
            >
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </header>

        {/* Hero Row: Squad Demon Boss */}
        <section className="hero-grid">
          <BossCard
            goal={group.goalName}
            currency={CURRENCY}
            squadTotalSaved={squadTotalSaved}
            demonMaxHp={demonMaxHp}
            bossRemainingHp={bossRemainingHp}
            memberCount={group.members.length}
            lastDamage={lastDamage}
            isHit={bossHit}
          />
        </section>

        {/* Main Workspace */}
        <nav className="mobile-tabs switcher" aria-label="Dashboard">
          <button aria-pressed={!squadTab} onClick={() => setSquadTab(false)}>
            <CalendarDays /> Challenge
          </button>
          <button aria-pressed={squadTab} onClick={() => setSquadTab(true)}>
            <UsersRound /> Squad{' '}
            {pendingContributions.length > 0 && (
              <span className="badge">{pendingContributions.length}</span>
            )}
          </button>
        </nav>
        <main
          className="main-grid"
          data-squad={squadTab}
          onTouchStart={(e) => {
            const t = e.touches[0];
            swipeStart.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const t = e.changedTouches[0],
              dx = t.clientX - swipeStart.current.x;
            if (
              window.innerWidth <= 1024 &&
              Math.abs(dx) > 80 &&
              Math.abs(t.clientY - swipeStart.current.y) < 40
            ) {
              setSquadTab(dx < 0);
              document.querySelector('.mobile-tabs')?.scrollIntoView({ block: 'nearest' });
            }
          }}
        >
          {/* Left: Test Runs (Dec 24-31) + Jan 1-31, 2027 Grid */}
          <div className="stack schedule">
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
                Your submission is awaiting review.{' '}
                {isAdmin ? (
                  <button
                    className="pill-btn"
                    onClick={() => {
                      setSquadTab(true);
                      requestAnimationFrame(() =>
                        document.getElementById('review')?.scrollIntoView({ block: 'center' }),
                      );
                    }}
                  >
                    Review now
                  </button>
                ) : (
                  'You can submit again after the admin responds.'
                )}
              </div>
            )}

            {/* Pre-Season Test Runs: Dec 24 - Dec 31, 2026 */}
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">
                    <FlaskConical size={19} /> December warm-up
                  </h2>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    Dec 24–31, 2026 · Practice submissions don’t count toward savings.
                  </div>
                </div>
                <span className="badge">Practice</span>
              </div>

              <div className="tile-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
                {TEST_RUN_SCHEDULE.map((t, idx) => {
                  const isRevealed = idx + 1 <= unlockedTestRunCount;
                  const status = getTileContributionStatus(group, session.uid, t.dayKey);
                  const isApproved = status === 'approved';
                  const isPending = status === 'pending';
                  const isRejected = status === 'rejected';
                  const canClick = isRevealed && !isApproved && !isPending && !hasPendingRequest;

                  const cls = ['ap-tile', isApproved ? 'completed' : canClick ? 'available' : 'locked']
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
                      <span className="tile-val">
                        {isRevealed ? `${CURRENCY}${t.amount}` : <LockKeyhole size={16} />}
                      </span>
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
            <section className="card" style={{ order: unlockedDayCount ? -1 : 0 }}>
              <div className="card-header">
                <div>
                  <h2 className="card-title">
                    <CalendarDays size={19} /> January 2027
                  </h2>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    Your approved total:{' '}
                    <strong>
                      {CURRENCY}
                      {userApprovedTotal}
                    </strong>{' '}
                    / {CURRENCY}
                    {PERSONAL_TARGET} ({userApprovedList.length}/31 days approved)
                  </div>
                </div>

                {unlockedDayCount > 0 ? (
                  <button
                    className="pill-btn active"
                    disabled={!canSubmit(group, session.uid, activeDayIndex, false, now)}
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
                    {getTileContributionStatus(
                      group,
                      session.uid,
                      'jan-' + activeDayIndex,
                      activeDayIndex,
                    ) === 'approved'
                      ? '✓ Approved'
                      : 'Submit ' + todayDateLabel + ' (₹' + todayAmount + ')'}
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
                    🎲 Draw ({todayDateLabel}) •{' '}
                    <strong>
                      {CURRENCY}
                      {todayAmount}
                    </strong>
                  </span>
                ) : (
                  <span>
                    ⏳ India time ({formattedClock}). Main tiles unlock on <strong>Jan 1, 2027</strong>.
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
                  const status = getTileContributionStatus(group, session.uid, dayKey, dayNum);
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
                      {isTough && isRevealed && status === 'none' && (
                        <span className="tile-badge">🔥</span>
                      )}
                      {isApproved && <span className="tile-badge">✓</span>}
                      {isPending && <span className="tile-badge">⏳</span>}
                      {isRejected && <span className="tile-badge">↻</span>}
                      <span className="tile-day">Jan {dayNum}</span>
                      <span className="tile-val">
                        {isRevealed ? `${CURRENCY}${val}` : <LockKeyhole size={16} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column: Admin Approvals, Squad, Loot, Feed */}
          <div className="stack">
            <section className="card" id="review">
              <div className="card-header">
                <h2 className="card-title">
                  <Crown size={17} color="#facc15" /> {isAdmin ? 'Admin review' : 'My submissions'}
                </h2>
                <span className={`badge ${pendingContributions.length > 0 ? 'warning' : 'accent'}`}>
                  {pendingContributions.length} Pending
                </span>
              </div>

              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: 10 }}>
                Group Admin: <strong>{adminMember?.name ?? adminUid}</strong> (
                {isAdmin ? 'You' : 'Creator'})
              </div>

              {pendingContributions.length === 0 ? (
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  No pending transactions right now.
                </div>
              ) : (
                <div className="member-list">
                  {pendingContributions.map((c) => {
                    const canAct = canApproveContribution(c, session.uid, adminUid);
                    return (
                      <div key={c.id} className="approval-card">
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <div>
                            <strong style={{ fontSize: '0.9rem' }}>
                              {c.memberName} · {c.memberUid.slice(0, 5)}{' '}
                              {c.isTestRun && <span className="badge">Test Run • 0 DMG</span>}
                            </strong>
                            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                              {c.dateLabel}
                            </div>
                          </div>
                          <span className="badge warning">
                            {CURRENCY}
                            {c.amount}
                          </span>
                        </div>

                        {!c.proofScreenshot ? (
                          <p>Loading proof…</p>
                        ) : (
                          <img
                            src={c.proofScreenshot}
                            alt={`Proof by ${c.memberName}`}
                            className="approval-thumb"
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') setPreviewImage(c.proofScreenshot);
                            }}
                            onClick={() => setPreviewImage(c.proofScreenshot)}
                            title="Click to enlarge proof screenshot"
                          />
                        )}

                        {canAct ? (
                          <div className="member-actions">
                            <button
                              className="action-btn shield"
                              disabled={!live || !c.proofScreenshot}
                              onClick={() => review(c, true)}
                            >
                              <ShieldCheck size={13} /> Accept ({CURRENCY}
                              {c.amount})
                            </button>
                            <button
                              className="action-btn nudge"
                              disabled={!live || !c.proofScreenshot}
                              onClick={() => review(c, false)}
                            >
                              <XCircle size={13} /> Reject
                            </button>
                          </div>
                        ) : (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            ⏳ Awaiting Group Admin ({adminMember?.name ?? adminUid}) to accept or
                            reject.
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
                <h2 className="card-title">
                  <UsersRound size={19} /> Squad · {group.members.length}
                </h2>
                <span className="badge accent">🔥 {group.groupStreak}d Streak</span>
              </div>

              <div className="shield-row">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: '0.84rem',
                    fontWeight: 700,
                  }}
                >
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
                  const approvedTotal = getMemberApprovedTotal(group, m.uid);
                  const pct = Math.min(100, Math.floor((approvedTotal / PERSONAL_TARGET) * 100));
                  const isSelf = m.uid === session.uid;
                  const isMemberAdmin = m.uid === adminUid;
                  const pending = hasMemberPendingRequest(group, m.uid);
                  const approvedToday =
                    unlockedDayCount > 0 &&
                    group.contributions.some(
                      (c) =>
                        !c.isTestRun &&
                        c.dayIndex === unlockedDayCount &&
                        c.memberUid === m.uid &&
                        c.status === 'approved',
                    );

                  return (
                    <div key={m.uid} className="member-card">
                      <div className="member-top">
                        <div className="member-info">
                          <div className="member-avatar">{m.avatar}</div>
                          <div>
                            <div
                              style={{
                                fontWeight: 700,
                                fontSize: '0.88rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                              }}
                            >
                              {m.name} · {m.uid.slice(0, 5)} {isSelf && '(You)'}
                              {isMemberAdmin && (
                                <span
                                  className="badge accent"
                                  style={{ padding: '2px 6px', fontSize: '0.66rem' }}
                                >
                                  Admin
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                              {CURRENCY}
                              {approvedTotal} / {CURRENCY}
                              {PERSONAL_TARGET} • {m.streak}d streak
                            </div>
                          </div>
                        </div>

                        {approvedToday ? (
                          <span className="badge accent">
                            <CheckCircle2 size={12} /> Approved
                          </span>
                        ) : (
                          <span className="badge warning">
                            {pending ? 'In review' : inJanuary ? 'Due' : '—'}
                          </span>
                        )}
                      </div>

                      <div className="member-bar-track">
                        <div
                          className="member-bar-fill"
                          style={{ width: `${pct}%`, background: m.color }}
                        />
                      </div>

                      {(!isSelf || (isAdmin && m.missedDay)) && (
                        <div className="member-actions">
                          {!isSelf && !approvedToday && !pending && inJanuary && (
                            <button
                              className={`action-btn ${after8PM ? 'nudge' : ''}`}
                              disabled={m.nudgedToday}
                              onClick={() => action(m.uid, 'nudge')}
                            >
                              <BellRing size={12} />
                              {m.nudgedToday ? 'Nudged' : after8PM ? 'Nudge (8PM+)' : 'Nudge'}
                            </button>
                          )}

                          {isAdmin && m.missedDay && (
                            <button
                              className="action-btn shield"
                              disabled={group.shieldsRemaining <= 0}
                              onClick={() => action(m.uid, 'shield')}
                            >
                              <HeartHandshake size={12} /> Protect Jan {shieldDay}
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
                <h2 className="card-title">
                  <Gift size={19} /> Milestone rewards
                </h2>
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
                        triggerConfetti();
                        setActiveLootModal(m);
                      }}
                    >
                      <Gift size={22} color={isUnlocked ? 'var(--accent)' : 'var(--text-muted)'} />
                      <div style={{ fontWeight: 700, fontSize: '0.78rem' }}>{m.title}</div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{m.subtitle}</div>
                      <span
                        className={`badge ${isUnlocked ? 'accent' : ''}`}
                        style={{ fontSize: '0.66rem' }}
                      >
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
                <h2 className="card-title">
                  <Activity size={19} /> Squad activity
                </h2>
                <span className="badge">{live ? 'Live' : 'Reconnecting…'}</span>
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
            isTestRun={submitTarget.isTestRun}
            dateLabel={submitTarget.dateLabel}
            defaultName={session.name}
            defaultEmail={user?.email ?? ''}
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
