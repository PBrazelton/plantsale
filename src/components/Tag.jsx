export default function Tag({ icon, text }) {
  return (
    <span
      style={{
        fontFamily: "'Crimson Pro', serif",
        fontSize: 13,
        color: '#594A35',
        background: '#EDE5D4',
        padding: '4px 10px',
        borderRadius: 6,
        whiteSpace: 'nowrap',
        lineHeight: 1.3,
        border: '1px solid #D6CBAF',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        boxShadow:
          'inset 0 -1px 0 rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,0.5)',
      }}
    >
      {typeof icon === 'string' ? (
        <span style={{ fontSize: 12 }}>{icon}</span>
      ) : (
        icon
      )}
      {text}
    </span>
  );
}
