import { useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useSite } from '../../contexts/SiteContext';
import { useLibrarySearch } from '../../hooks/useLibrarySearch';
import { useSitePlants } from '../../hooks/useSitePlants';
import { colors, size } from '../../lib/tokens';
import { Card, SectionHeading, TextInput, Button, ErrorBox } from '../../components/admin/ui';

/**
 * Import plants from the platform library into the site catalog.
 * Creates `plants` rows with library_plant_id set, and copies the default
 * library image into plant_images with provenance (license/attribution)
 * carried over verbatim. The image is REFERENCED by URL, not byte-copied
 * — same Supabase project; accepted coupling per the plan.
 */
export default function PlantImport() {
  const { canManage } = useOutletContext();
  const { site } = useSite();
  const { data: sitePlants, refresh: refreshCatalog } = useSitePlants();
  const [query, setQuery] = useState('');
  const { data: results, loading } = useLibrarySearch(query);
  const [selected, setSelected] = useState(new Set());
  const [error, setError] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importedNow, setImportedNow] = useState([]);
  const navigate = useNavigate();

  const alreadyImported = useMemo(
    () => new Set(sitePlants.map(p => p.library_plant_id).filter(Boolean)),
    [sitePlants]
  );

  function toggle(id) {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function handleImport() {
    setImporting(true);
    setError(null);
    const picked = results.filter(r => selected.has(r.id));
    const names = [];
    for (const lib of picked) {
      const { data: plant, error: insErr } = await supabase
        .from('plants')
        .insert({
          site_id: site.id,
          common_name: lib.common_name,
          botanical_name: lib.botanical_name,
          description: lib.description,
          sun: lib.sun,
          soil: lib.soil,
          height: lib.height,
          color: lib.color,
          bloom_months: lib.bloom_months,
          category: lib.category || 'other',
          is_pollinator: lib.is_pollinator_plant, // library column name differs
          library_plant_id: lib.id,
          is_active: true,
          sort_order: (sitePlants.length + names.length + 1) * 10,
        })
        .select('id')
        .single();
      if (insErr) { setError(`${lib.common_name}: ${insErr.message}`); break; }

      const defaultImage = lib.library_images?.find(i => i.is_default) || lib.library_images?.[0];
      if (defaultImage) {
        const { error: imgErr } = await supabase.from('plant_images').insert({
          plant_id: plant.id,
          site_id: site.id,
          storage_path: `library-ref/${lib.id}`,
          public_url: defaultImage.public_url,
          source: 'plant-library',
          license: defaultImage.license,
          attribution: defaultImage.attribution,
          is_primary: true,
          sort_order: 0,
        });
        if (imgErr) { setError(`${lib.common_name} image: ${imgErr.message}`); break; }
      }
      names.push(lib.common_name);
    }
    setImportedNow(prev => [...prev, ...names]);
    setSelected(new Set());
    await refreshCatalog();
    setImporting(false);
  }

  if (!canManage) return <Card><p style={{ color: colors.textMuted }}>Read-only access.</p></Card>;

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <SectionHeading>Import from plant library</SectionHeading>
        <Button variant="muted" onClick={() => navigate('/admin/plants')}>Back to catalog</Button>
      </div>

      <TextInput
        placeholder="Search by common or botanical name…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoFocus
        style={{ marginBottom: 14 }}
      />

      {importedNow.length > 0 && (
        <p style={{ color: colors.forest, fontSize: size.fontSm }}>
          Imported: {importedNow.join(', ')} ✓
        </p>
      )}
      <ErrorBox>{error}</ErrorBox>

      {loading && <p style={{ color: colors.textMuted }}>Searching…</p>}
      {!loading && query.trim().length >= 2 && results.length === 0 && (
        <p style={{ color: colors.textMuted }}>Nothing in the library matches "{query}".</p>
      )}
      {query.trim().length < 2 && (
        <p style={{ color: colors.textLight, fontSize: size.fontSm }}>
          Type at least two characters to search the shared library of native plants.
        </p>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12, marginTop: 8 }}>
        {results.map(lib => {
          const img = lib.library_images?.find(i => i.is_default) || lib.library_images?.[0];
          const done = alreadyImported.has(lib.id);
          const checked = selected.has(lib.id);
          return (
            <div
              key={lib.id}
              onClick={() => !done && toggle(lib.id)}
              style={{
                border: `2px solid ${checked ? colors.forest : colors.borderLight}`,
                borderRadius: size.radius,
                overflow: 'hidden',
                cursor: done ? 'default' : 'pointer',
                opacity: done ? 0.55 : 1,
                background: 'white',
              }}
            >
              <div style={{ height: 110, background: colors.tagBg, position: 'relative' }}>
                {img && <img src={img.public_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                {img?.attribution && (
                  <div style={{ position: 'absolute', bottom: 0, right: 0, fontSize: 9, background: 'rgba(0,0,0,0.45)', color: 'rgba(255,255,255,0.85)', padding: '1px 5px', maxWidth: '95%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {img.attribution}
                  </div>
                )}
                {!done && (
                  <input type="checkbox" readOnly checked={checked} style={{ position: 'absolute', top: 8, left: 8, width: 18, height: 18 }} />
                )}
              </div>
              <div style={{ padding: 10 }}>
                <div style={{ fontWeight: 600, fontSize: size.fontSm, color: colors.textDark }}>
                  {lib.common_name} {done && <span style={{ fontWeight: 400, color: colors.textLight }}>· in catalog</span>}
                </div>
                <div style={{ fontSize: size.fontXs, fontStyle: 'italic', color: colors.textLight }}>{lib.botanical_name}</div>
                <div style={{ fontSize: size.fontXs, color: colors.textMuted, marginTop: 4 }}>
                  {[lib.height, lib.color, lib.sun && `sun: ${lib.sun}`].filter(Boolean).join(' · ')}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {selected.size > 0 && (
        <div style={{ position: 'sticky', bottom: 12, marginTop: 16, textAlign: 'right' }}>
          <Button onClick={handleImport} disabled={importing} style={{ boxShadow: '0 2px 10px rgba(0,0,0,0.25)' }}>
            {importing ? 'Importing…' : `Add ${selected.size} to catalog`}
          </Button>
        </div>
      )}
    </Card>
  );
}
