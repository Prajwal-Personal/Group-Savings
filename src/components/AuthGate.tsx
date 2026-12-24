import { useRef, useState } from 'react';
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
  Monitor,
} from 'lucide-react';
import { UserSession } from '../types';
import { createGroupWithMember, joinGroupWithCode } from '../utils/groupSync';

interface AuthGateProps {
  onAuthenticated: (session: UserSession) => void;
  onOpenCustomizer: () => void;
}

export function AuthGate({ onAuthenticated, onOpenCustomizer }: AuthGateProps) {
  const [create, setCreate] = useState(true);
  const [error, setError] = useState('');
  const help = useRef<HTMLDialogElement>(null);
  const start = useRef(0);
  function switchMode(next: boolean) {
    setCreate(next);
    setError('');
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const field = (key: string) => String(data.get(key) ?? '').trim();
    const name = field('name'),
      email = field('email').toLowerCase();
    if (!name || !email || !field(create ? 'group' : 'code'))
      return setError('Please fill in all required fields.');
    try {
      const result = create
        ? { group: createGroupWithMember(field('group'), field('goal'), name, email), error: '' }
        : joinGroupWithCode(field('code'), name, email);
      if (!result.group) return setError(result.error || 'Unable to join.');
      const profile = result.group.members.find((m) => m.email === email)!;
      onAuthenticated({ name: profile.name, email, groupCode: result.group.code });
    } catch {
      setError('Could not save your group. Check available browser storage and try again.');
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
          <h2>Get started</h2>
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
            <label className="field-label">
              Email address
              <span>
                <Mail />
                <input
                  className="field-input"
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={160}
                  required
                  placeholder="aarav@example.com"
                />
              </span>
            </label>
            <label hidden={!create} className="field-label">
              Group name
              <span>
                <UsersRound />
                <input
                  className="field-input"
                  name="group"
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
                  placeholder="GOA1234"
                />
              </span>
            </label>
            {error && (
              <div role="alert" className="auth-error">
                {error}
              </div>
            )}
            <button className="primary-btn">
              {create ? 'Create group & get code' : 'Join group'} <ArrowRight size={20} />
            </button>
          </form>
          <small>
            <Monitor size={15} />
            Groups and codes stay in this browser.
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
          Create a group and keep its code. Switch profiles with the code and email on this browser.
          Anyone with access to this browser can access local data. Clearing it removes your groups.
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
