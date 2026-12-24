import { useState } from 'react';
import { KeyRound, LogIn, PlusCircle } from 'lucide-react';
import { UserSession } from '../types';
import { createGroupWithMember, joinGroupWithCode } from '../utils/groupSync';

interface AuthGateProps {
  onAuthenticated: (session: UserSession) => void;
}

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [tab, setTab] = useState<'join' | 'create'>('join');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [groupName, setGroupName] = useState('');
  const [goalName, setGoalName] = useState('Goa Trip Fund');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !email.trim() || !email.includes('@')) {
      setError('Please enter your valid Name and Email.');
      return;
    }

    if (tab === 'create') {
      if (!groupName.trim()) {
        setError('Please enter a Group Name.');
        return;
      }
      const created = createGroupWithMember(groupName, goalName, name, email);
      onAuthenticated({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        groupCode: created.code,
      });
      return;
    }

    if (!groupCode.trim()) {
      setError('Please enter a Group Code.');
      return;
    }
    const { group, error: joinErr } = joinGroupWithCode(groupCode, name, email);
    if (!group || joinErr) {
      setError(joinErr ?? 'Unable to join group.');
      return;
    }

    onAuthenticated({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      groupCode: group.code,
    });
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="brand" style={{ marginBottom: 18 }}>
          <div className="brand-badge">₹</div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.4rem' }}>SquadStash 2027</h1>
            <div className="brand-sub">
              Jan 1 – Jan 31, 2027 • 1 Random INR Tile/Day • Peer-Verified
            </div>
          </div>
        </div>

        <div className="mode-tabs" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 16 }}>
          <button
            type="button"
            className={`mode-tab ${tab === 'join' ? 'active' : ''}`}
            onClick={() => {
              setTab('join');
              setError(null);
            }}
          >
            <div className="mode-tab-title">
              <KeyRound size={15} /> Join via Group Code
            </div>
            <div className="mode-tab-desc">Enter your squad&apos;s invite code</div>
          </button>

          <button
            type="button"
            className={`mode-tab ${tab === 'create' ? 'active' : ''}`}
            onClick={() => {
              setTab('create');
              setError(null);
            }}
          >
            <div className="mode-tab-title">
              <PlusCircle size={15} /> Create New Group
            </div>
            <div className="mode-tab-desc">Generate a new group code</div>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label className="field-label">
            Your Name
            <input
              className="field-input"
              type="text"
              placeholder="e.g., Aarav Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>

          <label className="field-label">
            Your Email
            <input
              className="field-input"
              type="email"
              placeholder="e.g., aarav@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          {tab === 'join' ? (
            <label className="field-label">
              Group Code
              <input
                className="field-input"
                type="text"
                placeholder="e.g., SQUAD27"
                value={groupCode}
                onChange={(e) => setGroupCode(e.target.value.toUpperCase())}
                required
              />
            </label>
          ) : (
            <>
              <label className="field-label">
                Group Name
                <input
                  className="field-input"
                  type="text"
                  placeholder="e.g., College Hostel Squad"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                />
              </label>

              <label className="field-label">
                Shared Goal / Pot Name
                <input
                  className="field-input"
                  type="text"
                  placeholder="e.g., Goa Trip Fund"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                />
              </label>
            </>
          )}

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="primary-btn">
            <LogIn size={16} />
            {tab === 'join' ? 'Login & Join Group' : 'Create Group & Get Code'}
          </button>
        </form>
      </div>
    </div>
  );
}
