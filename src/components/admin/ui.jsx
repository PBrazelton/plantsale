// Shared admin UI primitives, lifted from the original Admin.jsx style
// constants. All inline-token styled; the admin renders OUTSIDE any
// ThemeScope, so tokens resolve to their neutral Unity fallbacks
// regardless of the tenant's theme.

import { fonts, colors, size, btnReset } from '../../lib/tokens';

export const styles = {
  card: {
    background: colors.cardBg,
    border: `2px solid ${colors.border}`,
    borderRadius: size.radiusLarge,
    padding: 20,
    marginBottom: 20,
  },
  sectionHeading: {
    fontFamily: fonts.display,
    fontSize: 28,
    margin: '0 0 12px',
    color: colors.textDark,
  },
  label: { display: 'block', fontSize: size.fontSm, color: colors.textMuted, marginBottom: 14 },
  input: {
    width: '100%',
    padding: '12px 14px',
    border: `2px solid ${colors.border}`,
    borderRadius: size.radius,
    fontFamily: fonts.body,
    fontSize: size.fontMd,
    marginTop: 6,
    background: 'white',
    boxSizing: 'border-box',
  },
  buttonPrimary: {
    ...btnReset,
    background: colors.forest,
    color: colors.textCream,
    padding: '10px 18px',
    borderRadius: size.radius,
    fontSize: size.fontSm,
    fontWeight: 600,
  },
  buttonMuted: {
    ...btnReset,
    background: 'transparent',
    color: colors.textMuted,
    padding: '10px 16px',
    borderRadius: size.radius,
    fontSize: size.fontSm,
    fontWeight: 600,
    border: `1px solid ${colors.border}`,
  },
  buttonDanger: {
    ...btnReset,
    background: '#8A3A3A',
    color: '#FFF',
    padding: '10px 18px',
    borderRadius: size.radius,
    fontSize: size.fontSm,
    fontWeight: 600,
  },
  errorBox: {
    padding: '10px 12px',
    marginBottom: 12,
    background: '#F7E6E6',
    color: '#8A3A3A',
    borderRadius: size.radius,
    fontSize: size.fontSm,
  },
};

export function Card({ children, style }) {
  return <section style={{ ...styles.card, ...style }}>{children}</section>;
}

export function SectionHeading({ children, style }) {
  return <h2 style={{ ...styles.sectionHeading, ...style }}>{children}</h2>;
}

export function Field({ label, children }) {
  return (
    <label style={styles.label}>
      {label}
      {children}
    </label>
  );
}

export function TextInput(props) {
  return <input {...props} style={{ ...styles.input, ...props.style }} />;
}

export function TextArea(props) {
  return <textarea rows={3} {...props} style={{ ...styles.input, resize: 'vertical', ...props.style }} />;
}

export function Select({ children, ...props }) {
  return (
    <select {...props} style={{ ...styles.input, ...props.style }}>
      {children}
    </select>
  );
}

export function Button({ variant = 'primary', style, ...props }) {
  const base =
    variant === 'muted' ? styles.buttonMuted :
    variant === 'danger' ? styles.buttonDanger :
    styles.buttonPrimary;
  return <button type="button" {...props} style={{ ...base, ...(props.disabled ? { opacity: 0.5, cursor: 'default' } : null), ...style }} />;
}

export function ErrorBox({ children }) {
  if (!children) return null;
  return <div style={styles.errorBox}>{String(children)}</div>;
}

const BADGE_COLORS = {
  draft: { bg: colors.tagBg, fg: colors.textMuted },
  preview: { bg: '#E8E3F5', fg: '#5B4A8A' },
  open: { bg: '#E3EFDD', fg: colors.forest },
  closed: { bg: '#F5E9D8', fg: '#8A6A3A' },
  fulfilling: { bg: '#DDEAF5', fg: '#3A5E8A' },
  fulfilled: { bg: colors.tagBg, fg: colors.textMuted },
  archived: { bg: colors.tagBg, fg: colors.textLight },
};

export function Badge({ status, children }) {
  const c = BADGE_COLORS[status] || BADGE_COLORS.draft;
  return (
    <span
      style={{
        display: 'inline-block',
        background: c.bg,
        color: c.fg,
        padding: '3px 10px',
        borderRadius: 12,
        fontSize: size.fontXs,
        fontWeight: 600,
        textTransform: 'capitalize',
      }}
    >
      {children || status}
    </span>
  );
}

/** Plain fixed-overlay confirm dialog — no portals, admin-only usage. */
export function ConfirmDialog({ open, title, body, confirmLabel = 'Confirm', danger, onConfirm, onCancel, busy }) {
  if (!open) return null;
  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(0,0,0,0.4)',
        display: 'grid', placeItems: 'center', padding: 24,
      }}
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ ...styles.card, maxWidth: 440, width: '100%', marginBottom: 0 }}
      >
        <SectionHeading>{title}</SectionHeading>
        <p style={{ color: colors.textMuted, fontSize: size.fontBase, marginTop: 0 }}>{body}</p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
          <Button variant="muted" onClick={onCancel} disabled={busy}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
