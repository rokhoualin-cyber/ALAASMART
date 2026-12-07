import { useMemo, useState } from 'react';
import { Lock, Play, ShieldCheck } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { PosterCard } from '@/components/tv/cards';
import { PinDialog } from '@/components/tv/PinDialog';
import { PlayerOverlay, type PlayerTrack } from '@/components/tv/PlayerOverlay';
import { Button } from '@/components/ui/button';
import { channels, kidsFilms, type Film } from '@/data/catalog';

export default function KidsPage() {
  const { t, lang, settings, parentalUnlocked, lockParental } = useApp();
  const [pinOpen, setPinOpen] = useState(false);
  const [playing, setPlaying] = useState<PlayerTrack | null>(null);

  const kidsChannels = useMemo(() => channels.filter((c) => c.bouquetIds.includes('kids')), []);
  const adultChannels = useMemo(() => channels.filter((c) => c.bouquetIds.includes('adult')), []);

  const locked = settings.parental_locked && !parentalUnlocked;

  const openFilm = (film: Film) => {
    setPlaying({
      id: film.id,
      title: film.title[lang],
      subtitle: `${film.duration} ${t('common.min')}`,
      artwork: film.backdrop,
      hue: film.hue,
      live: false,
      durationSeconds: film.duration * 60,
    });
  };

  return (
    <div className="px-4 py-5 md:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-xl font-extrabold text-foreground md:text-2xl">
            {t('kids.title')}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('kids.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-border px-2 py-1 text-[10px] text-muted-foreground">
            <ShieldCheck className="h-3 w-3 text-primary" aria-hidden="true" />
            {t('kids.parental')}
          </span>
          {parentalUnlocked ? (
            <Button variant="outline" size="sm" onClick={lockParental}>
              {t('common.close')}
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setPinOpen(true)}>
              <Lock className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {t('kids.unlock')}
            </Button>
          )}
        </div>
      </div>

      <section className="mb-6">
        <h2 className="mb-2 font-heading text-sm font-bold text-foreground">{t('home.kidsRail')}</h2>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {kidsFilms.map((film) => (
            <PosterCard
              key={film.id}
              title={film.title[lang]}
              poster={film.poster}
              meta={`${film.duration} ${t('common.min')}`}
              hue={film.hue}
              onSelect={() => openFilm(film)}
            />
          ))}
        </div>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 font-heading text-sm font-bold text-foreground">{t('live.channelList')}</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {kidsChannels.map((channel) => (
            <button
              key={channel.id}
              type="button"
              data-focusable="true"
              onClick={() =>
                setPlaying({
                  id: channel.id,
                  title: channel.name,
                  subtitle: `${channel.quality} · #${channel.number}`,
                  artwork: `https://picsum.photos/seed/alaasmart-ch-${channel.id}/1600/900`,
                  hue: channel.hue,
                  live: true,
                })
              }
              className="flex items-center gap-2.5 rounded-md border border-border bg-card px-2.5 py-2 text-start transition-colors focus:border-primary focus:outline-none"
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border font-heading text-[11px] font-bold text-foreground/85"
                style={{
                  background: `linear-gradient(150deg, hsl(${channel.hue} 38% 22%) 0%, hsl(${channel.hue} 26% 10%) 100%)`,
                }}
                aria-hidden="true"
              >
                {channel.name.slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-foreground">
                  {channel.name}
                </span>
                <span className="block text-[10px] text-muted-foreground">{channel.quality}</span>
              </span>
              <Play className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-heading text-sm font-bold text-foreground">{t('kids.adultLocked')}</h2>
        <div className="rounded-md border border-border bg-card p-4">
          {locked ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-pretty text-[12px] text-muted-foreground">{t('kids.adultHint')}</p>
              <Button variant="outline" size="sm" onClick={() => setPinOpen(true)}>
                <Lock className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />
                {t('kids.unlock')}
              </Button>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {adultChannels.map((channel) => (
                <button
                  key={channel.id}
                  type="button"
                  data-focusable="true"
                  onClick={() =>
                    setPlaying({
                      id: channel.id,
                      title: channel.name,
                      subtitle: `${channel.quality} · #${channel.number}`,
                      artwork: `https://picsum.photos/seed/alaasmart-ch-${channel.id}/1600/900`,
                      hue: channel.hue,
                      live: true,
                    })
                  }
                  className="flex items-center gap-2.5 rounded-md border border-border bg-secondary px-2.5 py-2 text-start transition-colors focus:border-primary focus:outline-none"
                >
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">
                    {channel.name}
                  </span>
                  <Play className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <PinDialog
        open={pinOpen}
        onOpenChange={setPinOpen}
        onSuccess={() => setPinOpen(false)}
        title={t('kids.locked')}
        description={t('kids.lockedHint')}
      />

      {playing ? <PlayerOverlay track={playing} onClose={() => setPlaying(null)} /> : null}
    </div>
  );
}
