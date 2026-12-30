import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { PLANTS_FALLBACK } from '../lib/plantData';
import { canOrder } from '../lib/cart';
import { useCart } from '../hooks/useCart';
import { usePlants } from '../hooks/usePlants';
import { useSite } from '../contexts/SiteContext';
import { buildGarden, plantType, normalizeColor, parseBloomMonths, heightTier, parseHeightInches } from '../lib/plantScoring';
import { expandBloom } from '../lib/helpers';
import { FILTER_SUN, FILTER_SOIL, COLOR_HEX } from '../lib/constants';
import { fonts, colors, size, btnReset } from '../lib/tokens';

const COUNTS = [5, 8, 12];
// Default (and horticulturally recommended minimum) plants per variety —
// natives read best in clusters of 3+. Adjustable per plant in the results.
const QTY_PER_PLANT = 3;

const GOALS = [
  { code: 'flowers', label: 'Flowers', icon: '\u{1F338}', desc: 'Colorful blooms all season' },
  { code: 'texture', label: 'Texture', icon: '\u{1F33E}', desc: 'Grasses, ferns, and foliage' },
  { code: 'mixed', label: 'Mixed', icon: '\u{1F33F}', desc: 'Balanced flowers and texture' },
];

const ALL_MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
const MONTH_SHORT = { Apr: 'A', May: 'M', Jun: 'J', Jul: 'J', Aug: 'A', Sep: 'S', Oct: 'O' };

function CoverageSummary({ plants }) {
  // Bloom coverage
  const bloomCoverage = new Set();
  plants.forEach((p) => parseBloomMonths(p.bloom_months).forEach((m) => bloomCoverage.add(m)));

  // Height tiers
  const tiers = { ground: 0, mid: 0, tall: 0 };
  plants.forEach((p) => {
    const t = heightTier(parseHeightInches(p.height));
    if (t) tiers[t]++;
  });

  // Types
  const types = {};
  plants.forEach((p) => {
    const t = plantType(p.category);
    types[t] = (types[t] || 0) + 1;
  });

  // Colors
  const plantColors = new Set();
  plants.forEach((p) => {
    const c = normalizeColor(p.color);
    if (c) plantColors.add(c);
  });

  const pollinators = plants.filter((p) => p.is_pollinator).length;

  const pillStyle = (active) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 10px',
    borderRadius: size.radius,
    fontSize: 12,
    fontFamily: fonts.body,
    fontWeight: 500,
    background: active ? colors.forest : colors.tagBg,
    color: active ? colors.textCream : colors.textLight,
    border: `1px solid ${active ? colors.forest : colors.tagBorder}`,
  });

  return (
    <div
      style={{
        background: colors.cardBg,
        borderRadius: size.radiusLarge,
        border: `2px solid ${colors.border}`,
        padding: '14px 16px',
        marginBottom: 16,
      }}
    >
      {/* Bloom timeline */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: colors.textLight, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
          Bloom Coverage
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {ALL_MONTHS.map((m) => (
            <span key={m} style={pillStyle(bloomCoverage.has(m))}>
              {m}
            </span>
          ))}
        </div>
      </div>

      {/* Height + Type + Pollinator row */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: colors.textLight, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
            Heights
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <span style={pillStyle(tiers.ground > 0)}>{'\u{1F331}'} Ground {tiers.ground > 0 && `(${tiers.ground})`}</span>
            <span style={pillStyle(tiers.mid > 0)}>{'\u{1F33F}'} Mid {tiers.mid > 0 && `(${tiers.mid})`}</span>
            <span style={pillStyle(tiers.tall > 0)}>{'\u{1F333}'} Tall {tiers.tall > 0 && `(${tiers.tall})`}</span>
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: colors.textLight, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
            Types
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {Object.entries(types).map(([t, n]) => (
              <span key={t} style={pillStyle(true)}>{t} ({n})</span>
            ))}
          </div>
        </div>

        {pollinators > 0 && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: colors.textLight, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
              Pollinators
            </div>
            <span style={pillStyle(true)}>{'\u{1F41D}'} {pollinators} plant{pollinators !== 1 ? 's' : ''}</span>
          </div>
        )}
      </div>

      {/* Color dots */}
      {plantColors.size > 0 && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: colors.textLight, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
            Colors
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[...plantColors].map((c) => (
              <span
                key={c}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 12,
                  fontFamily: fonts.body,
                  color: colors.textMuted,
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: COLOR_HEX[c] || '#8B7D6B',
                    border: '1.5px solid rgba(0,0,0,0.15)',
                  }}
                />
                {c}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StepChip({ label, icon, selected, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        ...btnReset,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        padding: '16px 24px',
        minHeight: 80,
        minWidth: 100,
        borderRadius: size.radiusLarge,
        fontSize: size.fontBase,
        fontWeight: selected ? 700 : 500,
        background: selected ? colors.forest : colors.cardBg,
        color: selected ? colors.textCream : colors.textMuted,
        border: selected ? `2px solid ${colors.forest}` : `2px solid ${colors.border}`,
        transition: 'all 0.15s',
        flex: 1,
      }}
    >
      <span style={{ fontSize: 28 }}>{icon}</span>
      {label}
    </button>
  );
}

function ResultCard({ plant, qty, onQty, onRemove }) {
  const common = (plant.common_name || plant.name.split('(')[0].trim()) + (plant.is_jumbo ? ' JUMBO' : '');
  const type = plantType(plant.category);
  const color = normalizeColor(plant.color);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '12px 14px',
        background: colors.cardBg,
        borderRadius: size.radius,
        border: `1px solid ${colors.borderLight}`,
      }}
    >
      {plant.image_url ? (
        <img
          src={plant.image_url}
          alt={common}
          style={{
            width: 56,
            height: 56,
            borderRadius: size.radiusSmall,
            objectFit: 'cover',
            flexShrink: 0,
          }}
        />
      ) : (
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: size.radiusSmall,
            background: colors.tagBg,
            flexShrink: 0,
          }}
        />
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontFamily: fonts.body,
            fontSize: size.fontBase,
            fontWeight: 600,
            color: colors.textDark,
          }}
        >
          {common}
        </div>
        <div
          style={{
            fontFamily: fonts.body,
            fontSize: 12,
            color: colors.textLight,
            marginTop: 2,
          }}
        >
          {type} {color ? `\u00B7 ${color}` : ''} {expandBloom(plant.bloom_months) ? `\u00B7 ${expandBloom(plant.bloom_months)}` : ''}
        </div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div
          style={{
            fontFamily: fonts.body,
            fontSize: size.fontBase,
            fontWeight: 700,
            color: colors.textGreenPrice,
          }}
        >
          ${(plant.price * qty).toFixed(2)}
        </div>
        <div style={{ fontFamily: fonts.body, fontSize: 11, color: colors.textLight }}>
          {qty} &times; ${plant.price.toFixed(2)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 2, marginTop: 4 }}>
          {onQty && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: colors.forest,
                borderRadius: size.radiusSmall,
                overflow: 'hidden',
              }}
            >
              <button
                onClick={() => onQty(-1)}
                disabled={qty <= (plant.minimum ?? 1)}
                style={{
                  ...btnReset,
                  background: 'transparent',
                  color: '#D4C99A',
                  width: 34,
                  height: 32,
                  fontSize: 18,
                  opacity: qty <= (plant.minimum ?? 1) ? 0.4 : 1,
                }}
              >
                {'−'}
              </button>
              <span
                style={{
                  color: colors.textCream,
                  fontFamily: fonts.body,
                  fontSize: size.fontSm,
                  fontWeight: 700,
                  minWidth: 22,
                  textAlign: 'center',
                }}
              >
                {qty}
              </span>
              <button
                onClick={() => onQty(1)}
                style={{
                  ...btnReset,
                  background: 'transparent',
                  color: '#D4C99A',
                  width: 34,
                  height: 32,
                  fontSize: 18,
                }}
              >
                +
              </button>
            </div>
          )}
          <button
            onClick={() => onRemove(plant)}
            style={{
              ...btnReset,
              background: 'none',
              color: colors.textLight,
              fontSize: 12,
              padding: '4px 8px',
            }}
          >
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Wizard() {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { site } = useSite();

  // The wizard scores/prices plants, so it needs the same projected
  // legacy shape the shop uses (price from sale_plants, composed name) —
  // the raw v3 plants table has neither, and querying it directly
  // crashed the results render.
  const { sale, allPlants, loading: catalogLoading } = usePlants('', 'All Plants', null);
  const checkoutEnabled = canOrder(sale, site);
  const catalog = supabase ? allPlants : PLANTS_FALLBACK;
  const [sun, setSun] = useState(null);
  const [soil, setSoil] = useState(null);
  const [goal, setGoal] = useState('mixed');
  const [count, setCount] = useState(8);
  const [results, setResults] = useState(null);
  // Per-plant quantity, plant.id → qty. Starts at the recommended 3;
  // adjustable down to 1 before adding to the cart.
  const [quantities, setQuantities] = useState({});

  const qtyFor = (plant) => quantities[plant.id] ?? QTY_PER_PLANT;

  function handleBuild() {
    if (!sun || !soil) return;
    const garden = buildGarden({ sun, soil, goal }, catalog, count);
    setResults(garden);
    setQuantities(Object.fromEntries(garden.map((p) => [p.id, Math.max(p.minimum ?? 1, QTY_PER_PLANT)])));
  }

  function handleQty(plant, delta) {
    setQuantities((prev) => ({
      ...prev,
      [plant.id]: Math.max(plant.minimum ?? 1, (prev[plant.id] ?? QTY_PER_PLANT) + delta),
    }));
  }

  function handleRemove(plant) {
    setResults((prev) => prev.filter((p) => p.id !== plant.id));
  }

  function handleAddAll() {
    for (const plant of results) {
      addToCart(plant, qtyFor(plant));
    }
    navigate('/');
  }

  const total = results
    ? results.reduce((sum, p) => sum + p.price * qtyFor(p), 0)
    : 0;
  const totalPlants = results
    ? results.reduce((sum, p) => sum + qtyFor(p), 0)
    : 0;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: colors.kraft,
        fontFamily: fonts.body,
        padding: '20px 16px',
      }}
    >
      <button
        onClick={() => navigate('/')}
        style={{
          ...btnReset,
          background: 'none',
          fontSize: size.fontMd,
          color: colors.textMuted,
          marginBottom: 20,
        }}
      >
        {'\u2190'} Back to Shop
      </button>

      <h1
        style={{
          fontFamily: fonts.display,
          fontSize: size.font4xl,
          color: colors.textDark,
          margin: '0 0 8px',
        }}
      >
        Build a Garden
      </h1>
      {/* Explainer */}
      {!results && (
        <div
          style={{
            background: colors.cardBg,
            borderRadius: size.radiusLarge,
            border: `2px solid ${colors.border}`,
            padding: '16px 18px',
            marginBottom: 24,
            lineHeight: 1.6,
          }}
        >
          <div style={{ fontSize: size.fontBase, color: colors.textDark, fontWeight: 600, marginBottom: 8 }}>
            How it works
          </div>
          <div style={{ fontSize: size.fontSm, color: colors.textMuted }}>
            We&apos;ll select a mix of native plants designed to thrive together in your
            conditions. Each variety is included <strong>3 times</strong> &mdash; native
            pollinators like bees are most productive when they can visit several of the same
            flower in one trip. The selection balances bloom season (spring through fall),
            height layers (ground cover, mid-height, and tall), and plant types for a natural,
            low-maintenance planting.
          </div>
        </div>
      )}

      {/* Steps */}
      {!results && (
        <>
          <div
            style={{
              fontSize: size.fontXs,
              fontWeight: 600,
              color: colors.textLight,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              marginBottom: 10,
            }}
          >
            Step 1: How much sun?
          </div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 24 }}>
            {FILTER_SUN.map((f) => (
              <StepChip
                key={f.code}
                label={f.label}
                icon={f.icon}
                selected={sun === f.code}
                onClick={() => setSun(f.code)}
              />
            ))}
          </div>

          {/* Step 2: Soil */}
          <div
            style={{
              fontSize: size.fontXs,
              fontWeight: 600,
              color: sun ? colors.textLight : colors.borderLight,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              marginBottom: 10,
            }}
          >
            Step 2: Soil moisture?
          </div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 24, opacity: sun ? 1 : 0.4 }}>
            {FILTER_SOIL.map((f) => (
              <StepChip
                key={f.code}
                label={f.label}
                icon={f.icon}
                selected={soil === f.code}
                onClick={() => { if (sun) setSoil(f.code); }}
              />
            ))}
          </div>

          {/* Step 3: Planting goal */}
          <div
            style={{
              fontSize: size.fontXs,
              fontWeight: 600,
              color: soil ? colors.textLight : colors.borderLight,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              marginBottom: 10,
            }}
          >
            Step 3: What&apos;s the goal?
          </div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 24, opacity: soil ? 1 : 0.4 }}>
            {GOALS.map((g) => (
              <StepChip
                key={g.code}
                label={g.label}
                icon={g.icon}
                selected={goal === g.code}
                onClick={() => { if (soil) setGoal(g.code); }}
              />
            ))}
          </div>

          {/* Step 4: Count */}
          <div
            style={{
              fontSize: size.fontXs,
              fontWeight: 600,
              color: soil ? colors.textLight : colors.borderLight,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              marginBottom: 10,
            }}
          >
            Step 4: How many varieties?
          </div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 6, opacity: soil ? 1 : 0.4 }}>
            {COUNTS.map((n) => (
              <StepChip
                key={n}
                label={`${n} varieties`}
                icon={n === 5 ? '\u{1F331}' : n === 8 ? '\u{1F33F}' : '\u{1F333}'}
                selected={count === n}
                onClick={() => { if (soil) setCount(n); }}
              />
            ))}
          </div>
          <div style={{ fontSize: 12, color: colors.textLight, marginBottom: 28, paddingLeft: 2 }}>
            {count} varieties &times; {QTY_PER_PLANT} each (recommended) = {count * QTY_PER_PLANT} plants &middot; adjustable before you add
          </div>

          {/* Build button */}
          <button
            onClick={handleBuild}
            disabled={!sun || !soil || catalogLoading}
            style={{
              ...btnReset,
              width: '100%',
              background: sun && soil
                ? `linear-gradient(135deg, ${colors.gold}, ${colors.goldDark})`
                : colors.tagBg,
              color: sun && soil ? colors.chalkboard : colors.textLight,
              padding: '16px',
              borderRadius: size.radius,
              fontSize: size.fontLg,
              fontWeight: 700,
              letterSpacing: '0.03em',
              opacity: sun && soil ? 1 : 0.5,
              cursor: sun && soil ? 'pointer' : 'default',
              boxShadow: sun && soil ? `2px 2px 0 ${colors.blackAlpha(0.2)}` : 'none',
            }}
          >
            Build My Garden
          </button>
        </>
      )}

      {/* Results */}
      {results && (
        <>
          <div
            style={{
              fontSize: size.fontXs,
              fontWeight: 600,
              color: colors.textLight,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              marginBottom: 12,
            }}
          >
            Your Garden &mdash; {results.length} varieties &middot; {totalPlants} plants &middot; ${total.toFixed(2)}
          </div>

          <CoverageSummary plants={results} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
            {results.map((p) => (
              <ResultCard
                key={p.id}
                plant={p}
                qty={qtyFor(p)}
                onQty={checkoutEnabled ? (delta) => handleQty(p, delta) : null}
                onRemove={handleRemove}
              />
            ))}
          </div>

          {results.length > 0 && checkoutEnabled && (
            <button
              onClick={handleAddAll}
              style={{
                ...btnReset,
                width: '100%',
                background: `linear-gradient(135deg, ${colors.gold}, ${colors.goldDark})`,
                color: colors.chalkboard,
                padding: '16px',
                borderRadius: size.radius,
                fontSize: size.fontLg,
                fontWeight: 700,
                letterSpacing: '0.03em',
                boxShadow: `2px 2px 0 ${colors.blackAlpha(0.2)}`,
                marginBottom: 12,
              }}
            >
              Add All to Cart ({totalPlants} plants)
            </button>
          )}

          <button
            onClick={() => setResults(null)}
            style={{
              ...btnReset,
              width: '100%',
              background: 'none',
              color: colors.textLight,
              fontSize: size.fontBase,
              padding: '12px',
            }}
          >
            Start Over
          </button>
        </>
      )}
    </div>
  );
}
