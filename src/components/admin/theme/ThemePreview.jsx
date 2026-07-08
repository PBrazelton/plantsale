// Live preview: the REAL storefront Header and PlantCard rendered inside a
// ThemeScope carrying the draft theme. CSS-var scoping means the draft
// restyles only this box — the admin chrome outside keeps token fallbacks.

import ThemeScope from '../../ThemeScope';
import Header from '../../Header';
import PlantCard from '../../PlantCard';
import { colors } from '../../../lib/tokens';

const SAMPLE_PLANT = {
  id: 'preview-sample',
  name: 'Anise Hyssop (Agastache foeniculum (BEE))',
  common_name: 'Anise Hyssop',
  botanical_name: 'Agastache foeniculum',
  description: 'Pleasant licorice fragrance; a pollinator magnet.',
  price: 2.25,
  color: 'Purple',
  height: "2-4'",
  sun: 'P, S',
  soil: 'N',
  bloom_months: 'JJAS',
  is_jumbo: false,
  is_pollinator: true,
  category: 'Sunny Native',
  image_url: 'https://khqcejjwqsigpcgpiffs.supabase.co/storage/v1/object/public/plant-images/anise-hyssop.jpeg',
  image_attribution: null,
};

export default function ThemePreview({ theme }) {
  return (
    <div
      style={{
        border: `2px solid ${colors.border}`,
        borderRadius: 8,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <ThemeScope theme={theme}>
        <div style={{ background: 'var(--color-bg)', backgroundImage: 'var(--bg-pattern-image)', backgroundSize: 'var(--bg-pattern-size)' }}>
          <div style={{ zoom: 0.62 }}>
            <Header />
            <div style={{ padding: 24, maxWidth: 340 }}>
              <PlantCard plant={SAMPLE_PLANT} qty={0} onAdd={() => {}} expanded={false} onExpand={() => {}} catalog={[]} cart={{}} />
            </div>
          </div>
        </div>
      </ThemeScope>
    </div>
  );
}
