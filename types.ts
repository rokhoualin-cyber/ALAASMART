import type { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';

export type Profile = Tables<'profiles'>;
export type Subscription = Tables<'subscriptions'>;
export type SubscriptionInsert = TablesInsert<'subscriptions'>;
export type SubscriptionUpdate = TablesUpdate<'subscriptions'>;
export type Favorite = Tables<'favorites'>;
export type FavoriteInsert = TablesInsert<'favorites'>;
export type WatchHistory = Tables<'watch_history'>;
export type WatchHistoryInsert = TablesInsert<'watch_history'>;
export type AppSettings = Tables<'app_settings'>;
export type AppSettingsUpdate = TablesUpdate<'app_settings'>;
export type PairingSession = Tables<'pairing_sessions'>;

export type SubscriptionType = 'xtream' | 'm3u' | 'm3u8' | 'stalker';
export type SubscriptionStatus = 'active' | 'expired' | 'error';
export type MediaKind = 'film' | 'series' | 'channel';
export type Language = 'ar' | 'fr' | 'en';

export interface Option {
  label: string;
  value: string;
  icon?: React.ComponentType<{ className?: string }>;
  withCount?: boolean;
}
