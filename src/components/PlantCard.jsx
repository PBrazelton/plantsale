import Tag from './Tag';
import { expandBloom, expandSoil, getColorDot, parseCommonName, parseBotanicalName, isPollinator } from '../lib/helpers';
import { BLOOM_NON_DISPLAY } from '../lib/constants';

const btn = {
  border: 'none',
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
  touchAction: 'manipulation',
};

export default function PlantCard({ plant, qty, onAdd }) {
  const col = getColorDot(plant.color);
  const common = parseCommonName(plant.name);
  const botan = parseBotanicalName(plant.name);
  const bee = isPollinator(plant.name);

  return (
    <div
      style={{
        background: '#FFFDF5',
        borderRadius: 4,
        border: 'none',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        boxShadow: '2px 3px 0 #C4B896, 0 4px 12px rgba(60,45,20,0.12)',
        overflow: 'hidden',
        transform: 'rotate(-0.3deg)',
        transition: 'transform 0.15s',
      }}
    >
      {/* Seed-packet top band */}
      <div
        style={{
          background: col
            ? `linear-gradient(135deg, ${col}CC, ${col})`
            : 'linear-gradient(135deg, #8B9B6E, #6E8B58)',
          height: 8,
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: 3,
            background:
              'repeating-linear-gradient(90deg, transparent 0, transparent 8px, rgba(255,255,255,0.15) 8px, rgba(255,255,255,0.15) 9px)',
          }}
        />
      </div>

      <div
        style={{
          padding: '16px 18px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          flex: 1,
          backgroundImage:
            'linear-gradient(rgba(139,125,107,0.03) 1px, transparent 1px)',
          backgroundSize: '100% 24px',
        }}
      >
        {/* Badges */}
        <div
          style={{
            display: 'flex',
            gap: 6,
            flexWrap: 'wrap',
            minHeight: plant.is_jumbo || bee ? 26 : 0,
          }}
        >
          {plant.is_jumbo && (
            <span
              style={{
                background: '#3B5D2E',
                color: '#D4C99A',
                fontSize: 13,
                fontWeight: 700,
                fontFamily: "'Amatic SC', cursive",
                padding: '2px 12px',
                borderRadius: 3,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                boxShadow: '1px 1px 0 rgba(0,0,0,0.15)',
              }}
            >
              Jumbo
            </span>
          )}
          {bee && (
            <span
              style={{
                background: '#B8962E',
                color: '#FFF8E7',
                fontSize: 13,
                fontWeight: 700,
                fontFamily: "'Amatic SC', cursive",
                padding: '2px 12px',
                borderRadius: 3,
                boxShadow: '1px 1px 0 rgba(0,0,0,0.15)',
              }}
            >
              {'\u{1F41D}'} Pollinator
            </span>
          )}
        </div>

        {/* Name */}
        <div>
          <div
            style={{
              fontFamily: "'Amatic SC', cursive",
              fontSize: 28,
              fontWeight: 700,
              color: '#2C2416',
              lineHeight: 1.1,
            }}
          >
            {common}
          </div>
          <div
            style={{
              fontFamily: "'Crimson Pro', serif",
              fontSize: 14,
              color: '#8B7D6B',
              fontStyle: 'italic',
              marginTop: 3,
              letterSpacing: '0.02em',
            }}
          >
            {botan}
          </div>
        </div>

        {/* Tags */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
          {plant.height && <Tag icon={'\u{1F4CF}'} text={plant.height} />}
          {plant.color && col && (
            <Tag
              icon={
                <span
                  style={{
                    display: 'inline-block',
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    background: col,
                    border: '1.5px solid rgba(0,0,0,0.15)',
                    boxShadow: `0 0 3px ${col}44`,
                    marginRight: 2,
                  }}
                />
              }
              text={plant.color}
            />
          )}
          {plant.bloom_months &&
            !BLOOM_NON_DISPLAY.includes(plant.bloom_months) && (
              <Tag icon={'\u{1F338}'} text={expandBloom(plant.bloom_months)} />
            )}
          {plant.sun && (
            <Tag
              icon={
                plant.sun.includes('W')
                  ? '\u{1F332}'
                  : plant.sun.includes('S')
                    ? '\u26C5'
                    : '\u2600\uFE0F'
              }
              text={plant.sun.replace(/,\s*/g, ', ')}
            />
          )}
          {plant.soil && <Tag icon={'\u{1F4A7}'} text={expandSoil(plant.soil)} />}
        </div>

        {/* Price row */}
        <div
          style={{
            marginTop: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 14,
            borderTop: '2px dashed #D6CBAF',
          }}
        >
          <span
            style={{
              fontFamily: "'Amatic SC', cursive",
              fontSize: 34,
              fontWeight: 700,
              color: '#3B5D2E',
              textShadow: '1px 1px 0 rgba(59,93,46,0.1)',
            }}
          >
            ${plant.price.toFixed(2)}
          </span>
          {qty > 0 ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: '#3B5D2E',
                borderRadius: 6,
                overflow: 'hidden',
                boxShadow: '2px 2px 0 rgba(0,0,0,0.15)',
              }}
            >
              <button
                onClick={() => onAdd(plant, -1)}
                style={{
                  ...btn,
                  background: 'transparent',
                  color: '#D4C99A',
                  width: 50,
                  height: 50,
                  fontSize: 24,
                  fontFamily: "'DM Sans', sans-serif",
                }}
              >
                {'\u2212'}
              </button>
              <span
                style={{
                  color: '#F0EBE0',
                  fontFamily: "'Amatic SC', cursive",
                  fontSize: 28,
                  fontWeight: 700,
                  minWidth: 28,
                  textAlign: 'center',
                }}
              >
                {qty}
              </span>
              <button
                onClick={() => onAdd(plant, 1)}
                style={{
                  ...btn,
                  background: 'transparent',
                  color: '#D4C99A',
                  width: 50,
                  height: 50,
                  fontSize: 24,
                  fontFamily: "'DM Sans', sans-serif",
                }}
              >
                +
              </button>
            </div>
          ) : (
            <button
              onClick={() => onAdd(plant, 1)}
              style={{
                ...btn,
                background: '#3B5D2E',
                color: '#F0EBE0',
                padding: '13px 24px',
                borderRadius: 6,
                fontFamily: "'Amatic SC', cursive",
                fontSize: 22,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '2px 2px 0 rgba(0,0,0,0.15)',
                letterSpacing: '0.03em',
              }}
            >
              <span
                style={{
                  fontSize: 18,
                  fontFamily: "'DM Sans', sans-serif",
                  fontWeight: 700,
                }}
              >
                +
              </span>{' '}
              Add to Cart
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
