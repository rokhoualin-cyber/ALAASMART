/// <reference lib="deno.ns" />
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

const securityHeaders = {
  'Cache-Control': 'no-store, max-age=0',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

const CODE_RE = /^\d{8}$/;
const TYPES = ['xtream', 'm3u', 'm3u8', 'stalker'];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, ...securityHeaders, 'Content-Type': 'application/json' },
  });
}

function html(body: string, status = 200) {
  return new Response(body, {
    status,
    headers: { ...corsHeaders, ...securityHeaders, 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function pairingPage(code: string) {
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <title>Ajouter un abonnement — ALAA SMART</title>
  <style>
    :root{color-scheme:dark;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#090d15;color:#f4f6fb}
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;padding:28px 16px;background:radial-gradient(circle at 50% 0,#1b2c45 0,#090d15 55%)}
    main{width:min(100%,520px);margin:0 auto}
    .brand{font-size:12px;letter-spacing:.22em;color:#9eb9df;font-weight:700;text-align:center;margin:8px 0 24px}
    section{background:#111a28;border:1px solid #28384e;border-radius:18px;padding:24px;box-shadow:0 18px 55px #0008}
    h1{font-size:23px;margin:0 0 8px;text-align:center}
    .intro{color:#aab7c9;text-align:center;font-size:14px;line-height:1.55;margin:0 0 22px}
    .code{font-size:25px;letter-spacing:.22em;font-weight:800;text-align:center;color:#9ec5ff;margin:0 0 22px}
    label{display:block;font-size:13px;font-weight:650;color:#d7e1ef;margin:14px 0 7px}
    input,select{width:100%;min-height:46px;border:1px solid #34465e;border-radius:9px;background:#0b1320;color:#f4f6fb;padding:11px 12px;font:inherit;font-size:15px;outline:none}
    input:focus,select:focus{border-color:#75aaff;box-shadow:0 0 0 3px #75aaff22}
    input::placeholder{color:#718198}
    .hint{color:#8494aa;font-size:12px;line-height:1.5;margin:7px 0 0}
    button{width:100%;min-height:48px;border:0;border-radius:9px;background:#3979d8;color:white;font-weight:750;font-size:15px;margin-top:22px;cursor:pointer}
    button:disabled{opacity:.55;cursor:wait}
    #status{min-height:22px;margin:16px 0 0;text-align:center;color:#f3bd80;font-size:13px;line-height:1.5}
    #status.success{color:#8fe0b2}
    .foot{color:#718198;text-align:center;font-size:11px;margin:18px 0}
    [hidden]{display:none!important}
  </style>
</head>
<body>
  <main>
    <div class="brand">ALAA SMART</div>
    <section>
      <h1>Ajouter un abonnement</h1>
      <p class="intro">Saisissez les informations de votre abonnement. Il sera ajouté au téléviseur associé à ce code.</p>
      <div class="code">${code}</div>
      <form id="form">
        <label for="name">Nom de l’abonnement</label>
        <input id="name" maxlength="80" required autocomplete="off" placeholder="Mon abonnement IPTV">

        <label for="type">Type d’abonnement</label>
        <select id="type">
          <option value="xtream">Xtream Codes</option>
          <option value="m3u">M3U</option>
          <option value="m3u8">M3U8</option>
          <option value="stalker">Stalker / MAG</option>
        </select>

        <div id="server-wrap">
          <label for="server">Adresse du serveur / portail</label>
          <input id="server" type="url" maxlength="500" placeholder="https://serveur.example">
        </div>

        <div id="xtream-wrap">
          <label for="username">Identifiant</label>
          <input id="username" maxlength="120" autocomplete="off">
          <label for="password">Mot de passe</label>
          <input id="password" type="password" maxlength="120" autocomplete="off">
        </div>

        <div id="playlist-wrap" hidden>
          <label for="playlist">Lien de la playlist</label>
          <input id="playlist" type="url" maxlength="800" placeholder="https://.../playlist.m3u">
        </div>

        <div id="mac-wrap" hidden>
          <label for="mac">Adresse MAC</label>
          <input id="mac" maxlength="17" pattern="([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}" placeholder="00:1A:79:XX:XX:XX" autocapitalize="characters">
        </div>

        <button id="submit" type="submit">Envoyer au téléviseur</button>
      </form>
      <p id="status" role="status" aria-live="polite"></p>
    </section>
    <p class="foot">Code à usage unique · Expiration après 10 minutes · Aucun accès aux réglages du téléviseur</p>
  </main>
  <script>
    (() => {
      const code = '${code}';
      const form = document.getElementById('form');
      const type = document.getElementById('type');
      const serverWrap = document.getElementById('server-wrap');
      const xtreamWrap = document.getElementById('xtream-wrap');
      const playlistWrap = document.getElementById('playlist-wrap');
      const macWrap = document.getElementById('mac-wrap');
      const server = document.getElementById('server');
      const username = document.getElementById('username');
      const password = document.getElementById('password');
      const playlist = document.getElementById('playlist');
      const mac = document.getElementById('mac');
      const button = document.getElementById('submit');
      const status = document.getElementById('status');

      function syncFields() {
        const value = type.value;
        const xtream = value === 'xtream';
        const stalker = value === 'stalker';
        const m3u = value === 'm3u' || value === 'm3u8';
        serverWrap.hidden = m3u;
        xtreamWrap.hidden = !xtream;
        playlistWrap.hidden = !m3u;
        macWrap.hidden = !stalker;
        server.required = xtream || stalker;
        username.required = xtream;
        password.required = xtream;
        playlist.required = m3u;
        mac.required = stalker;
      }
      type.addEventListener('change', syncFields);
      syncFields();

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const subscription = {
          name: document.getElementById('name').value.trim(),
          type: type.value,
          server_url: server.value.trim() || null,
          username: username.value.trim() || null,
          password: password.value || null,
          m3u_url: playlist.value.trim() || null,
          mac_address: mac.value.trim().toUpperCase() || null
        };
        button.disabled = true;
        status.className = '';
        status.textContent = 'Envoi sécurisé en cours…';
        try {
          const response = await fetch(location.href, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, subscription })
          });
          const result = await response.json();
          if (!response.ok || !result.ok) {
            const messages = {
              not_found: 'Code introuvable. Vérifiez le QR affiché sur le téléviseur.',
              expired: 'Ce code a expiré. Générez un nouveau QR sur le téléviseur.',
              already_used: 'Ce code a déjà été utilisé. Générez un nouveau QR.',
              incomplete_xtream: 'Vérifiez le serveur, l’identifiant et le mot de passe.',
              incomplete_url: 'Vérifiez le lien M3U/M3U8.',
              incomplete_stalker: 'Vérifiez le portail et l’adresse MAC.'
            };
            throw new Error(messages[result.error] || 'Envoi impossible. Vérifiez les informations et réessayez.');
          }
          form.reset();
          form.reset();
          form.hidden = true;
          status.className = 'success';
          status.textContent = 'Abonnement ajouté au téléviseur. Vous pouvez fermer cette page.';
        } catch (error) {
          status.textContent = error instanceof Error ? error.message : 'Une erreur est survenue. Réessayez.';
          button.disabled = false;
        }
      });
    })();
  </script>
</body>
</html>`;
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

  if (req.method === 'GET') {
    const code = new URL(req.url).searchParams.get('code') ?? '';
    if (!CODE_RE.test(code)) {
      return html('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Code invalide</title><body style="font-family:system-ui;background:#090d15;color:white;padding:32px;text-align:center"><h1>Code invalide</h1><p>Scannez le QR code affiché sur le téléviseur.</p></body></html>', 400);
    }
    return html(pairingPage(code));
  }

  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const contentLength = Number(req.headers.get('content-length') ?? '0');
  if (contentLength > 8192) return json({ error: 'body_too_large' }, 413);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid_body' }, 400);
  }

  const code = String(body?.code ?? '').trim();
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
    password: typeof raw.password === 'string' && raw.password.length > 0 ? raw.password.slice(0, 120) : null,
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

  const { data, error } = await admin.rpc('submit_pairing_subscription', {
    p_code: code,
    p_subscription: payload,
  });

  if (error) return json({ error: 'submit_failed' }, 500);
  const result = data as { ok?: boolean; error?: string } | null;
  if (!result?.ok) {
    const reason = result?.error ?? 'submit_failed';
    const status = reason === 'not_found' ? 404 : reason === 'expired' ? 410 : reason === 'already_used' ? 409 : 400;
    return json({ error: reason }, status);
  }

  return json({ ok: true });
});
