// Shared gate for the admin-only Worker routes. The caller's role is read
// fresh from the database on every request.
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const deny = (error,status) => ({denied:Response.json({error},{status})});

export async function siteAdmin(request,db) {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return deny('Sign in again.',401);
  const {data,error} = await db.auth.getUser(token);
  if (error || !data?.user?.id) return deny('Sign in again.',401);
  const body = await request.json().catch(()=>null);
  if (!uuid.test(body?.site_id) || !uuid.test(body.sale_id)) return deny('Invalid request.',400);
  const member = await db.from('site_members').select('role')
    .eq('site_id',body.site_id).eq('user_id',data.user.id).maybeSingle();
  if (member.error) throw new Error('Membership unavailable');
  if (!['owner','admin'].includes(member.data?.role)) return deny('Admin access required.',403);
  return {user:data.user.id,body};
}
