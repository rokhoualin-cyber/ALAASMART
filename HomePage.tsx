import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Play, Plus } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { Artwork } from '@/components/tv/Artwork';
import { ChannelTile, PlatformChip, PosterCard, Rail, SectionHeader } from '@/components/tv/cards';
import {
  channels,
  films,
  genreLabels,
  homeBackdrops,
  kidsFilms,
  platforms,
  series,
  seriesEpisodeCount,
} from '@/data/catalog';

export default function HomePage() {
  const { t, lang, settings, history, activeSubscription } = useApp();
  const navigate = useNavigate();
  const [backdropIndex, setBackdropIndex] = useState(0);

  useEffect(() => {
    if (!settings.background_rotation) return;
    const id = window.setInterval(() => {
      setBackdropIndex((prev) => (prev + 1) % homeBackdrops.length);
    }, 60000);
    return () => window.clearInterval(id);
  }, [settings.background_rotation]);

  const hero = films[0];
  const liveChannels = useMemo(() => channels.slice(0, 12), []);
  const continueWatching = useMemo(() => history.slice(0, 8), [history]);

  const genreText = (ids: string[]) =>
    ids
      .slice(0, 2)
      .map((id) => genreLabels[id]?.[lang] ?? id)
      .join(' · ');

  return (
    <div className="pb-10">
      <section className="relative">
        <div className="absolute inset-0 overflow-hidden">
          <Artwork
            src={homeBackdrops[backdropIndex]}
            alt={hero.title[lang]}
            label="ROKHOU"
            hue={hero.hue}
            className="h-full w-full"
            imgClassName="opacity-45 transition-opacity duration-1000"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/30" />
          <div className="cine-grain absolute inset-0" />
        </div>

        <div className="relative px-4 pb-8 pt-10 md:px-8 md:pb-12 md:pt-16">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/40 px-2 py-1 text-[10px] uppercase tracking-[0.24em] text-primary">
            {t('home.hero.badge')}
          </span>

          <h1 className="mt-4 max-w-2xl text-balance font-heading text-2xl font-extrabold leading-tight text-foreground md:text-4xl">
            {hero.title[lang]}
          </h1>

          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
            <span>{hero.year}</span>
            <span aria-hidden="true">·</span>
            <span>
              {hero.duration} {t('common.min')}
            </span>
            <span aria-hidden="true">·</span>
            <span>{genreText(hero.genreIds)}</span>
            <span aria-hidden="true">·</span>
            <span className="text-primary">★ {hero.rating.toFixed(1)}</span>
          </p>

          <p className="mt-3 max-w-xl text-pretty text-[13px] leading-relaxed text-foreground/75 md:text-sm">
            {hero.synopsis[lang]}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-focusable="true"
              onClick={() => navigate(`/films?play=${hero.id}`)}
              className="inline-flex items-center gap-2 rounded-sm bg-primary px-4 py-2.5 text-[13px] font-semibold text-primary-foreground transition-opacity focus:outline-none focus:ring-2 focus:ring-primary/60"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {t('home.hero.watch')}
            </button>
            <button
              type="button"
              data-focusable="true"
              onClick={() => navigate(`/films?detail=${hero.id}`)}
              className="inline-flex items-center gap-2 rounded-sm border border-border px-4 py-2.5 text-[13px] font-medium text-foreground transition-colors focus:border-primary focus:text-primary focus:outline-none"
            >
              {t('home.hero.details')}
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-6 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            {activeSubscription
              ? `${activeSubscription.name} · ${activeSubscription.channel_count} ${t('common.channels')}`
              : t('home.noSubscription')}
            {!activeSubscription ? (
              <button
                type="button"
                data-focusable="true"
                onClick={() => navigate('/subscriptions')}
                className="ms-1 inline-flex items-center gap-1 rounded-sm border border-border px-2 py-0.5 text-[10px] text-foreground transition-colors focus:border-primary focus:text-primary focus:outline-none"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                {t('home.addSubscription')}
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <div className="space-y-8 px-4 pt-2 md:px-8">
        {continueWatching.length > 0 ? (
          <section>
            <SectionHeader title={t('common.continueWatching')} />
            <Rail>
              {continueWatching.map((item) => {
                const percent =
                  item.duration_seconds > 0
                    ? Math.round((item.position_seconds / item.duration_seconds) * 100)
                    : 0;
                return (
                  <PosterCard
                    key={item.id}
                    title={item.title}
                    poster={item.poster ?? ''}
                    meta={`${percent}%`}
                    progress={percent}
                    onSelect={() =>
                      navigate(
                        item.kind === 'series'
                          ? `/series?detail=${item.media_id}`
                          : `/films?detail=${item.media_id}`,
                      )
                    }
                  />
                );
              })}
            </Rail>
          </section>
        ) : null}

        <section>
          <SectionHeader
            title={t('home.liveNow')}
            action={
              <button
                type="button"
                data-focusable="true"
                onClick={() => navigate('/live')}
                className="text-[11px] text-muted-foreground transition-colors focus:text-primary focus:outline-none"
              >
                {t('common.seeAll')}
              </button>
            }
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {liveChannels.slice(0, 6).map((channel) => (
              <ChannelTile
                key={channel.id}
                channel={channel}
                onSelect={() => navigate(`/live?channel=${channel.id}`)}
              />
            ))}
          </div>
        </section>

        <section>
          <SectionHeader
            title={t('home.popularFilms')}
            action={
              <button
                type="button"
                data-focusable="true"
                onClick={() => navigate('/films')}
                className="text-[11px] text-muted-foreground transition-colors focus:text-primary focus:outline-none"
              >
                {t('common.seeAll')}
              </button>
            }
          />
          <Rail>
            {films.map((film) => (
              <PosterCard
                key={film.id}
                title={film.title[lang]}
                poster={film.poster}
                meta={`${film.year} · ${film.duration} ${t('common.min')}`}
                rating={film.rating}
                hue={film.hue}
                onSelect={() => navigate(`/films?detail=${film.id}`)}
              />
            ))}
          </Rail>
        </section>

        <section>
          <SectionHeader
            title={t('home.popularSeries')}
            action={
              <button
                type="button"
                data-focusable="true"
                onClick={() => navigate('/series')}
                className="text-[11px] text-muted-foreground transition-colors focus:text-primary focus:outline-none"
              >
                {t('common.seeAll')}
              </button>
            }
          />
          <Rail>
            {series.map((item) => (
              <PosterCard
                key={item.id}
                title={item.title[lang]}
                poster={item.poster}
                meta={`${item.seasons.length} ${t('series.seasons')} · ${seriesEpisodeCount(item)} ${t('series.episodeCount')}`}
                rating={item.rating}
                hue={item.hue}
                onSelect={() => navigate(`/series?detail=${item.id}`)}
              />
            ))}
          </Rail>
        </section>

        <section>
          <SectionHeader title={t('home.kidsRail')} />
          <Rail>
            {kidsFilms.map((film) => (
              <PosterCard
                key={film.id}
                title={film.title[lang]}
                poster={film.poster}
                meta={`${film.duration} ${t('common.min')}`}
                hue={film.hue}
                onSelect={() => navigate(`/kids?detail=${film.id}`)}
              />
            ))}
          </Rail>
        </section>

        <section>
          <SectionHeader title={t('home.platforms')} subtitle={t('home.platformsHint')} />
          <Rail>
            {platforms.map((platform) => (
              <PlatformChip
                key={platform.id}
                name={platform.name}
                initials={platform.initials}
                hue={platform.hue}
                onSelect={() => navigate('/live')}
              />
            ))}
          </Rail>
        </section>
      </div>
    </div>
  );
}
