-- Atomically transfer a phone subscription to the TV that owns the pairing code.
-- The subscription is inserted for the TV owner and the one-time code is consumed
-- in the same database transaction. Credentials are never stored in pairing_sessions.payload.

CREATE OR REPLACE FUNCTION public.submit_pairing_subscription(
  p_code text,
  p_subscription jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.pairing_sessions%ROWTYPE;
  v_name text;
  v_type text;
  v_server_url text;
  v_username text;
  v_password text;
  v_m3u_url text;
  v_mac_address text;
BEGIN
  IF p_code IS NULL OR p_code !~ '^[0-9]{6}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_code');
  END IF;

  IF p_subscription IS NULL OR jsonb_typeof(p_subscription) <> 'object' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_payload');
  END IF;

  SELECT *
    INTO v_session
    FROM public.pairing_sessions
   WHERE code = p_code
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;

  IF v_session.status <> 'waiting' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_used');
  END IF;

  IF v_session.expires_at <= now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'expired');
  END IF;

  v_name := nullif(btrim(p_subscription->>'name'), '');
  v_type := p_subscription->>'type';
  v_server_url := nullif(btrim(p_subscription->>'server_url'), '');
  v_username := nullif(btrim(p_subscription->>'username'), '');
  v_password := nullif(p_subscription->>'password', '');
  v_m3u_url := nullif(btrim(p_subscription->>'m3u_url'), '');
  v_mac_address := nullif(upper(btrim(p_subscription->>'mac_address')), '');

  IF v_name IS NULL OR v_type IS NULL OR v_type NOT IN ('xtream', 'm3u', 'm3u8', 'stalker') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_subscription');
  END IF;

  IF v_type = 'xtream' AND (
    v_server_url IS NULL OR v_server_url !~* '^https?://[^/[:space:]]+([/?#][^[:space:]]*)?$'
    OR v_username IS NULL OR v_password IS NULL
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'incomplete_xtream');
  END IF;

  IF v_type IN ('m3u', 'm3u8') AND (
    v_m3u_url IS NULL OR v_m3u_url !~* '^https?://[^/[:space:]]+([/?#][^[:space:]]*)?$'
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'incomplete_url');
  END IF;

  IF v_type = 'stalker' AND (
    v_server_url IS NULL OR v_server_url !~* '^https?://[^/[:space:]]+([/?#][^[:space:]]*)?$'
    OR v_mac_address IS NULL
    OR v_mac_address !~ '^([0-9A-F]{2}:){5}[0-9A-F]{2}$'
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'incomplete_stalker');
  END IF;

  INSERT INTO public.subscriptions (
    owner_id, name, type, server_url, username, password,
    m3u_url, mac_address, expires_at, channel_count, status, is_active
  ) VALUES (
    v_session.owner_id, v_name, v_type::public.subscription_type,
    v_server_url, v_username, v_password, v_m3u_url, v_mac_address,
    NULL, 0, 'active'::public.subscription_status, false
  );

  UPDATE public.pairing_sessions
     SET status = 'received',
         payload = NULL
   WHERE id = v_session.id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_pairing_subscription(text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_pairing_subscription(text, jsonb) FROM anon;
REVOKE ALL ON FUNCTION public.submit_pairing_subscription(text, jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.submit_pairing_subscription(text, jsonb) TO service_role;
