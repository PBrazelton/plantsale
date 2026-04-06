const noiseTexture = `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E")`;

export default function Header() {
  return (
    <div
      style={{
        background: '#1E2A1A',
        padding: '44px 24px 40px',
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden',
        borderBottom: '8px solid #C4A96A',
        boxShadow: '0 4px 20px rgba(0,0,0,0.4), inset 0 0 80px rgba(0,0,0,0.3)',
        backgroundImage: noiseTexture,
      }}
    >
      {/* Chalk smudge effects */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background:
            'radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.03) 0%, transparent 50%), radial-gradient(ellipse at 70% 70%, rgba(255,255,255,0.02) 0%, transparent 40%), radial-gradient(circle at 50% 50%, rgba(30,42,26,0.5) 0%, transparent 100%)',
        }}
      />

      {/* Chalk decorative lines */}
      <div
        style={{
          position: 'absolute',
          top: 14,
          left: 24,
          right: 24,
          height: 1,
          background:
            'linear-gradient(90deg, transparent, rgba(240,235,224,0.12), rgba(240,235,224,0.18), rgba(240,235,224,0.12), transparent)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 14,
          left: 24,
          right: 24,
          height: 1,
          background:
            'linear-gradient(90deg, transparent, rgba(240,235,224,0.12), rgba(240,235,224,0.18), rgba(240,235,224,0.12), transparent)',
        }}
      />

      <div style={{ position: 'relative', zIndex: 1 }}>
        <div
          style={{
            fontFamily: "'Amatic SC', cursive",
            fontSize: 16,
            fontWeight: 700,
            color: '#C4A96A',
            letterSpacing: '0.3em',
            textTransform: 'uppercase',
            marginBottom: 10,
            textShadow: '0 0 8px rgba(196,169,106,0.3)',
          }}
        >
          ✦&nbsp; Unity Church Fundraiser &nbsp;✦
        </div>
        <h1
          style={{
            fontFamily: "'Amatic SC', cursive",
            fontSize: 58,
            fontWeight: 700,
            color: '#F0EBE0',
            margin: 0,
            lineHeight: 1,
            textShadow:
              '0 0 20px rgba(240,235,224,0.08), 0 2px 4px rgba(0,0,0,0.3)',
            letterSpacing: '0.04em',
          }}
        >
          Native Plant Sale
        </h1>
        <div
          style={{
            fontFamily: "'Crimson Pro', serif",
            fontSize: 17,
            fontWeight: 300,
            fontStyle: 'italic',
            color: 'rgba(240,235,224,0.55)',
            marginTop: 12,
            textShadow: '0 1px 2px rgba(0,0,0,0.3)',
          }}
        >
          Minnesota-grown natives for your garden
        </div>
        {/* Chalk underline */}
        <svg viewBox="0 0 200 8" style={{ width: 160, marginTop: 12, opacity: 0.2 }}>
          <path
            d="M10 4 Q50 2 100 5 Q150 7 190 3"
            stroke="#F0EBE0"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}
