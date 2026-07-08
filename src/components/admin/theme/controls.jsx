// Form controls for the theme editor.

import { useRef, useState } from 'react';
import { fonts as tokenFonts, colors, size } from '../../../lib/tokens';
import { GOOGLE_FONTS } from '../../../lib/googleFonts';
import { PATTERNS, PATTERN_LABELS } from '../../../lib/patterns';
import { ensureFontLink, } from '../../../lib/fontLoader';
import { googleFontsHref } from '../../../lib/theme';

// ---- rgba helpers (header.subtext is the one non-hex color slot) ----

export function parseRgba(str) {
  const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\)/.exec(str || '');
  if (!m) return { hex: '#FFFFFF', alpha: 0.55 };
  const hex = '#' + [m[1], m[2], m[3]].map(v => (+v).toString(16).padStart(2, '0')).join('').toUpperCase();
  return { hex, alpha: m[4] !== undefined ? parseFloat(m[4]) : 1 };
}

export function toRgba(hex, alpha) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

// ---- Controls --------------------------------------------------------

const rowStyle = { display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0' };
const labelStyle = { flex: 1, fontSize: size.fontSm, color: colors.textMuted };
const hexInputStyle = {
  width: 84, padding: '6px 8px', border: `1px solid ${colors.border}`,
  borderRadius: 4, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13,
};

export function ColorField({ label, value, onChange }) {
  const [text, setText] = useState(null); // null = mirror value
  const shown = text ?? value;

  function commitText() {
    if (text && /^#[0-9a-fA-F]{6}$/.test(text.trim())) onChange(text.trim().toUpperCase());
    setText(null);
  }

  return (
    <div style={rowStyle}>
      <span style={labelStyle}>{label}</span>
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(shown) ? shown : '#000000'}
        onChange={(e) => { setText(null); onChange(e.target.value.toUpperCase()); }}
        style={{ width: 36, height: 30, padding: 0, border: `1px solid ${colors.border}`, borderRadius: 4, cursor: 'pointer' }}
      />
      <input
        value={shown}
        onChange={(e) => setText(e.target.value)}
        onBlur={commitText}
        onKeyDown={(e) => e.key === 'Enter' && commitText()}
        style={hexInputStyle}
      />
    </div>
  );
}

/** header.subtext: stored as an rgba string, edited as color + opacity. */
export function SubtextField({ label, value, onChange }) {
  const { hex, alpha } = parseRgba(value);
  return (
    <div style={rowStyle}>
      <span style={labelStyle}>{label}</span>
      <input
        type="color"
        value={hex}
        onChange={(e) => onChange(toRgba(e.target.value.toUpperCase(), alpha))}
        style={{ width: 36, height: 30, padding: 0, border: `1px solid ${colors.border}`, borderRadius: 4, cursor: 'pointer' }}
      />
      <input
        type="range"
        min="0.2" max="1" step="0.05"
        value={alpha}
        onChange={(e) => onChange(toRgba(hex, parseFloat(e.target.value)))}
        style={{ width: 84 }}
        title={`Opacity ${Math.round(alpha * 100)}%`}
      />
    </div>
  );
}

export function FontPicker({ label, category, value, onChange }) {
  const options = GOOGLE_FONTS.filter(f => f.category === category);
  // The current font may come from the other category (or a custom theme);
  // keep it selectable.
  const hasCurrent = options.some(f => f.family === value.family);

  function handleChange(e) {
    const def = GOOGLE_FONTS.find(f => f.family === e.target.value);
    if (!def) return;
    // Load immediately so the preview shows the real face without waiting
    // for ThemeScope's effect ordering.
    ensureFontLink(googleFontsHref({ display: def, body: def, mono: def }));
    onChange({ family: def.family, weights: def.weights, fallback: def.fallback });
  }

  return (
    <div style={rowStyle}>
      <span style={labelStyle}>{label}</span>
      <select
        value={value.family}
        onChange={handleChange}
        style={{ padding: '8px 10px', border: `1px solid ${colors.border}`, borderRadius: 4, fontFamily: tokenFonts.body, fontSize: size.fontSm, maxWidth: 190 }}
      >
        {!hasCurrent && <option value={value.family}>{value.family}</option>}
        {options.map(f => <option key={f.family} value={f.family}>{f.family}</option>)}
      </select>
    </div>
  );
}

export function PatternPicker({ value, surfaceBorder, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '5px 0' }}>
      {Object.keys(PATTERNS).map(key => {
        const p = PATTERNS[key](surfaceBorder);
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            title={PATTERN_LABELS[key]}
            style={{
              width: 64, height: 48, borderRadius: 6, cursor: 'pointer',
              border: active ? `3px solid ${colors.forest}` : `1px solid ${colors.border}`,
              background: '#EFEAE0',
              backgroundImage: p.backgroundImage,
              backgroundSize: p.backgroundSize,
              fontSize: 9, color: colors.textMuted,
              display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
              paddingBottom: 2,
            }}
          >
            {PATTERN_LABELS[key]}
          </button>
        );
      })}
    </div>
  );
}

export function LogoUploader({ site, onUploaded, onRemoved, uploadLogo, removeLogo }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef();

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(null);
    const err = await uploadLogo(file);
    if (err) setError(err);
    else onUploaded?.();
    setBusy(false);
  }

  return (
    <div style={{ padding: '5px 0' }}>
      {site.logo_url && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <img src={site.logo_url} alt="logo" style={{ maxHeight: 48, maxWidth: 160, objectFit: 'contain', background: '#333', borderRadius: 4, padding: 4 }} />
          <button
            type="button"
            onClick={async () => { setBusy(true); const err = await removeLogo(); if (err) setError(err); else onRemoved?.(); setBusy(false); }}
            style={{ border: 'none', background: 'none', color: '#8A3A3A', cursor: 'pointer', fontSize: 12 }}
          >
            remove
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        style={{ padding: '8px 14px', border: `1px solid ${colors.border}`, borderRadius: 6, background: 'white', color: colors.textMuted, fontSize: size.fontSm, cursor: 'pointer', fontFamily: tokenFonts.body }}
      >
        {busy ? 'Uploading…' : site.logo_url ? 'Replace logo' : 'Upload logo'}
      </button>
      <span style={{ fontSize: 12, color: colors.textLight, marginLeft: 8 }}>saves immediately</span>
      <input ref={inputRef} type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
      {error && <div style={{ color: '#8A3A3A', fontSize: 12, marginTop: 4 }}>{error}</div>}
    </div>
  );
}
