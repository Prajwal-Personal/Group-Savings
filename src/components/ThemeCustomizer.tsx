import { Moon, RotateCcw, Sparkles, Sun, X } from 'lucide-react';
import { AppTheme, ThemeCustomization } from '../types';
import { DEFAULT_THEME_CONFIG } from '../utils/groupSync';

interface ThemeCustomizerProps {
  config: ThemeCustomization;
  onChange: (next: ThemeCustomization) => void;
  onClose: () => void;
}

const PRESETS: {
  id: AppTheme;
  label: string;
  isDark: boolean;
  bg1: string;
  bg2: string;
  accent: string;
  accent2: string;
}[] = [
  { id: 'cloud', label: 'Cloud Mint', isDark: false, bg1: '#f0fdf4', bg2: '#e0f2fe', accent: '#10b981', accent2: '#0ea5e9' },
  { id: 'mint', label: 'Fresh Emerald', isDark: false, bg1: '#ecfdf5', bg2: '#d1fae5', accent: '#059669', accent2: '#14b8a6' },
  { id: 'peach', label: 'Peach Sunset', isDark: false, bg1: '#fff7ed', bg2: '#fce7f3', accent: '#f97316', accent2: '#ec4899' },
  { id: 'lavender', label: 'Lavender Mist', isDark: false, bg1: '#f5f3ff', bg2: '#ede9fe', accent: '#7c3aed', accent2: '#6366f1' },
  { id: 'sky', label: 'Sky Breeze', isDark: false, bg1: '#f0f9ff', bg2: '#dbeafe', accent: '#0284c7', accent2: '#3b82f6' },
  { id: 'sand', label: 'Warm Sand', isDark: false, bg1: '#fefce8', bg2: '#fef3c7', accent: '#d97706', accent2: '#f59e0b' },
  { id: 'midnight', label: 'Midnight Arcade', isDark: true, bg1: '#0b1020', bg2: '#17213a', accent: '#22c55e', accent2: '#38bdf8' },
];

export function ThemeCustomizer({ config, onChange, onClose }: ThemeCustomizerProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ textAlign: 'left', maxWidth: 500 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>🎨 Theme &amp; Background Studio</h2>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Customize backgrounds, accent colors, card style, and animations
            </div>
          </div>
          <button type="button" className="action-btn" onClick={onClose} aria-label="Close customizer">
            <X size={16} />
          </button>
        </div>

        <div className="auth-form" style={{ gap: 14 }}>
          <div>
            <div className="field-label" style={{ marginBottom: 6 }}>Theme Presets</div>
            <div className="swatch-grid">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`swatch-btn ${config.preset === p.id ? 'active' : ''}`}
                  style={{
                    background: `linear-gradient(135deg, ${p.bg1}, ${p.bg2})`,
                    color: p.isDark ? '#f8fafc' : '#0f172a',
                  }}
                  onClick={() =>
                    onChange({
                      ...config,
                      preset: p.id,
                      isDark: p.isDark,
                      bg1: p.bg1,
                      bg2: p.bg2,
                      accent: p.accent,
                      accent2: p.accent2,
                    })
                  }
                >
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: `linear-gradient(135deg, ${p.accent}, ${p.accent2})`,
                    }}
                  />
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="field-label" style={{ marginBottom: 6 }}>Custom Gradient Background Colors</div>
            <div className="color-picker-row">
              <label className="color-input-wrap">
                <input
                  type="color"
                  value={config.bg1}
                  onChange={(e) => onChange({ ...config, bg1: e.target.value })}
                />
                Top-Left ({config.bg1})
              </label>
              <label className="color-input-wrap">
                <input
                  type="color"
                  value={config.bg2}
                  onChange={(e) => onChange({ ...config, bg2: e.target.value })}
                />
                Bottom-Right ({config.bg2})
              </label>
            </div>
          </div>

          <div>
            <div className="field-label" style={{ marginBottom: 6 }}>Custom Accent Colors</div>
            <div className="color-picker-row">
              <label className="color-input-wrap">
                <input
                  type="color"
                  value={config.accent}
                  onChange={(e) => onChange({ ...config, accent: e.target.value })}
                />
                Primary ({config.accent})
              </label>
              <label className="color-input-wrap">
                <input
                  type="color"
                  value={config.accent2}
                  onChange={(e) => onChange({ ...config, accent2: e.target.value })}
                />
                Secondary ({config.accent2})
              </label>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className={`pill-btn ${config.isDark ? 'active' : ''}`}
              onClick={() =>
                onChange({
                  ...config,
                  isDark: !config.isDark,
                })
              }
            >
              {config.isDark ? <Moon size={14} /> : <Sun size={14} />}
              {config.isDark ? 'Dark' : 'Light'}
            </button>

            <button
              type="button"
              className={`pill-btn ${config.cardStyle === 'glass' ? 'active' : ''}`}
              onClick={() =>
                onChange({
                  ...config,
                  cardStyle: config.cardStyle === 'glass' ? 'paper' : 'glass',
                })
              }
            >
              {config.cardStyle === 'glass' ? 'Glass' : 'Paper'}
            </button>

            <button
              type="button"
              className={`pill-btn ${config.animationsEnabled ? 'active' : ''}`}
              onClick={() =>
                onChange({ ...config, animationsEnabled: !config.animationsEnabled })
              }
            >
              <Sparkles size={14} />
              {config.animationsEnabled ? 'Playful' : 'Calm'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
            <button
              type="button"
              className="pill-btn"
              onClick={() => onChange(DEFAULT_THEME_CONFIG)}
            >
              <RotateCcw size={14} /> Reset Default
            </button>
            <button type="button" className="primary-btn" style={{ marginTop: 0 }} onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
