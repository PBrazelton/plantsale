import { CATEGORIES, CATEGORY_ICONS } from '../lib/constants';

const btn = {
  border: 'none',
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
  touchAction: 'manipulation',
};

export default function CategoryPills({ active, onSelect }) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 8,
        padding: '10px 16px 8px',
        overflowX: 'auto',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {CATEGORIES.map((c) => {
        const isActive = active === c;
        return (
          <button
            key={c}
            onClick={() => onSelect(c)}
            style={{
              ...btn,
              background: isActive ? '#1E2A1A' : '#FFFDF5',
              color: isActive ? '#C4A96A' : '#594A35',
              border: isActive ? '2px solid #4A6E3A' : '2px solid #B8A884',
              borderRadius: 6,
              padding: '10px 18px',
              fontFamily: "'Amatic SC', cursive",
              fontSize: 19,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              flexShrink: 0,
              letterSpacing: '0.03em',
              boxShadow: isActive
                ? '2px 2px 0 rgba(0,0,0,0.2), inset 0 0 20px rgba(0,0,0,0.2)'
                : '2px 2px 0 rgba(0,0,0,0.06)',
              transition: 'all 0.15s',
            }}
          >
            {CATEGORY_ICONS[c]} {c}
          </button>
        );
      })}
    </div>
  );
}
