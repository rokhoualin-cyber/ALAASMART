import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { translate, languageDirections } from '@/lib/i18n';
import {
  activateSubscription as activateSubscriptionApi,
  addFavorite as addFavoriteApi,
  createSubscription as createSubscriptionApi,
  deleteSubscription as deleteSubscriptionApi,
  fetchFavorites,
  fetchSettings,
  fetchSubscriptions,
  fetchWatchHistory,
  removeFavorite as removeFavoriteApi,
  saveWatchProgress,
  updateSubscription as updateSubscriptionApi,
  upsertSettings,
} from '@/services/api';
import type {
  AppSettings,
  AppSettingsUpdate,
  Favorite,
  Language,
  Subscription,
  SubscriptionInsert,
  SubscriptionUpdate,
  WatchHistory,
  WatchHistoryInsert,
} from '@/types/types';
import type { Channel } from '@/data/catalog';
import { toast } from 'sonner';

const DEFAULT_SETTINGS: AppSettings = {
  owner_id: '',
  language: 'ar',
  player: 'native',
  quality: 'auto',
  audio_language: 'ar',
  subtitle_language: 'off',
  background_rotation: true,
  remote_sensitivity: 'normal',
  parental_pin: '1234',
  parental_locked: true,
  updated_at: new Date().toISOString(),
};

interface AppContextValue {
  lang: Language;
  dir: 'rtl' | 'ltr';
  t: (key: string) => string;
  setLang: (lang: Language) => void;
  settings: AppSettings;
  updateSettings: (patch: AppSettingsUpdate) => Promise<void>;
  subscriptions: Subscription[];
  activeSubscription: Subscription | null;
  refreshSubscriptions: () => Promise<void>;
  addSubscription: (payload: SubscriptionInsert) => Promise<void>;
  editSubscription: (id: string, payload: SubscriptionUpdate) => Promise<void>;
  removeSubscription: (id: string) => Promise<void>;
  activate: (id: string) => Promise<void>;
  favorites: Favorite[];
  isFavorite: (channelId: string) => boolean;
  toggleFavorite: (channel: Channel) => Promise<void>;
  history: WatchHistory[];
  saveProgress: (payload: WatchHistoryInsert) => Promise<void>;
  parentalUnlocked: boolean;
  unlockParental: (pin: string) => boolean;
  lockParental: () => void;
  ready: boolean;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [history, setHistory] = useState<WatchHistory[]>([]);
  const [parentalUnlocked, setParentalUnlocked] = useState(false);
  const [ready, setReady] = useState(false);

  const lang = (settings.language as Language) ?? 'ar';
  const dir = languageDirections[lang] ?? 'rtl';

  const t = useCallback((key: string) => translate(lang, key), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const refreshSubscriptions = useCallback(async () => {
    try {
      setSubscriptions(await fetchSubscriptions());
    } catch (error) {
      console.error('Abonnements indisponibles :', error);
      toast.error(translate(lang, 'common.error'));
    }
  }, [lang]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setReady(true);
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        const [settingsResult, subscriptionsResult, favoritesResult, historyResult] =
          await Promise.allSettled([
            fetchSettings(),
            fetchSubscriptions(),
            fetchFavorites(),
            fetchWatchHistory(),
          ]);
        if (cancelled) return;
        if (settingsResult.status === 'fulfilled' && settingsResult.value) {
          setSettings(settingsResult.value);
        } else if (settingsResult.status === 'rejected') {
          console.error('Réglages indisponibles :', settingsResult.reason);
        }
        if (subscriptionsResult.status === 'fulfilled') {
          setSubscriptions(subscriptionsResult.value);
        } else {
          console.error('Abonnements indisponibles :', subscriptionsResult.reason);
        }
        if (favoritesResult.status === 'fulfilled') {
          setFavorites(favoritesResult.value);
        } else {
          console.error('Favoris indisponibles :', favoritesResult.reason);
        }
        if (historyResult.status === 'fulfilled') {
          setHistory(historyResult.value);
        } else {
          console.error('Historique indisponible :', historyResult.reason);
        }
      } catch (error) {
        console.error('Chargement des données impossible :', error);
      } finally {
        if (!cancelled) setReady(true);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  const updateSettings = useCallback(
    async (patch: AppSettingsUpdate) => {
      const previous = settings;
      setSettings((prev) => ({ ...prev, ...patch }) as AppSettings);
      try {
        await upsertSettings(patch);
      } catch (error) {
        setSettings(previous);
        console.error('Enregistrement des réglages impossible :', error);
        toast.error(translate(lang, 'common.error'));
      }
    },
    [lang, settings],
  );

  const setLang = useCallback(
    (next: Language) => {
      void updateSettings({ language: next });
    },
    [updateSettings],
  );

  const addSubscription = useCallback(
    async (payload: SubscriptionInsert) => {
      await createSubscriptionApi(payload);
      await refreshSubscriptions();
    },
    [refreshSubscriptions],
  );

  const editSubscription = useCallback(
    async (id: string, payload: SubscriptionUpdate) => {
      await updateSubscriptionApi(id, payload);
      await refreshSubscriptions();
    },
    [refreshSubscriptions],
  );

  const removeSubscription = useCallback(
    async (id: string) => {
      await deleteSubscriptionApi(id);
      await refreshSubscriptions();
    },
    [refreshSubscriptions],
  );

  const activate = useCallback(
    async (id: string) => {
      await activateSubscriptionApi(id);
      await refreshSubscriptions();
    },
    [refreshSubscriptions],
  );

  const isFavorite = useCallback(
    (channelId: string) => favorites.some((f) => f.channel_id === channelId),
    [favorites],
  );

  const toggleFavorite = useCallback(
    async (channel: Channel) => {
      const existing = favorites.find((f) => f.channel_id === channel.id);
      if (existing) {
        setFavorites((prev) => prev.filter((f) => f.channel_id !== channel.id));
        try {
          await removeFavoriteApi(channel.id);
        } catch (error) {
          console.error(error);
          setFavorites((prev) => [...prev, existing]);
        }
        return;
      }

      const optimistic: Favorite = {
        id: `local-${channel.id}`,
        owner_id: user?.id ?? '',
        channel_id: channel.id,
        channel_name: channel.name,
        channel_logo: null,
        channel_url: null,
        category: channel.bouquetIds[0] ?? null,
        created_at: new Date().toISOString(),
      };
      setFavorites((prev) => [optimistic, ...prev]);

      try {
        await addFavoriteApi({
          channel_id: channel.id,
          channel_name: channel.name,
          channel_logo: null,
          channel_url: null,
          category: channel.bouquetIds[0] ?? null,
        });
      } catch (error) {
        console.error(error);
        setFavorites((prev) => prev.filter((f) => f.channel_id !== channel.id));
      }
    },
    [favorites, user],
  );

  const saveProgress = useCallback(async (payload: WatchHistoryInsert) => {
    if (!user) return;
    try {
      await saveWatchProgress(payload);
      const now = new Date().toISOString();
      setHistory((previous) => {
        const matches = (item: WatchHistory) =>
          item.kind === payload.kind &&
          item.media_id === payload.media_id &&
          item.season === (payload.season ?? null) &&
          item.episode === (payload.episode ?? null);
        const existing = previous.find(matches);
        const next: WatchHistory = {
          id: existing?.id ?? crypto.randomUUID(),
          owner_id: user.id,
          kind: payload.kind,
          media_id: payload.media_id,
          title: payload.title,
          poster: payload.poster ?? null,
          season: payload.season ?? null,
          episode: payload.episode ?? null,
          position_seconds: payload.position_seconds,
          duration_seconds: payload.duration_seconds,
          created_at: existing?.created_at ?? now,
          updated_at: now,
        };
        return [next, ...previous.filter((item) => !matches(item))].slice(0, 50);
      });
    } catch (error) {
      console.error('Progression non enregistrée :', error);
    }
  }, [user]);

  const unlockParental = useCallback(
    (pin: string) => {
      if (pin === settings.parental_pin) {
        setParentalUnlocked(true);
        return true;
      }
      return false;
    },
    [settings.parental_pin],
  );

  const lockParental = useCallback(() => setParentalUnlocked(false), []);

  const activeSubscription = useMemo(
    () => subscriptions.find((s) => s.is_active) ?? null,
    [subscriptions],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      lang,
      dir,
      t,
      setLang,
      settings,
      updateSettings,
      subscriptions,
      activeSubscription,
      refreshSubscriptions,
      addSubscription,
      editSubscription,
      removeSubscription,
      activate,
      favorites,
      isFavorite,
      toggleFavorite,
      history,
      saveProgress,
      parentalUnlocked,
      unlockParental,
      lockParental,
      ready,
    }),
    [
      lang,
      dir,
      t,
      setLang,
      settings,
      updateSettings,
      subscriptions,
      activeSubscription,
      refreshSubscriptions,
      addSubscription,
      editSubscription,
      removeSubscription,
      activate,
      favorites,
      isFavorite,
      toggleFavorite,
      history,
      saveProgress,
      parentalUnlocked,
      unlockParental,
      lockParental,
      ready,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp doit être utilisé dans un AppProvider');
  return context;
}
