import { supabase } from '@/db/supabase';
import type {
  AppSettings,
  AppSettingsUpdate,
  Favorite,
  PairingSession,
  Subscription,
  SubscriptionInsert,
  SubscriptionUpdate,
  WatchHistory,
  WatchHistoryInsert,
} from '@/types/types';

export async function fetchSubscriptions(): Promise<Subscription[]> {
  // Read every saved subscription in bounded pages instead of silently
  // truncating the account to the newest 50 records.
  const pageSize = 500;
  const all: Subscription[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const page = Array.isArray(data) ? data : [];
    all.push(...page);
    if (page.length < pageSize) break;
  }
  return all;
}

export async function createSubscription(payload: SubscriptionInsert): Promise<void> {
  const { error } = await supabase.from('subscriptions').insert(payload);
  if (error) throw error;
}

export async function updateSubscription(id: string, payload: SubscriptionUpdate): Promise<void> {
  const { error } = await supabase.from('subscriptions').update(payload).eq('id', id);
  if (error) throw error;
}

export async function deleteSubscription(id: string): Promise<void> {
  const { error } = await supabase.from('subscriptions').delete().eq('id', id);
  if (error) throw error;
}

export async function activateSubscription(id: string): Promise<void> {
  const { error: resetError } = await supabase
    .from('subscriptions')
    .update({ is_active: false })
    .eq('is_active', true);
  if (resetError) throw resetError;

  const { error } = await supabase
    .from('subscriptions')
    .update({ is_active: true, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function fetchFavorites(): Promise<Favorite[]> {
  const { data, error } = await supabase
    .from('favorites')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function addFavorite(payload: {
  channel_id: string;
  channel_name: string;
  channel_logo: string | null;
  channel_url: string | null;
  category: string | null;
}): Promise<void> {
  const { error } = await supabase.from('favorites').insert(payload);
  if (error && !error.message.toLowerCase().includes('duplicate')) throw error;
}

export async function removeFavorite(channelId: string): Promise<void> {
  const { error } = await supabase.from('favorites').delete().eq('channel_id', channelId);
  if (error) throw error;
}

export async function fetchWatchHistory(): Promise<WatchHistory[]> {
  const { data, error } = await supabase
    .from('watch_history')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(60);
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function saveWatchProgress(payload: WatchHistoryInsert): Promise<void> {
  const season = payload.season ?? null;
  const episode = payload.episode ?? null;

  let query = supabase
    .from('watch_history')
    .select('id')
    .eq('kind', payload.kind)
    .eq('media_id', payload.media_id);

  query = season === null ? query.is('season', null) : query.eq('season', season);
  query = episode === null ? query.is('episode', null) : query.eq('episode', episode);

  const { data: existing, error: readError } = await query.maybeSingle();
  if (readError) throw readError;

  if (existing?.id) {
    const { error } = await supabase
      .from('watch_history')
      .update({
        position_seconds: payload.position_seconds,
        duration_seconds: payload.duration_seconds,
        title: payload.title,
        poster: payload.poster ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from('watch_history').insert(payload);
  if (error) throw error;
}

export async function fetchSettings(): Promise<AppSettings | null> {
  const { data, error } = await supabase.from('app_settings').select('*').maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertSettings(patch: AppSettingsUpdate): Promise<void> {
  const { error } = await supabase
    .from('app_settings')
    .upsert({ ...patch, updated_at: new Date().toISOString() }, { onConflict: 'owner_id' });
  if (error) throw error;
}

export async function createPairingSession(code: string): Promise<PairingSession> {
  const { data, error } = await supabase
    .from('pairing_sessions')
    .insert({ code })
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('pairing_session_missing');
  return data;
}

export async function fetchPairingSession(code: string): Promise<PairingSession | null> {
  const { data, error } = await supabase
    .from('pairing_sessions')
    .select('*')
    .eq('code', code)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function consumePairingSession(id: string): Promise<void> {
  const { error } = await supabase
    .from('pairing_sessions')
    .update({ status: 'consumed', payload: null })
    .eq('id', id);
  if (error) throw error;
}

export async function submitPairingPayload(
  code: string,
  subscription: Record<string, unknown>,
): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase.functions.invoke<{ ok?: boolean; error?: string }>(
    'pair-submit',
    { body: { code, subscription } },
  );

  if (error) {
    const text = await error.context?.text?.().catch(() => '');
    return { ok: false, error: text || error.message };
  }
  if (!data?.ok) return { ok: false, error: data?.error ?? 'unknown' };
  return { ok: true };
}
