const btn = {
  border: 'none',
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
  touchAction: 'manipulation',
};

export default function SearchBar({ value, onChange }) {
  return (
    <div style={{ padding: '18px 16px 6px' }}>
      <div
        style={{
          background: '#FFFDF5',
          borderRadius: 8,
          border: '2px solid #B8A884',
          display: 'flex',
          alignItems: 'center',
          padding: '0 16px',
          boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.06), 2px 2px 0 rgba(0,0,0,0.06)',
        }}
      >
        <span style={{ fontSize: 20, marginRight: 10, color: '#8B7D6B' }}>
          {'\u{1F50D}'}
        </span>
        <input
          type="text"
          placeholder="Search plants..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{
            border: 'none',
            outline: 'none',
            background: 'transparent',
            fontFamily: "'Crimson Pro', serif",
            fontSize: 18,
            fontStyle: 'italic',
            color: '#2C2416',
            padding: '16px 0',
            width: '100%',
          }}
        />
        {value && (
          <button
            onClick={() => onChange('')}
            style={{
              ...btn,
              background: '#C4B896',
              color: '#594A35',
              borderRadius: 4,
              width: 28,
              height: 28,
              fontSize: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              fontFamily: "'DM Sans', sans-serif",
            }}
          >
            {'\u2715'}
          </button>
        )}
      </div>
    </div>
  );
}
