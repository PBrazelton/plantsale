import { useMemo } from 'react';
import Tag from './Tag';
import CompanionCard from './CompanionCard';
import { expandBloom, expandSoil, getColorDot, parseCommonName, parseBotanicalName, isPollinator } from '../lib/helpers';
import { getCompanions } from '../lib/plantScoring';
import { BLOOM_NON_DISPLAY } from '../lib/constants';
import { fonts, colors, size, btnReset } from '../lib/tokens';

export default function PlantCard({ plant, qty, onAdd, expanded, onExpand, catalog, cart }) {
  const col = getColorDot(plant.color);
  const common = parseCommonName(plant.name);
  const botan = parseBotanicalName(plant.name);
  const bee = isPollinator(plant.name);

  const companions = useMemo(() => {
    if (!expanded || !catalog) return [];
    return getCompanions(plant, catalog, cart || {}, 4);
  }, [expanded, plant, catalog, cart]);

  function handleCardClick(e) {
    // Don't toggle if clicking a button
    if (e.target.closest('button')) return;
    onExpand?.();
  }

  return (
    <div
      onClick={handleCardClick}
      style={{
        background: colors.cardBg,
        borderRadius: size.radiusSmall,
        border: 'none',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        boxShadow: 'var(--shadow-card, 2px 3px 0 #C4B896, 0 4px 12px rgba(60,45,20,0.12))',
        overflow: 'hidden',
        transform: expanded ? 'rotate(0deg)' : 'rotate(-0.3deg)',
        transition: 'transform 0.15s',
        cursor: 'pointer',
      }}
    >
      {/* Plant image */}
      {plant.image_url ? (
        <div style={{ position: 'relative', overflow: 'hidden' }}>
          <img
            src={plant.image_url}
            alt={common}
            loading="lazy"
            style={{
              width: '100%',
              height: expanded ? 220 : 180,
              objectFit: 'cover',
              display: 'block',
              transition: 'height 0.2s',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 4,
              background: col
                ? `linear-gradient(135deg, ${col}CC, ${col})`
                : 'linear-gradient(135deg, #8B9B6E, #6E8B58)',
            }}
          />
          {/* CC-BY / CC-BY-SA library images legally require visible
              attribution on the card (spec §Images & Copyright). */}
          {plant.image_attribution && (
            <div
              style={{
                position: 'absolute',
                bottom: 4,
                right: 0,
                padding: '2px 6px',
                fontSize: 9,
                lineHeight: 1.2,
                fontFamily: fonts.body,
                color: 'rgba(255,255,255,0.85)',
                background: 'rgba(0,0,0,0.45)',
                borderTopLeftRadius: 3,
                maxWidth: '90%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {plant.image_attribution}
            </div>
          )}
        </div>
      ) : (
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
      )}

      <div
        style={{
          padding: '16px 18px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          flex: 1,
          backgroundImage: `linear-gradient(${colors.blackAlpha(0.015)} 1px, transparent 1px)`,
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
                background: colors.badgeJumbo,
                color: '#D4C99A',
                fontSize: 11,
                fontWeight: 700,
                fontFamily: fonts.body,
                padding: '3px 10px',
                borderRadius: 3,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                boxShadow: `1px 1px 0 ${colors.blackAlpha(0.15)}`,
              }}
            >
              Jumbo
            </span>
          )}
          {bee && (
            <span
              style={{
                background: colors.badgePollinator,
                color: '#FFF8E7',
                fontSize: 11,
                fontWeight: 700,
                fontFamily: fonts.body,
                padding: '3px 10px',
                borderRadius: 3,
                boxShadow: `1px 1px 0 ${colors.blackAlpha(0.15)}`,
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
              fontFamily: fonts.body,
              fontSize: size.fontXl,
              fontWeight: 700,
              color: colors.textDark,
              lineHeight: 1.2,
            }}
          >
            {common}
          </div>
          <div
            style={{
              fontFamily: fonts.botanical,
              fontSize: size.fontSm,
              color: colors.textLight,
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

        {/* Description (expanded only) */}
        {expanded && plant.description && (
          <div
            style={{
              fontFamily: fonts.body,
              fontSize: size.fontSm,
              color: colors.textMuted,
              lineHeight: 1.5,
              marginTop: 8,
              padding: '10px 0',
              borderTop: `1px dashed ${colors.borderLight}`,
            }}
          >
            {plant.description}
          </div>
        )}

        {/* Price row */}
        <div
          style={{
            marginTop: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 14,
            borderTop: `2px dashed ${colors.borderLight}`,
          }}
        >
          <span
            style={{
              fontFamily: fonts.body,
              fontSize: size.font2xl,
              fontWeight: 700,
              color: colors.textGreenPrice,
            }}
          >
            ${plant.price.toFixed(2)}
          </span>
          {/* Ordering controls hidden entirely on display-only sites
              (onAdd is null when site.checkout_enabled is false). */}
          {onAdd && (qty > 0 ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: colors.forest,
                borderRadius: size.radius,
                overflow: 'hidden',
                boxShadow: `2px 2px 0 ${colors.blackAlpha(0.15)}`,
              }}
            >
              <button
                onClick={() => onAdd(plant, -1)}
                style={{
                  ...btnReset,
                  background: 'transparent',
                  color: '#D4C99A',
                  width: size.buttonHeight,
                  height: size.buttonHeight,
                  fontSize: 24,
                }}
              >
                {'\u2212'}
              </button>
              <span
                style={{
                  color: colors.textCream,
                  fontFamily: fonts.body,
                  fontSize: size.fontXl,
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
                  ...btnReset,
                  background: 'transparent',
                  color: '#D4C99A',
                  width: size.buttonHeight,
                  height: size.buttonHeight,
                  fontSize: 24,
                }}
              >
                +
              </button>
            </div>
          ) : (
            <button
              onClick={() => onAdd(plant, 1)}
              style={{
                ...btnReset,
                background: colors.forest,
                color: colors.textCream,
                padding: '13px 24px',
                borderRadius: size.radius,
                fontSize: size.fontMd,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: `2px 2px 0 ${colors.blackAlpha(0.15)}`,
              }}
            >
              {plant.minimum > 1 ? '+ Add ' + plant.minimum + ' (minimum)' : '+ Add to Cart'}
            </button>
          ))}
        </div>

        {/* Companion recommendations (expanded only) */}
        {expanded && companions.length > 0 && (
          <div style={{ marginTop: 14 }}>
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
              Goes well with
            </div>
            <div
              style={{
                display: 'flex',
                gap: 8,
                overflowX: 'auto',
                WebkitOverflowScrolling: 'touch',
                paddingBottom: 4,
              }}
            >
              {companions.map((c) => (
                <CompanionCard
                  key={c.plant.id}
                  plant={c.plant}
                  reason={c.reason}
                  onAdd={onAdd}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
