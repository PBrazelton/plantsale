import { useState, useRef, useEffect } from 'react';
import { fonts, colors, size, btnReset } from '../lib/tokens';
import {
  CATEGORIES,
  CATEGORY_ICONS,
  FILTER_SUN,
  FILTER_SOIL,
  FILTER_BLOOM,
  FILTER_HEIGHT,
  FILTER_COLORS,
  COLOR_HEX,
} from '../lib/constants';

// --- Shared chip used inside dropdowns ---
function Chip({ label, icon, selected, onToggle, colorDot }) {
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
        border: selected
          ? `2px solid ${colors.forest}`
          : `1px solid ${colors.tagBorder}`,
        transition: 'all 0.12s',
        whiteSpace: 'nowrap',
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
            border: selected
              ? '2px solid rgba(255,255,255,0.5)'
              : '1.5px solid rgba(0,0,0,0.15)',
            flexShrink: 0,
          }}
        />
      )}
      {icon && !colorDot && <span style={{ fontSize: 14 }}>{icon}</span>}
      {label}
    </button>
  );
}

// --- Top-level filter button in the horizontal bar ---
function FilterButton({ label, isActive, isOpen, onClick }) {
  const active = isActive || isOpen;
  return (
    <button
      onClick={onClick}
      style={{
        ...btnReset,
        padding: '10px 16px',
        background: active ? colors.chalkboard : colors.cardBg,
        color: active ? colors.textGold : colors.textMuted,
        border: active
          ? '2px solid #4A6E3A'
          : `2px solid ${colors.border}`,
        borderRadius: size.radius,
        fontSize: size.fontBase,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        flexShrink: 0,
        boxShadow: active
          ? `2px 2px 0 ${colors.blackAlpha(0.2)}, inset 0 0 20px ${colors.blackAlpha(0.2)}`
          : `2px 2px 0 ${colors.blackAlpha(0.06)}`,
        transition: 'all 0.15s',
      }}
    >
      {label}
    </button>
  );
}

// --- Dropdown panel that appears below a button ---
function DropdownPanel({ children, onClose }) {
  return (
    <div
      style={{
        padding: '16px',
        background: colors.cardBg,
        border: `2px solid ${colors.border}`,
        borderRadius: size.radiusLarge,
        boxShadow: `2px 3px 0 ${colors.cardShadow}, 0 4px 12px rgba(60,45,20,0.12)`,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 6,
      }}
    >
      {children}
    </div>
  );
}

// --- Main FilterBar ---
export default function FilterBar({
  category,
  onCategoryChange,
  filters,
  onFiltersChange,
}) {
  const [openPanel, setOpenPanel] = useState(null); // which panel is open
  const ref = useRef(null);

  // Close on tap outside
  useEffect(() => {
    if (!openPanel) return;
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpenPanel(null);
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('touchstart', handleClick);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('touchstart', handleClick);
    };
  }, [openPanel]);

  function toggle(panel) {
    setOpenPanel(openPanel === panel ? null : panel);
  }

  function toggleArray(key, value) {
    const arr = filters[key];
    const next = arr.includes(value)
      ? arr.filter((v) => v !== value)
      : [...arr, value];
    onFiltersChange({ ...filters, [key]: next });
  }

  function toggleBool(key) {
    onFiltersChange({ ...filters, [key]: !filters[key] });
  }

  const hasCategory = category !== 'All Plants';
  const hasSun = filters.sun.length > 0;
  const hasSoil = filters.soil.length > 0;
  const hasBloom = filters.bloom.length > 0;
  const hasHeight = filters.height ? filters.height.length > 0 : false;
  const hasColor = filters.color.length > 0;
  const hasType = filters.pollinator || filters.jumbo;

  return (
    <div ref={ref} style={{ padding: '10px 16px 4px' }}>
      {/* Horizontal scrolling button bar */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          paddingBottom: 4,
        }}
      >
        <FilterButton
          label={`${CATEGORY_ICONS[category] || '\u{1F33F}'} Category`}
          isActive={hasCategory}
          isOpen={openPanel === 'category'}
          onClick={() => toggle('category')}
        />
        <FilterButton
          label={'\u2600\uFE0F Sun'}
          isActive={hasSun}
          isOpen={openPanel === 'sun'}
          onClick={() => toggle('sun')}
        />
        <FilterButton
          label={'\u{1F4A7} Soil'}
          isActive={hasSoil}
          isOpen={openPanel === 'soil'}
          onClick={() => toggle('soil')}
        />
        <FilterButton
          label={'\u{1F338} Bloom'}
          isActive={hasBloom}
          isOpen={openPanel === 'bloom'}
          onClick={() => toggle('bloom')}
        />
        <FilterButton
          label={'\u{1F4CF} Height'}
          isActive={hasHeight}
          isOpen={openPanel === 'height'}
          onClick={() => toggle('height')}
        />
        <FilterButton
          label={'\u{1F3A8} Color'}
          isActive={hasColor}
          isOpen={openPanel === 'color'}
          onClick={() => toggle('color')}
        />
        <FilterButton
          label={'\u{1F3F7}\uFE0F Type'}
          isActive={hasType}
          isOpen={openPanel === 'type'}
          onClick={() => toggle('type')}
        />
      </div>

      {/* Dropdown panels */}
      {openPanel && (
        <div style={{ marginTop: 8 }}>
          {openPanel === 'category' && (
            <DropdownPanel>
              {CATEGORIES.map((c) => (
                <Chip
                  key={c}
                  label={c}
                  icon={CATEGORY_ICONS[c]}
                  selected={category === c}
                  onToggle={() => {
                    onCategoryChange(c);
                    setOpenPanel(null);
                  }}
                />
              ))}
            </DropdownPanel>
          )}

          {openPanel === 'sun' && (
            <DropdownPanel>
              {FILTER_SUN.map((f) => (
                <Chip
                  key={f.code}
                  label={f.label}
                  icon={f.icon}
                  selected={filters.sun.includes(f.code)}
                  onToggle={() => toggleArray('sun', f.code)}
                />
              ))}
            </DropdownPanel>
          )}

          {openPanel === 'soil' && (
            <DropdownPanel>
              {FILTER_SOIL.map((f) => (
                <Chip
                  key={f.code}
                  label={f.label}
                  icon={f.icon}
                  selected={filters.soil.includes(f.code)}
                  onToggle={() => toggleArray('soil', f.code)}
                />
              ))}
            </DropdownPanel>
          )}

          {openPanel === 'bloom' && (
            <DropdownPanel>
              {FILTER_BLOOM.map((f) => (
                <Chip
                  key={f.code}
                  label={f.label}
                  icon={f.icon}
                  selected={filters.bloom.includes(f.code)}
                  onToggle={() => toggleArray('bloom', f.code)}
                />
              ))}
            </DropdownPanel>
          )}

          {openPanel === 'height' && (
            <DropdownPanel>
              {FILTER_HEIGHT.map((f) => (
                <Chip
                  key={f.code}
                  label={f.label}
                  icon={f.icon}
                  selected={filters.height ? filters.height.includes(f.code) : false}
                  onToggle={() => toggleArray('height', f.code)}
                />
              ))}
            </DropdownPanel>
          )}

          {openPanel === 'color' && (
            <DropdownPanel>
              {FILTER_COLORS.map((c) => (
                <Chip
                  key={c}
                  label={c}
                  colorDot={COLOR_HEX[c] || '#8B7D6B'}
                  selected={filters.color.includes(c)}
                  onToggle={() => toggleArray('color', c)}
                />
              ))}
            </DropdownPanel>
          )}

          {openPanel === 'type' && (
            <DropdownPanel>
              <Chip
                label="Pollinator Friendly"
                icon={'\u{1F41D}'}
                selected={filters.pollinator}
                onToggle={() => toggleBool('pollinator')}
              />
              <Chip
                label="Jumbo Size"
                icon={'\u{1FAB4}'}
                selected={filters.jumbo}
                onToggle={() => toggleBool('jumbo')}
              />
            </DropdownPanel>
          )}
        </div>
      )}
    </div>
  );
}
