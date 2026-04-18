import { useState, useRef, useEffect } from 'react';
import { fonts, colors, size, btnReset } from '../lib/tokens';
import { FILTER_SUN, FILTER_SOIL, FILTER_BLOOM, FILTER_COLORS, COLOR_HEX } from '../lib/constants';

const DEFAULT_FILTERS = {
  sun: [],
  soil: [],
  bloom: [],
  color: [],
  pollinator: false,
  jumbo: false,
};

function FilterChip({ label, icon, selected, onToggle, colorDot }) {
  return (
    <button
      onClick={onToggle}
      style={{
        ...btnReset,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '10px 14px',
        minHeight: size.touchMin,
        borderRadius: size.radius,
        fontSize: size.fontSm,
        fontWeight: selected ? 600 : 400,
        background: selected ? colors.forest : colors.tagBg,
        color: selected ? colors.textCream : colors.textMuted,
        border: selected ? `2px solid ${colors.forest}` : `1px solid ${colors.tagBorder}`,
        transition: 'all 0.12s',
      }}
    >
      {colorDot && (
        <span
          style={{
            display: 'inline-block',
            width: 12,
            height: 12,
            borderRadius: '50%',
            background: colorDot,
            border: selected ? '2px solid rgba(255,255,255,0.5)' : '1.5px solid rgba(0,0,0,0.15)',
            flexShrink: 0,
          }}
        />
      )}
      {icon && !colorDot && <span style={{ fontSize: 14 }}>{icon}</span>}
      {label}
    </button>
  );
}

function FilterSection({ title, children }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <div
        style={{
          fontFamily: fonts.body,
          fontSize: size.fontXs,
          fontWeight: 600,
          color: colors.textLight,
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          marginBottom: 8,
        }}
      >
        {title}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{children}</div>
    </div>
  );
}

export default function FilterDropdown({ filters, onChange, activeCount }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Close on tap outside
  useEffect(() => {
    if (!open) return;
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('touchstart', handleClick);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('touchstart', handleClick);
    };
  }, [open]);

  function toggleArray(key, value) {
    const arr = filters[key];
    const next = arr.includes(value)
      ? arr.filter((v) => v !== value)
      : [...arr, value];
    onChange({ ...filters, [key]: next });
  }

  function toggleBool(key) {
    onChange({ ...filters, [key]: !filters[key] });
  }

  function clearAll() {
    onChange({ ...DEFAULT_FILTERS });
  }

  return (
    <div ref={ref} style={{ padding: '4px 16px 0', position: 'relative' }}>
      {/* Trigger button */}
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        style={{
          ...btnReset,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '10px 18px',
          background: open ? colors.chalkboard : colors.cardBg,
          color: open ? colors.textGold : colors.textMuted,
          border: open ? '2px solid #4A6E3A' : `2px solid ${colors.border}`,
          borderRadius: size.radius,
          fontSize: size.fontBase,
          fontWeight: 600,
          boxShadow: open
            ? `2px 2px 0 ${colors.blackAlpha(0.2)}, inset 0 0 20px ${colors.blackAlpha(0.2)}`
            : `2px 2px 0 ${colors.blackAlpha(0.06)}`,
          transition: 'all 0.15s',
        }}
      >
        <span style={{ fontSize: 16 }}>{'\u{2699}'}</span>
        Filters
        {activeCount > 0 && (
          <span
            style={{
              background: colors.forest,
              color: colors.textCream,
              fontSize: 11,
              fontWeight: 700,
              minWidth: 20,
              height: 20,
              borderRadius: 10,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 6px',
            }}
          >
            {activeCount}
          </span>
        )}
      </button>

      {/* Expandable panel */}
      {open && (
        <div
          role="region"
          aria-label="Plant filters"
          style={{
            marginTop: 8,
            background: colors.cardBg,
            border: `2px solid ${colors.border}`,
            borderRadius: size.radiusLarge,
            padding: '20px 16px 12px',
            boxShadow: `2px 3px 0 ${colors.cardShadow}, 0 4px 12px rgba(60,45,20,0.12)`,
          }}
        >
          {/* Sun */}
          <FilterSection title="Sun Exposure">
            {FILTER_SUN.map((f) => (
              <FilterChip
                key={f.code}
                label={f.label}
                icon={f.icon}
                selected={filters.sun.includes(f.code)}
                onToggle={() => toggleArray('sun', f.code)}
              />
            ))}
          </FilterSection>

          {/* Soil */}
          <FilterSection title="Soil Moisture">
            {FILTER_SOIL.map((f) => (
              <FilterChip
                key={f.code}
                label={f.label}
                icon={f.icon}
                selected={filters.soil.includes(f.code)}
                onToggle={() => toggleArray('soil', f.code)}
              />
            ))}
          </FilterSection>

          {/* Bloom Season */}
          <FilterSection title="Bloom Season">
            {FILTER_BLOOM.map((f) => (
              <FilterChip
                key={f.code}
                label={f.label}
                icon={f.icon}
                selected={filters.bloom.includes(f.code)}
                onToggle={() => toggleArray('bloom', f.code)}
              />
            ))}
          </FilterSection>

          {/* Color */}
          <FilterSection title="Flower Color">
            {FILTER_COLORS.map((c) => (
              <FilterChip
                key={c}
                label={c}
                colorDot={COLOR_HEX[c] || '#8B7D6B'}
                selected={filters.color.includes(c)}
                onToggle={() => toggleArray('color', c)}
              />
            ))}
          </FilterSection>

          {/* Toggles */}
          <FilterSection title="Plant Type">
            <FilterChip
              label="Pollinator Friendly"
              icon={'\u{1F41D}'}
              selected={filters.pollinator}
              onToggle={() => toggleBool('pollinator')}
            />
            <FilterChip
              label="Jumbo Size"
              icon={'\u{1FAB4}'}
              selected={filters.jumbo}
              onToggle={() => toggleBool('jumbo')}
            />
          </FilterSection>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingTop: 12,
              borderTop: `1px solid ${colors.borderLight}`,
            }}
          >
            <button
              onClick={clearAll}
              style={{
                ...btnReset,
                background: 'none',
                color: colors.textLight,
                fontSize: size.fontSm,
                fontWeight: 500,
                padding: '10px 16px',
                minHeight: size.touchMin,
              }}
            >
              Clear All
            </button>
            <button
              onClick={() => setOpen(false)}
              style={{
                ...btnReset,
                background: colors.forest,
                color: colors.textCream,
                fontSize: size.fontBase,
                fontWeight: 600,
                padding: '10px 24px',
                borderRadius: size.radius,
                minHeight: size.touchMin,
                boxShadow: `2px 2px 0 ${colors.blackAlpha(0.15)}`,
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
