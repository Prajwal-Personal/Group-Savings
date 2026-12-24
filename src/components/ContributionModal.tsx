import { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { createSampleReceiptDataUrl } from '../utils/groupSync';

interface ContributionModalProps {
  isTestRun: boolean;
  dateLabel: string;
  defaultName: string;
  defaultEmail: string;
  defaultAmount: number;
  onClose: () => void;
  onSubmit: (proof: string) => Promise<void>;
}

async function compress(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)
    throw Error();
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1440 / Math.max(image.width, image.height));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    let result = canvas.toDataURL('image/jpeg', 0.82);
    for (const quality of [0.68, 0.5, 0.35])
      if (result.length > 800000) result = canvas.toDataURL('image/jpeg', quality);
    if (result.length > 800000) throw Error();
    if (!result.startsWith('data:image/')) throw Error();
    return result;
  } finally {
    image.close();
  }
}

export function ContributionModal({
  isTestRun,
  dateLabel,
  defaultName,
  defaultEmail,
  defaultAmount,
  onClose,
  onSubmit,
}: ContributionModalProps) {
  const [proof, setProof] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setProof('');
    setError('');
    setBusy(true);
    try {
      setProof(await compress(file));
    } catch {
      setError('Choose a valid PNG, JPG or WebP up to 10 MB.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal-card" style={{ textAlign: 'left' }} onClick={(e) => e.stopPropagation()}>
        <button className="pill-btn" style={{ float: 'right' }} aria-label="Close" onClick={onClose}>
          <X size={18} />
        </button>
        <h2 style={{ marginTop: 0 }}>
          {isTestRun ? 'Practice run' : 'Contribution'} · ₹{defaultAmount}
        </h2>
        <p>
          {dateLabel} · {defaultName}
          <br />
          <small>{defaultEmail}</small>
        </p>
        <div className="auth-form">
          <label className="field-label">
            Proof screenshot
            <input
              className="field-input"
              type="file"
              disabled={busy}
              accept="image/png,image/jpeg,image/webp"
              onChange={upload}
            />
          </label>
          <small>
            Hide sensitive details before uploading. Only you and the admin can view the upload. It is
            removed after review.
          </small>
          {isTestRun && (
            <button
              className="pill-btn"
              disabled={busy}
              onClick={() => {
                setProof(createSampleReceiptDataUrl(defaultName, defaultAmount, dateLabel));
                setError('');
              }}
            >
              <ImagePlus size={16} />
              Use practice receipt
            </button>
          )}
          {proof && <img src={proof} alt="Screenshot preview" className="proof-preview-img" />}
          {error && (
            <div role="alert" className="auth-error">
              {error}
            </div>
          )}
          <button
            className="primary-btn"
            disabled={busy || !proof}
            onClick={async () => {
              setBusy(true);
              try {
                await onSubmit(proof);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Processing…' : 'Submit ₹' + defaultAmount + ' for admin review'}
          </button>
        </div>
      </section>
    </div>
  );
}
