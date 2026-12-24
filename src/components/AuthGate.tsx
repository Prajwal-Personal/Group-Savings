import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CircleHelp,
  Gamepad2,
  KeyRound,
  Mail,
  Palette,
  PiggyBank,
  PlusCircle,
  Target,
  UserRound,
  UsersRound,
  X,
  LockKeyhole,
} from 'lucide-react';

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  type User,
} from 'firebase/auth';
import {auth} from '../utils/firebase';
import {enter,myGroups} from '../utils/cloud';
import { oldGroups } from '../utils/groupSync';
interface AuthGateProps {
  user: User | null;
  onAuthenticated: (code: string) => void;
  onOpenCustomizer: () => void;
}
export function AuthGate({ user, onAuthenticated, onOpenCustomizer }: AuthGateProps) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [groups, setGroups] = useState<{ code: string; name: string }[]>([]);
  const [message, setMessage] = useState('');
  const [legacy, setLegacy] = useState('');
  const prior = user?.email ? oldGroups(user.email) : [];
  const emailInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (user)
      return myGroups(user.uid, setGroups, () =>
        setError('Could not load your groups. Check your connection.'),
      );
  }, [user]);
  const [create, setCreate] = useState(true);
  const [error, setError] = useState('');
  const help = useRef<HTMLDialogElement>(null);
  const start = useRef(0);
  function switchMode(next: boolean) {
    setCreate(next);
    setError('');
  }

  async function reset() {
    const input = emailInput.current;
    if (!input?.reportValidity()) return;
    setBusy(true);
    setError('');
    try {
      await sendPasswordResetEmail(auth, input.value.trim());
      setMessage('If this address has an account, check your inbox and spam folder for a reset link.');
    } catch {
      setError('Could not send a reset link. Try again later.');
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const field = (key: string) => String(data.get(key) ?? '').trim();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (!user) {
        await (register ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(
          auth,
          field('email'),
          String(data.get('password')),
        );
        return;
      }
      if (!field('name') || !field(create ? 'group' : 'code'))
        return setError('Please fill in all required fields.');
      onAuthenticated(
        await enter(
          user.uid,
          field('name'),
          field('code'),
          create ? { name: field('group'), goal: field('goal') || 'Goa Trip Fund' } : undefined,
        ),
      );
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (!user)
        setError(
          code === 'auth/email-already-in-use'
            ? 'Already registered? Sign in or reset your password.'
            : code === 'auth/too-many-requests'
              ? 'Too many attempts. Please try again later.'
              : code === 'auth/network-request-failed'
                ? 'Check your network and try again.'
                : register
                  ? 'Check your email and use a stronger password.'
                  : 'Check your email and password or create an account.',
        );
      else
        setError(
          !code && error instanceof Error
            ? error.message
            : 'Could not connect to the group. Check your network and retry.',
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="welcome">
      <header>
        <div className="wordmark">
          <span>
            <PiggyBank size={27} />
          </span>
          SquadStash
        </div>
        <button className="help" onClick={() => help.current?.showModal()}>
          <CircleHelp size={18} />
          How it works
        </button>
        <button
          className="palette"
          title="Customize theme"
          aria-label="Customize theme"
          onClick={onOpenCustomizer}
        >
          <Palette size={21} />
        </button>
      </header>
      <main>
        <section className="pitch">
          <div className="season">
            <Gamepad2 size={19} /> January 2027 challenge
          </div>
          <h1>
            Save together.
            <br />
            <em>
              Win together.
              <svg aria-hidden="true" viewBox="0 0 300 18">
                <path fill="#ffbe35" d="M2 13Q112 -9 296 9Q306 14 289 14Q160 5 7 18Q-2 18 2 13" />
              </svg>
            </em>
          </h1>
          <p>
            Turn daily savings into a 31-day squad challenge. Beat the boss, unlock rewards and save ₹992
            each.
          </p>
          <img
            src="/island.webp"
            width="1180"
            height="657"
            alt="Piggy bank in sunglasses on a tiny holiday island"
          />
        </section>
        <section className="auth-card">
          {!user ? (
            <>
              <h2>{register ? 'Create your account' : 'Welcome to SquadStash'}</h2>
              <p>
                {register
                  ? 'One account for all your savings groups.'
                  : 'Sign in or create an account to use your invite code.'}
              </p>
              <div className="switcher">
                {['Sign in', 'Create account'].map((label, i) => (
                  <button
                    key={label}
                    aria-pressed={register === !!i}
                    onClick={() => {
                      setRegister(!!i);
                      setError('');
                      setMessage('');
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <form className="auth-form" onSubmit={submit}>
                <label className="field-label">
                  Email address
                  <span>
                    <Mail />
                    <input
                      className="field-input"
                      type="email"
                      ref={emailInput}
                      name="email"
                      required
                      autoComplete="email"
                      placeholder="aarav@example.com"
                    />
                  </span>
                </label>
                <label className="field-label">
                  Password
                  <span>
                    <LockKeyhole />
                    <input
                      name="password"
                      className="field-input"
                      required
                      type="password"
                      minLength={register ? 10 : 1}
                      autoComplete={register ? 'new-password' : 'current-password'}
                      placeholder={register ? 'At least 10 characters' : 'Enter your password'}
                    />
                  </span>
                </label>
                {!register && (
                  <button type="button" disabled={busy} className="help" onClick={reset}>
                    Forgot password?
                  </button>
                )}
                {message && <p role="status">{message}</p>}
                {error && (
                  <div className="auth-error" role="alert">
                    {error}
                  </div>
                )}
                <button className="primary-btn" disabled={busy}>
                  {busy ? 'Connecting…' : register ? 'Create account' : 'Sign in'}{' '}
                  <ArrowRight size={18} />
                </button>
              </form>
            </>
          ) : (
            <>
              <h2>My groups</h2>
              <p style={{ overflowWrap: 'anywhere' }}>
                {user.email}{' '}
                <button className="pill-btn" onClick={() => signOut(auth)}>
                  Sign out
                </button>
              </p>
              {groups.map((g) => (
                <button
                  className="pill-btn saved-group"
                  key={g.code}
                  onClick={() => onAuthenticated(g.code)}
                >
                  {g.name} <ArrowRight size={16} />
                </button>
              ))}

              <p>Create a new group or join your squad.</p>
              <div
                className="switcher"
                onTouchStart={(e) => (start.current = e.touches[0].clientX)}
                onTouchEnd={(e) => {
                  const dx = e.changedTouches[0].clientX - start.current;
                  if (Math.abs(dx) > 55) switchMode(dx > 0);
                }}
              >
                <button aria-pressed={create} onClick={() => switchMode(true)}>
                  <PlusCircle />
                  Create group
                </button>
                <button aria-pressed={!create} onClick={() => switchMode(false)}>
                  <KeyRound />
                  Join with code
                </button>
              </div>
              <form className="auth-form" onSubmit={submit} onChange={() => setError('')}>
                <label className="field-label">
                  Your name
                  <span>
                    <UserRound />
                    <input
                      className="field-input"
                      name="name"
                      autoComplete="name"
                      maxLength={50}
                      required
                      placeholder="Aarav Sharma"
                    />
                  </span>
                </label>
                {create && prior.length > 0 && (
                  <label className="field-label">
                    Use a previous group setup
                    <select
                      className="field-input"
                      value={legacy}
                      onChange={(e) => setLegacy(e.target.value)}
                    >
                      <option value="">Start fresh</option>
                      {prior.map((g, i) => (
                        <option value={i} key={i}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                    New code and schedule. Previous history stays on this device.
                  </label>
                )}
                <label hidden={!create} className="field-label">
                  Group name
                  <span>
                    <UsersRound />
                    <input
                      className="field-input"
                      name="group"
                      key={'group' + legacy}
                      defaultValue={legacy ? prior[+legacy]?.name : undefined}
                      maxLength={60}
                      disabled={!create}
                      required
                      placeholder="Weekend Warriors"
                    />
                  </span>
                </label>
                <label hidden={!create} className="field-label">
                  Savings goal
                  <span>
                    <Target />
                    <input
                      className="field-input"
                      name="goal"
                      key={'goal' + legacy}
                      defaultValue={legacy ? prior[+legacy]?.goalName : undefined}
                      maxLength={60}
                      disabled={!create}
                      placeholder="Goa Trip Fund"
                    />
                  </span>
                </label>
                <label hidden={create} className="field-label">
                  Group code
                  <span>
                    <KeyRound />
                    <input
                      className="field-input"
                      name="code"
                      disabled={create}
                      required
                      maxLength={16}
                      placeholder="12-character invite code"
                    />
                  </span>
                </label>
                {error && (
                  <div role="alert" className="auth-error">
                    {error}
                  </div>
                )}
                <button className="primary-btn" disabled={busy}>
                  {busy ? 'Connecting…' : create ? 'Create group & get code' : 'Join group'}{' '}
                  <ArrowRight size={20} />
                </button>
              </form>
            </>
          )}
          <small>
            <LockKeyhole size={15} />
            Sign in on any phone to sync your savings.
          </small>
        </section>
      </main>
      <dialog ref={help} className="modal-card guide">
        <button className="pill-btn" aria-label="Close" onClick={() => help.current?.close()}>
          <X size={18} />
        </button>
        <h2>How it works</h2>
        <h3>1. Gather your squad</h3>
        <p>
          Create an account, then create a group and share its 12-character code privately. Anyone with
          the code and an account can join. Returning members can open My groups from any device.
        </p>
        <h3>2. Save a little each day</h3>
        <p>
          Practice December 24–31, 2026. In January 2027, a new amount between ₹2 and ₹62 opens each day.
          Catch up anytime. Save outside the app and submit a cropped screenshot with sensitive details
          hidden.
        </p>
        <h3>3. Beat the boss</h3>
        <p>
          The creator reviews each submission, including their own. Every approved January rupee removes
          one health point. Earn badges at 10, 20 and 31 approved days.
        </p>
      </dialog>
    </div>
  );
}
