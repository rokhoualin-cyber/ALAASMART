import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const CODE_RE = /^[A-Z0-9]{6}$/;
const TYPES = ['xtream', 'm3u', 'm3u8', 'stalker'];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isHttpUrl(value: string | null): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function clean(value: unknown, max = 500): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const contentLength = Number(req.headers.get('content-length') ?? '0');
  if (contentLength > 8192) return json({ error: 'body_too_large' }, 413);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid_body' }, 400);
  }

  const code = String(body?.code ?? '').trim().toUpperCase();
  if (!CODE_RE.test(code)) return json({ error: 'invalid_code' }, 400);

  const raw = (body?.subscription ?? {}) as Record<string, unknown>;
  const type = String(raw.type ?? '');
  if (!TYPES.includes(type)) return json({ error: 'invalid_type' }, 400);

  const name = clean(raw.name, 80);
  if (!name) return json({ error: 'missing_name' }, 400);

  const payload = {
    name,
    type,
    server_url: clean(raw.server_url),
    username: clean(raw.username, 120),
    password: clean(raw.password, 120),
    m3u_url: clean(raw.m3u_url, 800),
    mac_address: clean(raw.mac_address, 40),
  };

  if (type === 'xtream' && (!isHttpUrl(payload.server_url) || !payload.username || !payload.password)) {
    return json({ error: 'incomplete_xtream' }, 400);
  }
  if ((type === 'm3u' || type === 'm3u8') && !isHttpUrl(payload.m3u_url)) {
    return json({ error: 'incomplete_url' }, 400);
  }
  if (
    type === 'stalker' &&
    (!isHttpUrl(payload.server_url) || !/^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/.test(payload.mac_address ?? ''))
  ) {
    return json({ error: 'incomplete_stalker' }, 400);
  }

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  );

  const { data: session, error: readError } = await admin
    .from('pairing_sessions')
    .select('id, status, expires_at')
    .eq('code', code)
    .maybeSingle();

  if (readError) return json({ error: 'lookup_failed' }, 500);
  if (!session) return json({ error: 'not_found' }, 404);
  if (session.status !== 'waiting') return json({ error: 'already_used' }, 409);
  if (new Date(session.expires_at).getTime() < Date.now()) {
    return json({ error: 'expired' }, 410);
  }

  const { data: updated, error: updateError } = await admin
    .from('pairing_sessions')
    .update({ status: 'received', payload })
    .eq('id', session.id)
    .eq('status', 'waiting')
    .select('id')
    .maybeSingle();

  if (updateError) return json({ error: 'submit_failed' }, 500);
  if (!updated) return json({ error: 'already_used' }, 409);

  return json({ ok: true });
});
