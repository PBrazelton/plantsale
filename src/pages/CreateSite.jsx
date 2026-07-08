import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { fonts, colors, size } from '../lib/tokens';
import { styles, Button, ErrorBox, Field, TextInput, TextArea } from '../components/admin/ui';
import { LoginForm, CenteredMessage } from '../components/admin/AuthGate';
import { normalizeSlug, validateSlugFormat } from '../lib/slug';
import { THEME_PRESETS } from '../lib/themePresets';
import { mergeTheme, UNITY_THEME } from '../lib/theme';
import ThemePreview from '../components/admin/theme/ThemePreview';

const STEPS = ['Web address', 'Basic info', 'Theme', 'Terms'];

const PLACEHOLDER_TOS = `Terms of Service (placeholder — a real ToS drafted by counsel is required before public signup; see SPEC §Trust & safety)

1. You are responsible for the content you publish, including having the right to use any images you upload.
2. Orders placed through your storefront are agreements between you and your buyers; the platform is not a party to them.
3. Don't use the platform for anything unlawful. We may suspend sites that violate these terms.
4. Image takedown requests are honored per our DMCA process.
5. The platform is provided as-is, without warranty.`;

/** /create-site — 4-step wizard. Requires a session. */
export default function CreateSite() {
  const [session, setSession] = useState(undefined); // undefined = resolving

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub?.subscription?.unsubscribe();
  }, []);

  if (session === undefined) return <CenteredMessage>Loading…</CenteredMessage>;
  if (!session) return <LoginForm />;
  return <Wizard />;
}

function Wizard() {
  const [step, setStep] = useState(0);
  const [slug, setSlug] = useState('');
  const [slugState, setSlugState] = useState({ status: 'idle', message: null }); // idle|checking|available|unavailable
  const [info, setInfo] = useState({ name: '', contact_email: '', contact_phone: '', about: '' });
  const [presetKey, setPresetKey] = useState(THEME_PRESETS[0].key);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const debounceRef = useRef();

  // Debounced availability check against the slug_available RPC.
  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (!slug) { setSlugState({ status: 'idle', message: null }); return; }
    const formatProblem = validateSlugFormat(slug);
    if (formatProblem) { setSlugState({ status: 'unavailable', message: formatProblem }); return; }
    setSlugState({ status: 'checking', message: null });
    debounceRef.current = setTimeout(async () => {
      const { data, error } = await supabase.rpc('slug_available', { p_slug: slug });
      if (error) setSlugState({ status: 'unavailable', message: error.message });
      else if (data) setSlugState({ status: 'available', message: null });
      else setSlugState({ status: 'unavailable', message: 'That address is taken or reserved.' });
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [slug]);

  const preset = THEME_PRESETS.find(p => p.key === presetKey);

  async function handleCreate() {
    setCreating(true);
    setError(null);
    const { error } = await supabase.rpc('create_site', {
      p_slug: slug,
      p_name: info.name.trim(),
      p_contact_email: info.contact_email.trim() || null,
      p_theme: preset.theme,
      p_contact_phone: info.contact_phone.trim() || null,
      p_about: info.about.trim() || null,
      p_accept_terms: true,
    });
    if (error) {
      setCreating(false);
      // Slug race: someone claimed it between the check and the insert.
      if (/taken|not allowed|duplicate|unique/i.test(error.message)) {
        setStep(0);
        setSlugState({ status: 'unavailable', message: 'That address was just taken — pick another.' });
      } else {
        setError(error.message);
      }
      return;
    }
    // HARD load, not navigate(): SiteProvider resolves the tenant once per
    // generation and won't re-run resolveSlug() on client-side navigation.
    window.location.assign(`/admin?site=${slug}`);
  }

  const canNext =
    step === 0 ? slugState.status === 'available' :
    step === 1 ? info.name.trim() && info.contact_email.trim() :
    step === 2 ? true :
    accepted;

  return (
    <div style={{ minHeight: '100vh', background: colors.kraft, fontFamily: fonts.body, padding: '32px 16px' }}>
      <div style={{ maxWidth: 640, margin: '0 auto' }}>
        <h1 style={{ fontFamily: fonts.display, fontSize: 44, color: colors.textDark, margin: '0 0 4px' }}>
          Set up your plant sale site
        </h1>

        {/* Step indicator */}
        <div style={{ display: 'flex', gap: 6, margin: '16px 0 24px', flexWrap: 'wrap' }}>
          {STEPS.map((label, i) => (
            <div key={label} style={{
              padding: '6px 12px', borderRadius: 14, fontSize: size.fontXs, fontWeight: 600,
              background: i === step ? colors.forest : i < step ? colors.tagBg : 'transparent',
              color: i === step ? colors.textCream : colors.textMuted,
              border: `1px solid ${i <= step ? 'transparent' : colors.borderLight}`,
            }}>
              {i < step ? '✓ ' : `${i + 1}. `}{label}
            </div>
          ))}
        </div>

        <div style={{ ...styles.card }}>
          {step === 0 && (
            <>
              <Field label="Your site's web address">
                <TextInput
                  value={slug}
                  onChange={e => setSlug(normalizeSlug(e.target.value))}
                  placeholder="riverside-garden-club"
                  autoFocus
                />
              </Field>
              <p style={{ fontSize: size.fontSm, color: colors.textMuted, marginTop: -6 }}>
                {slug ? <><strong>{slug}</strong>.plantsalesite.com</> : 'Lowercase letters, numbers, and hyphens.'}
              </p>
              {slugState.status === 'checking' && <p style={{ fontSize: size.fontSm, color: colors.textLight }}>Checking availability…</p>}
              {slugState.status === 'available' && <p style={{ fontSize: size.fontSm, color: colors.forest, fontWeight: 600 }}>✓ Available</p>}
              {slugState.status === 'unavailable' && <p style={{ fontSize: size.fontSm, color: '#8A3A3A' }}>{slugState.message}</p>}
            </>
          )}

          {step === 1 && (
            <>
              <Field label="Organization name">
                <TextInput value={info.name} onChange={e => setInfo(f => ({ ...f, name: e.target.value }))} placeholder="Riverside Garden Club" autoFocus />
              </Field>
              <Field label="Contact email">
                <TextInput type="email" value={info.contact_email} onChange={e => setInfo(f => ({ ...f, contact_email: e.target.value }))} />
              </Field>
              <Field label="Phone (optional)">
                <TextInput value={info.contact_phone} onChange={e => setInfo(f => ({ ...f, contact_phone: e.target.value }))} />
              </Field>
              <Field label="About your organization (optional)">
                <TextArea value={info.about} onChange={e => setInfo(f => ({ ...f, about: e.target.value }))} />
              </Field>
            </>
          )}

          {step === 2 && (
            <>
              <p style={{ fontSize: size.fontSm, color: colors.textMuted, marginTop: 0 }}>
                Pick a starting look — everything is editable later in Settings → Theme.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                {THEME_PRESETS.map(p => (
                  <Button
                    key={p.key}
                    variant={p.key === presetKey ? 'primary' : 'muted'}
                    onClick={() => setPresetKey(p.key)}
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
              <ThemePreview theme={mergeTheme(UNITY_THEME, {
                ...preset.theme,
                headerCopy: { kicker: '', heading: info.name || 'Your Plant Sale', subheading: 'Preview' },
              })} />
            </>
          )}

          {step === 3 && (
            <>
              <p style={{ fontSize: size.fontSm, color: colors.textMuted, marginTop: 0 }}>Terms of Service</p>
              <textarea
                readOnly
                value={PLACEHOLDER_TOS}
                rows={10}
                style={{ width: '100%', padding: 12, fontSize: 13, color: colors.textMuted, border: `1px solid ${colors.border}`, borderRadius: 6, background: 'white', boxSizing: 'border-box', resize: 'vertical' }}
              />
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: size.fontSm, color: colors.textDark, margin: '12px 0' }}>
                <input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />
                I accept the Terms of Service on behalf of {info.name || 'my organization'}.
              </label>
            </>
          )}

          <ErrorBox>{error}</ErrorBox>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', marginTop: 8 }}>
            <Button variant="muted" onClick={() => setStep(s => s - 1)} disabled={step === 0 || creating}>
              Back
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={() => setStep(s => s + 1)} disabled={!canNext}>Next</Button>
            ) : (
              <Button onClick={handleCreate} disabled={!canNext || creating}>
                {creating ? 'Creating your site…' : 'Create my site'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
