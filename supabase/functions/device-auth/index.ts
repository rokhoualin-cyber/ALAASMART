/// <reference lib="deno.ns" />
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const contentLength = Number(req.headers.get('content-length') ?? '0');
  if (contentLength > 2048) return json({ error: 'body_too_large' }, 413);

  let credentialId = '';
  try {
    const body = await req.json();
    credentialId = String(body?.credential_id ?? '');
  } catch {
    return json({ error: 'invalid_body' }, 400);
  }
  if (!UUID_RE.test(credentialId)) return json({ error: 'invalid_credential' }, 400);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  );

  const email = `anon_${credentialId}@miaoda.com`;

  const { data: mapped, error: mapReadError } = await admin
    .from('anon_credential_map')
    .select('auth_uid')
    .eq('credential_id', credentialId)
    .maybeSingle();

  if (mapReadError) return json({ error: 'credential_lookup_failed' }, 500);
  let uid: string | null = mapped?.auth_uid ?? null;

  if (!uid) {
    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (existingProfile?.id) {
      uid = existingProfile.id;
    } else {
      const password = `${crypto.randomUUID()}${crypto.randomUUID()}`;
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (createError || !created?.user?.id) {
        return json({ error: 'create_failed' }, 500);
      }
      uid = created.user.id;
    }

    const { error: mapInsertError } = await admin
      .from('anon_credential_map')
      .insert({ credential_id: credentialId, auth_uid: uid });

    if (mapInsertError) {
      const { data: concurrentMap, error: concurrentReadError } = await admin
        .from('anon_credential_map')
        .select('auth_uid')
        .eq('credential_id', credentialId)
        .maybeSingle();
      if (concurrentReadError || !concurrentMap?.auth_uid) {
        return json({ error: 'credential_map_failed' }, 500);
      }
      uid = concurrentMap.auth_uid;
    }
  }

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
  });

  if (linkError) return json({ error: 'link_failed' }, 500);

  const hashedToken = link?.properties?.hashed_token;
  if (!hashedToken) return json({ error: 'token_missing' }, 500);

  return json({ hashed_token: hashedToken });
});
