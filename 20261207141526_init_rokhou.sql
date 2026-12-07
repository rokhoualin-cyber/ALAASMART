-- ROKHOU CINEMA — schéma initial

CREATE TYPE public.user_role AS ENUM ('user', 'admin');
CREATE TYPE public.subscription_type AS ENUM ('xtream', 'm3u', 'm3u8', 'stalker');
CREATE TYPE public.subscription_status AS ENUM ('active', 'expired', 'error');
CREATE TYPE public.media_kind AS ENUM ('film', 'series', 'channel');
CREATE TYPE public.pairing_status AS ENUM ('waiting', 'received', 'consumed');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  phone text,
  role public.user_role NOT NULL DEFAULT 'user',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, phone, role)
  VALUES (NEW.id, NEW.email, NEW.phone, 'user'::public.user_role);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE FUNCTION public.get_user_role(uid uuid)
RETURNS public.user_role
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = uid;
$$;

-- Correspondance identifiant d'appareil -> compte anonyme (service role uniquement)
CREATE TABLE public.anon_credential_map (
  credential_id uuid PRIMARY KEY,
  auth_uid uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  type public.subscription_type NOT NULL,
  server_url text,
  username text,
  password text,
  m3u_url text,
  mac_address text,
  status public.subscription_status NOT NULL DEFAULT 'active',
  channel_count integer NOT NULL DEFAULT 0,
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX subscriptions_owner_idx ON public.subscriptions (owner_id, created_at DESC);

CREATE TABLE public.favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel_id text NOT NULL,
  channel_name text NOT NULL,
  channel_logo text,
  channel_url text,
  category text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT favorites_owner_channel_key UNIQUE (owner_id, channel_id)
);
CREATE INDEX favorites_owner_idx ON public.favorites (owner_id, created_at DESC);

CREATE TABLE public.watch_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind public.media_kind NOT NULL,
  media_id text NOT NULL,
  title text NOT NULL,
  poster text,
  season integer,
  episode integer,
  position_seconds integer NOT NULL DEFAULT 0,
  duration_seconds integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX watch_history_unique_idx ON public.watch_history
  (owner_id, kind, media_id, COALESCE(season, 0), COALESCE(episode, 0));
CREATE INDEX watch_history_owner_idx ON public.watch_history (owner_id, updated_at DESC);

CREATE TABLE public.app_settings (
  owner_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  language text NOT NULL DEFAULT 'ar',
  player text NOT NULL DEFAULT 'native',
  quality text NOT NULL DEFAULT 'auto',
  audio_language text NOT NULL DEFAULT 'ar',
  subtitle_language text NOT NULL DEFAULT 'off',
  background_rotation boolean NOT NULL DEFAULT true,
  remote_sensitivity text NOT NULL DEFAULT 'normal',
  parental_pin text NOT NULL DEFAULT '1234',
  parental_locked boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.pairing_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.pairing_status NOT NULL DEFAULT 'waiting',
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes')
);
CREATE INDEX pairing_sessions_owner_idx ON public.pairing_sessions (owner_id, created_at DESC);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anon_credential_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watch_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pairing_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role IS NOT DISTINCT FROM public.get_user_role(auth.uid()));
CREATE POLICY "profiles_admin_all" ON public.profiles
  FOR ALL TO authenticated
  USING (public.get_user_role(auth.uid()) = 'admin'::public.user_role)
  WITH CHECK (public.get_user_role(auth.uid()) = 'admin'::public.user_role);

CREATE POLICY "subscriptions_select_own" ON public.subscriptions
  FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "subscriptions_insert_own" ON public.subscriptions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "subscriptions_update_own" ON public.subscriptions
  FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "subscriptions_delete_own" ON public.subscriptions
  FOR DELETE TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "subscriptions_admin_all" ON public.subscriptions
  FOR ALL TO authenticated
  USING (public.get_user_role(auth.uid()) = 'admin'::public.user_role)
  WITH CHECK (public.get_user_role(auth.uid()) = 'admin'::public.user_role);

CREATE POLICY "favorites_select_own" ON public.favorites
  FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "favorites_insert_own" ON public.favorites
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "favorites_update_own" ON public.favorites
  FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "favorites_delete_own" ON public.favorites
  FOR DELETE TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "favorites_admin_all" ON public.favorites
  FOR ALL TO authenticated
  USING (public.get_user_role(auth.uid()) = 'admin'::public.user_role)
  WITH CHECK (public.get_user_role(auth.uid()) = 'admin'::public.user_role);

CREATE POLICY "watch_history_select_own" ON public.watch_history
  FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "watch_history_insert_own" ON public.watch_history
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "watch_history_update_own" ON public.watch_history
  FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "watch_history_delete_own" ON public.watch_history
  FOR DELETE TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "watch_history_admin_all" ON public.watch_history
  FOR ALL TO authenticated
  USING (public.get_user_role(auth.uid()) = 'admin'::public.user_role)
  WITH CHECK (public.get_user_role(auth.uid()) = 'admin'::public.user_role);

CREATE POLICY "app_settings_select_own" ON public.app_settings
  FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "app_settings_insert_own" ON public.app_settings
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "app_settings_update_own" ON public.app_settings
  FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "app_settings_delete_own" ON public.app_settings
  FOR DELETE TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "app_settings_admin_all" ON public.app_settings
  FOR ALL TO authenticated
  USING (public.get_user_role(auth.uid()) = 'admin'::public.user_role)
  WITH CHECK (public.get_user_role(auth.uid()) = 'admin'::public.user_role);

CREATE POLICY "pairing_sessions_select_own" ON public.pairing_sessions
  FOR SELECT TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "pairing_sessions_insert_own" ON public.pairing_sessions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "pairing_sessions_update_own" ON public.pairing_sessions
  FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "pairing_sessions_delete_own" ON public.pairing_sessions
  FOR DELETE TO authenticated USING (auth.uid() = owner_id);
CREATE POLICY "pairing_sessions_admin_all" ON public.pairing_sessions
  FOR ALL TO authenticated
  USING (public.get_user_role(auth.uid()) = 'admin'::public.user_role)
  WITH CHECK (public.get_user_role(auth.uid()) = 'admin'::public.user_role);

ALTER PUBLICATION supabase_realtime ADD TABLE public.pairing_sessions;
