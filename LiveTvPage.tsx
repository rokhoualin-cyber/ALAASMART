import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Grid2x2,
  Heart,
  Lock,
  Play,
  Search,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/contexts/AppContext';
import { Artwork, Monogram } from '@/components/tv/Artwork';
import { ChannelTile } from '@/components/tv/cards';
import { PlayerOverlay, type PlayerTrack } from '@/components/tv/PlayerOverlay';
import { PinDialog } from '@/components/tv/PinDialog';
import { Input } from '@/components/ui/input';
import { bouquets, channels, countries, type Channel } from '@/data/catalog';

export default function LiveTvPage() {
  const { t, lang, isFavorite, toggleFavorite, settings, parentalUnlocked, lockParental } = useApp();
  const [params, setParams] = useSearchParams();
  const [pinOpen, setPinOpen] = useState(false);

  const [country, setCountry] = useState<string>('all');
  const [bouquet, setBouquet] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(params.get('channel') ?? channels[0].id);
  const [playing, setPlaying] = useState<PlayerTrack | null>(null);
  const [multiView, setMultiView] = useState(false);
  const [audioChannelId, setAudioChannelId] = useState<string>(channels[0].id);

  useEffect(() => {
    const fromUrl = params.get('channel');
    if (fromUrl) setSelectedId(fromUrl);
  }, [params]);

  const adultBouquetIds = useMemo(
    () => new Set(bouquets.filter((item) => item.adult).map((item) => item.id)),
    [],
  );
  const visibleChannels = useMemo(() => {
    if (!settings.parental_locked || parentalUnlocked) return channels;
    return channels.filter((channel) => !channel.bouquetIds.some((id) => adultBouquetIds.has(id)));
  }, [adultBouquetIds, parentalUnlocked, settings.parental_locked]);

  useEffect(() => {
    if (!settings.parental_locked || parentalUnlocked) return;
    if (adultBouquetIds.has(bouquet)) setBouquet('all');
    if (playing) {
      const activeChannel = channels.find((channel) => channel.id === playing.id);
      if (activeChannel?.bouquetIds.some((id) => adultBouquetIds.has(id))) setPlaying(null);
    }
  }, [adultBouquetIds, bouquet, parentalUnlocked, playing, settings.parental_locked]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return visibleChannels.filter((channel) => {
      if (country !== 'all' && channel.countryCode !== country) return false;
      if (bouquet !== 'all' && !channel.bouquetIds.includes(bouquet)) return false;
      if (favoritesOnly && !isFavorite(channel.id)) return false;
      if (term && !channel.name.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [country, bouquet, query, favoritesOnly, isFavorite, visibleChannels]);

  const selected = useMemo(
    () => visibleChannels.find((c) => c.id === selectedId) ?? filtered[0] ?? visibleChannels[0] ?? channels[0],
    [selectedId, filtered, visibleChannels],
  );

  const selectedIndex = filtered.findIndex((c) => c.id === selected.id);

  const selectChannel = (channel: Channel) => {
    setSelectedId(channel.id);
    setParams({ channel: channel.id }, { replace: true });
  };

  const step = (delta: number) => {
    if (filtered.length === 0) return;
    const base = selectedIndex >= 0 ? selectedIndex : 0;
    const next = (base + delta + filtered.length) % filtered.length;
    selectChannel(filtered[next]);
  };

  const openPlayer = (channel: Channel) => {
    setPlaying({
      id: channel.id,
      title: channel.name,
      subtitle: `${channel.quality} · #${channel.number}`,
      artwork: `https://picsum.photos/seed/alaasmart-ch-${channel.id}/1600/900`,
      hue: channel.hue,
      live: true,
      favorite: isFavorite(channel.id),
    });
  };

  const multiChannels = useMemo(() => {
    const pool = filtered.length >= 4 ? filtered : visibleChannels;
    if (pool.length === 0) return [];
    const start = Math.max(0, pool.findIndex((c) => c.id === selected.id));
    return Array.from({ length: Math.min(4, pool.length) }, (_, i) => pool[(start + i) % pool.length]);
  }, [filtered, selected, visibleChannels]);

  const countryName = (code: string) => {
    const found = countries.find((c) => c.code === code);
    return found ? found.name[lang] : code;
  };

  return (
    <div className="px-4 py-5 md:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-xl font-extrabold text-foreground md:text-2xl">
            {t('live.title')}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('live.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {settings.parental_locked ? (
          <button
            type="button"
            data-focusable="true"
            onClick={() => (parentalUnlocked ? lockParental() : setPinOpen(true))}
            className="inline-flex items-center gap-2 rounded-sm border border-border px-3 py-2 text-[12px] text-foreground transition-colors focus:border-primary focus:text-primary focus:outline-none"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            {parentalUnlocked ? t('common.close') : t('kids.unlock')}
          </button>
        ) : null}
        <button
          type="button"
          data-focusable="true"
          onClick={() => setMultiView((v) => !v)}
          className={cn(
            'inline-flex items-center gap-2 rounded-sm border px-3 py-2 text-[12px] transition-colors focus:outline-none',
            multiView
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-border text-foreground focus:border-primary focus:text-primary',
          )}
        >
          <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
          {multiView ? t('live.exitMultiview') : t('live.multiview')}
        </button>
        </div>
      </div>

      <div className="mb-4 space-y-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <span className="shrink-0 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {t('live.countries')}
          </span>
          <button
            type="button"
            data-focusable="true"
            onClick={() => setCountry('all')}
            className={cn(
              'shrink-0 rounded-sm border px-2.5 py-1 text-[11px] transition-colors focus:outline-none',
              country === 'all'
                ? 'border-primary text-primary'
                : 'border-border text-muted-foreground focus:border-primary focus:text-primary',
            )}
          >
            {t('live.allCountries')}
          </button>
          {countries.map((item) => (
            <button
              key={item.code}
              type="button"
              data-focusable="true"
              onClick={() => setCountry(item.code)}
              className={cn(
                'shrink-0 rounded-sm border px-2.5 py-1 text-[11px] transition-colors focus:outline-none',
                country === item.code
                  ? 'border-primary text-primary'
                  : 'border-border text-muted-foreground focus:border-primary focus:text-primary',
              )}
            >
              <span className="me-1" aria-hidden="true">
                {item.flag}
              </span>
              {item.name[lang]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <span className="shrink-0 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {t('live.bouquets')}
          </span>
          <button
            type="button"
            data-focusable="true"
            onClick={() => setBouquet('all')}
            className={cn(
              'shrink-0 rounded-sm border px-2.5 py-1 text-[11px] transition-colors focus:outline-none',
              bouquet === 'all'
                ? 'border-primary text-primary'
                : 'border-border text-muted-foreground focus:border-primary focus:text-primary',
            )}
          >
            {t('live.allBouquets')}
          </button>
          {bouquets.filter((item) => !settings.parental_locked || parentalUnlocked || !item.adult).map((item) => (
            <button
              key={item.id}
              type="button"
              data-focusable="true"
              onClick={() => setBouquet(item.id)}
              className={cn(
                'shrink-0 rounded-sm border px-2.5 py-1 text-[11px] transition-colors focus:outline-none',
                bouquet === item.id
                  ? 'border-primary text-primary'
                  : 'border-border text-muted-foreground focus:border-primary focus:text-primary',
              )}
            >
              {item.name[lang]}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mb-4 h-24 overflow-hidden rounded-md border border-border md:h-28">
        <Artwork
          src={`https://picsum.photos/seed/rokhou-country-${country}/1600/400`}
          alt={country === 'all' ? t('live.allCountries') : countryName(country)}
          label={country === 'all' ? t('live.allCountries') : countryName(country)}
          hue={country === 'all' ? 40 : 210}
          className="h-full w-full"
          imgClassName="opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/60 to-transparent" />
        <div className="cine-grain absolute inset-0" />
        <div className="absolute inset-0 flex flex-col justify-center px-4">
          <p className="text-[9px] uppercase tracking-[0.28em] text-primary">
            {t('live.countries')}
          </p>
          <p className="mt-1 truncate font-heading text-lg font-extrabold text-foreground md:text-xl">
            {country === 'all' ? t('live.allCountries') : countryName(country)}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {filtered.length} {t('common.channels')}
            {bouquet !== 'all'
              ? ` · ${bouquets.find((b) => b.id === bouquet)?.name[lang] ?? ''}`
              : ''}
          </p>
        </div>
      </div>

      {multiView ? (
        <div className="mb-4">
          <p className="mb-2 text-[11px] text-muted-foreground">{t('live.multiviewHint')}</p>          <div className="grid grid-cols-2 gap-2">
            {multiChannels.map((channel) => (
              <button
                key={channel.id}
                type="button"
                data-focusable="true"
                onClick={() => setAudioChannelId(channel.id)}
                className={cn(
                  'relative aspect-video overflow-hidden rounded-md border text-start transition-colors focus:outline-none',
                  audioChannelId === channel.id
                    ? 'border-primary'
                    : 'border-border focus:border-primary/60',
                )}
              >
                <Artwork
                  src={`https://picsum.photos/seed/rokhou-ch-${channel.id}/900/600`}
                  alt={channel.name}
                  label={channel.name}
                  hue={channel.hue}
                  className="h-full w-full"
                  imgClassName="opacity-55"
                />
                <div className="absolute inset-0 bg-background/35" />
                <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-background to-transparent p-2">
                  <Monogram name={channel.name} hue={channel.hue} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-medium text-foreground">
                      {channel.name}
                    </span>
                    <span className="block text-[9px] text-muted-foreground">
                      {countryName(channel.countryCode)}
                    </span>
                  </span>
                  {audioChannelId === channel.id ? (
                    <Volume2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  ) : null}
                </div>
                <span className="absolute end-2 top-2 rounded-sm bg-accent px-1.5 py-0.5 text-[9px] font-bold uppercase text-accent-foreground">
                  {t('common.live')}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-muted-foreground">{t('live.audioOn')}</p>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <section className="min-w-0">
          <div className="mb-2 flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('live.searchChannel')}
                aria-label={t('live.searchChannel')}
                className="h-9 ps-8 text-[12px]"
              />
            </div>
            <button
              type="button"
              data-focusable="true"
              onClick={() => setFavoritesOnly((v) => !v)}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-sm border px-2.5 text-[11px] transition-colors focus:outline-none',
                favoritesOnly
                  ? 'border-primary text-primary'
                  : 'border-border text-muted-foreground focus:border-primary focus:text-primary',
              )}
            >
              <Heart className={cn('h-3.5 w-3.5', favoritesOnly && 'fill-current')} aria-hidden="true" />
              {t('common.favorites')}
            </button>
          </div>

          <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <span>{t('live.channelList')}</span>
            <span>
              {filtered.length} {t('common.channels')}
            </span>
          </div>

          <div className="max-h-[52vh] space-y-1.5 overflow-y-auto pe-1">
            {filtered.length === 0 ? (
              <p className="rounded-md border border-border bg-card px-3 py-6 text-center text-xs text-muted-foreground">
                {t('live.noChannels')}
              </p>
            ) : (
              filtered.map((channel) => (
                <ChannelTile
                  key={channel.id}
                  channel={channel}
                  active={channel.id === selected.id}
                  favorite={isFavorite(channel.id)}
                  onSelect={() => selectChannel(channel)}
                />
              ))
            )}
          </div>
        </section>

        <section className="min-w-0">
          <div className="overflow-hidden rounded-md border border-border bg-card">
            <div className="relative aspect-video w-full">
              <Artwork
                src={`https://picsum.photos/seed/rokhou-ch-${selected.id}/1600/900`}
                alt={selected.name}
                label={selected.name}
                hue={selected.hue}
                className="h-full w-full"
                imgClassName="opacity-60"
              />
              <div className="absolute inset-0 bg-background/40" />
              <div className="cine-grain absolute inset-0" />

              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                <Monogram name={selected.name} hue={selected.hue} size="lg" />
                <p className="font-heading text-sm font-bold text-foreground">{selected.name}</p>
                <p className="text-[10px] text-muted-foreground">
                  {countryName(selected.countryCode)} · {selected.quality}
                </p>
              </div>

              <span className="absolute start-2 top-2 inline-flex items-center gap-1 rounded-sm bg-accent px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-accent-foreground">
                <span className="h-1 w-1 rounded-full bg-accent-foreground" />
                {t('common.live')}
              </span>

              <button
                type="button"
                data-focusable="true"
                onClick={() => openPlayer(selected)}
                className="absolute inset-0 flex items-center justify-center focus:outline-none"
                aria-label={t('live.watchFull')}
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-primary/60 bg-background/60 text-primary transition-transform focus:scale-110">
                  <Play className="h-5 w-5" aria-hidden="true" />
                </span>
              </button>
            </div>

            <div className="space-y-3 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-heading text-sm font-bold text-foreground">
                    {selected.name}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {t('live.nowPlaying')} · #{selected.number}
                  </p>
                </div>
                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => void toggleFavorite(selected)}
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border transition-colors focus:outline-none',
                    isFavorite(selected.id)
                      ? 'border-primary text-primary'
                      : 'border-border text-muted-foreground focus:border-primary focus:text-primary',
                  )}
                  aria-label={
                    isFavorite(selected.id) ? t('live.removeFavorite') : t('live.addFavorite')
                  }
                >
                  <Heart
                    className={cn('h-4 w-4', isFavorite(selected.id) && 'fill-current')}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => step(-1)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm border border-border py-2 text-[11px] text-foreground transition-colors focus:border-primary focus:text-primary focus:outline-none"
                >
                  <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('live.prev')}
                </button>
                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => openPlayer(selected)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm bg-primary py-2 text-[11px] font-semibold text-primary-foreground focus:outline-none focus:ring-2 focus:ring-primary/60"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('live.watchFull')}
                </button>
                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => step(1)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm border border-border py-2 text-[11px] text-foreground transition-colors focus:border-primary focus:text-primary focus:outline-none"
                >
                  {t('live.next')}
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <p className="text-[10px] leading-relaxed text-muted-foreground">{t('live.streamDemo')}</p>
            </div>
          </div>
        </section>
      </div>

      {playing ? (
        <PlayerOverlay
          track={{ ...playing, favorite: isFavorite(playing.id) }}
          onClose={() => setPlaying(null)}
          onPrev={() => {
            step(-1);
            setPlaying(null);
          }}
          onNext={() => {
            step(1);
            setPlaying(null);
          }}
          onToggleFavorite={() => {
            const channel = channels.find((c) => c.id === playing.id);
            if (channel) void toggleFavorite(channel);
          }}
        />
      ) : null}

      <PinDialog
        open={pinOpen}
        onOpenChange={setPinOpen}
        onSuccess={() => setPinOpen(false)}
        title={t('kids.locked')}
        description={t('kids.lockedHint')}
      />

      {multiView ? (
        <button
          type="button"
          data-focusable="true"
          onClick={() => setMultiView(false)}
          className="fixed bottom-4 end-4 z-40 inline-flex items-center gap-1.5 rounded-sm border border-border bg-card px-3 py-2 text-[11px] text-foreground focus:border-primary focus:text-primary focus:outline-none"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          {t('live.exitMultiview')}
        </button>
      ) : null}
    </div>
  );
}
