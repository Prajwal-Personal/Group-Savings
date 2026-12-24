import { useState } from 'react';
import { CheckCircle2, ImagePlus, Upload, X } from 'lucide-react';
import { createSampleReceiptDataUrl } from '../utils/groupSync';

interface ContributionModalProps {
  dayIndex: number;
  dateLabel: string;
  defaultName: string;
  defaultEmail: string;
  defaultAmount: number;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    email: string;
    amount: number;
    proofScreenshot: string;
  }) => void;
}

export function ContributionModal({
  dayIndex,
  dateLabel,
  defaultName,
  defaultEmail,
  defaultAmount,
  onClose,
  onSubmit,
}: ContributionModalProps) {
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [amount, setAmount] = useState(String(defaultAmount));
  const [proofScreenshot, setProofScreenshot] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (PNG, JPG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProofScreenshot(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!name.trim() || !email.trim() || !email.includes('@')) {
      setError('Valid Name and Email are required.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Contribution amount must be a positive INR value.');
      return;
    }
    if (!proofScreenshot) {
      setError('Please upload a Proof Screenshot before submitting.');
      return;
    }

    onSubmit({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      amount: numericAmount,
      proofScreenshot,
    });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ textAlign: 'left', maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
              Submit Day {dayIndex} Contribution
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {dateLabel} • Today&apos;s Random Draw: <strong>₹{defaultAmount}</strong>
            </div>
          </div>
          <button type="button" className="action-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label className="field-label">
            Name
            <input
              className="field-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>

          <label className="field-label">
            Email
            <input
              className="field-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label className="field-label">
            Contribution Amount (INR ₹)
            <input
              className="field-input"
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </label>

          <div className="field-label">
            Proof Screenshot (Required for Peer Approval)
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              <label className="pill-btn" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Upload Screenshot
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </label>

              <button
                type="button"
                className="pill-btn"
                onClick={() => {
                  setProofScreenshot(
                    createSampleReceiptDataUrl(name || 'Member', Number(amount) || defaultAmount, dateLabel)
                  );
                  setError(null);
                }}
              >
                <ImagePlus size={14} /> Attach Sample UPI Receipt
              </button>
            </div>
          </div>

          {proofScreenshot && (
            <div className="proof-preview-wrap">
              <img src={proofScreenshot} alt="Proof Screenshot Preview" className="proof-preview-img" />
              <span className="badge accent" style={{ marginTop: 6 }}>
                <CheckCircle2 size={12} /> Screenshot attached
              </span>
            </div>
          )}

          {error && <div className="auth-error">{error}</div>}

          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            Note: Your contribution will stay <strong>Pending</strong> until any 1 other group member approves your proof screenshot.
          </div>

          <button type="submit" className="primary-btn">
            Submit ₹{amount || 0} for Peer Approval
          </button>
        </form>
      </div>
    </div>
  );
}
