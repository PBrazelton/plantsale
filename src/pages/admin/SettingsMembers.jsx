import { useCallback, useEffect, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useSite } from '../../contexts/SiteContext';
import { colors, size } from '../../lib/tokens';
import { Card, SectionHeading, Field, TextInput, Select, Button, ErrorBox, ConfirmDialog } from '../../components/admin/ui';

/** Owner-only. Lists members with emails (RPC) and adds existing users. */
export default function SettingsMembers() {
  const { isOwner, user } = useOutletContext();
  const { site } = useSite();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('admin');
  const [adding, setAdding] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.rpc('site_members_with_email', { target_site_id: site.id });
    setMembers(data || []);
    setError(error?.message || null);
    setLoading(false);
  }, [site.id]);

  useEffect(() => { refresh(); }, [refresh]);

  async function handleAdd(e) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    const { error } = await supabase.rpc('add_site_member', {
      p_site_id: site.id,
      p_email: email.trim(),
      p_role: role,
    });
    setAdding(false);
    if (error) setError(error.message);
    else { setEmail(''); refresh(); }
  }

  async function handleRemove() {
    const target = removeTarget;
    setRemoveTarget(null);
    const { error } = await supabase.from('site_members').delete().eq('id', target.id);
    if (error) setError(error.message);
    else refresh();
  }

  if (!isOwner) return <Navigate to="/admin/settings" replace />;

  return (
    <>
      <Card style={{ maxWidth: 560 }}>
        <SectionHeading>Members</SectionHeading>
        <ErrorBox>{error}</ErrorBox>
        {loading ? (
          <p style={{ color: colors.textMuted }}>Loading…</p>
        ) : (
          members.map(m => (
            <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '10px 0', borderBottom: `1px dashed ${colors.borderLight}` }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: size.fontSm, color: colors.textDark }}>
                  {m.email} {m.user_id === user.id && <span style={{ color: colors.textLight, fontWeight: 400 }}>(you)</span>}
                </div>
                <div style={{ fontSize: size.fontXs, color: colors.textMuted, textTransform: 'capitalize' }}>{m.role}</div>
              </div>
              {m.user_id !== user.id && (
                <Button variant="muted" onClick={() => setRemoveTarget(m)}>Remove</Button>
              )}
            </div>
          ))
        )}
      </Card>

      <Card style={{ maxWidth: 560 }}>
        <SectionHeading>Add a member</SectionHeading>
        <p style={{ color: colors.textLight, fontSize: size.fontSm, marginTop: 0 }}>
          There are no email invites yet — the person must already have an
          account (they can sign up from the admin sign-in page). Then add
          them here by email.
        </p>
        <form onSubmit={handleAdd}>
          <Field label="Email">
            <TextInput type="email" value={email} onChange={e => setEmail(e.target.value)} required />
          </Field>
          <Field label="Role">
            <Select value={role} onChange={e => setRole(e.target.value)}>
              <option value="admin">Admin — manage plants, sales, orders</option>
              <option value="viewer">Viewer — read-only, no customer contact info</option>
              <option value="owner">Owner — full control incl. members</option>
            </Select>
          </Field>
          <Button type="submit" disabled={adding || !email.trim()}>
            {adding ? 'Adding…' : 'Add member'}
          </Button>
        </form>
      </Card>

      <ConfirmDialog
        open={!!removeTarget}
        title="Remove member"
        body={`Remove ${removeTarget?.email} from this site? They lose all admin access immediately.`}
        confirmLabel="Remove"
        danger
        onConfirm={handleRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </>
  );
}
