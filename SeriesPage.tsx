import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Play, Search, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/contexts/AppContext';
import { Artwork } from '@/components/tv/Artwork';
import { PosterCard } from '@/components/tv/cards';
import { PlayerOverlay, type PlayerTrack } from '@/components/tv/PlayerOverlay';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { genreLabels, series, seriesEpisodeCount, type Episode, type Series } from '@/data/catalog';

const GENRES = ['all', 'drama', 'crime', 'thriller', 'romance', 'mystery', 'war', 'family', 'scifi'];

export default function SeriesPage() {
  const { t, lang, history, saveProgress } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('all');
  const [detail, setDetail] = useState<Series | null>(null);
  const [seasonNumber, setSeasonNumber] = useState(1);
  const [playing, setPlaying] = useState<PlayerTrack | null>(null);
  const [playingEpisode, setPlayingEpisode] = useState<{ seriesId: string; season: number; episode: number } | null>(
    null,
  );

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return series.filter((item) => {
      if (genre !== 'all' && !item.genreIds.includes(genre)) return false;
      if (!term) return true;
      return (
        item.title[lang].toLowerCase().includes(term) ||
        item.title.ar.toLowerCase().includes(term) ||
        item.title.en.toLowerCase().includes(term)
      );
    });
  }, [query, genre, lang]);

  const watchedKey = (seriesId: string, season: number, episode: number) =>
    `${seriesId}-${season}-${episode}`;

  const watchedSet = useMemo(() => {
    const set = new Set<string>();
    history
      .filter((h) => h.kind === 'series' && h.season && h.episode)
      .forEach((h) => {
        if (h.duration_seconds > 0 && h.position_seconds / h.duration_seconds > 0.9) {
          set.add(watchedKey(h.media_id, h.season as number, h.episode as number));
        }
      });
    return set;
  }, [history]);

  const lastWatched = (seriesId: string) =>
    history.find((h) => h.kind === 'series' && h.media_id === seriesId);

  function playEpisode(item: Series, season: number, episode: Episode) {
    const entry = history.find(
      (h) =>
        h.kind === 'series' &&
        h.media_id === item.id &&
        h.season === season &&
        h.episode === episode.number,
    );
    setDetail(null);
    setPlayingEpisode({ seriesId: item.id, season, episode: episode.number });
    setPlaying({
      id: `${item.id}-${season}-${episode.number}`,
      title: `${item.title[lang]} — ${t('series.episode')} ${episode.number}`,
      subtitle: episode.title[lang],
      artwork: item.backdrop,
      hue: item.hue,
      live: false,
      durationSeconds: episode.duration * 60,
      startAtSeconds: entry?.position_seconds ?? 0,
    });
  }

  function nextEpisode() {
    if (!playingEpisode) return;
    const item = series.find((s) => s.id === playingEpisode.seriesId);
    if (!item) return;
    const season = item.seasons.find((s) => s.number === playingEpisode.season);
    if (!season) return;
    const index = season.episodes.findIndex((e) => e.number === playingEpisode.episode);
    if (index >= 0 && index < season.episodes.length - 1) {
      playEpisode(item, season.number, season.episodes[index + 1]);
      return;
    }
    const nextSeason = item.seasons.find((s) => s.number === season.number + 1);
    if (nextSeason && nextSeason.episodes.length > 0) {
      playEpisode(item, nextSeason.number, nextSeason.episodes[0]);
    }
  }

  useEffect(() => {
    const detailId = params.get('detail');
    if (!detailId) return;
    const target = series.find((s) => s.id === detailId);
    if (target) {
      setDetail(target);
      setSeasonNumber(target.seasons[0]?.number ?? 1);
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const activeSeason = detail?.seasons.find((s) => s.number === seasonNumber) ?? detail?.seasons[0];

  return (
    <div className="px-4 py-5 md:px-8">
      <div className="mb-4">
        <h1 className="font-heading text-xl font-extrabold text-foreground md:text-2xl">
          {t('series.title')}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">{t('series.subtitle')}</p>
      </div>

      <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-center">
        <div className="relative w-full md:max-w-xs">
          <Search
            className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('series.search')}
            aria-label={t('series.search')}
            className="h-9 ps-8 text-[12px]"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {GENRES.map((id) => (
            <button
              key={id}
              type="button"
              data-focusable="true"
              onClick={() => setGenre(id)}
              className={cn(
                'shrink-0 rounded-sm border px-2.5 py-1 text-[11px] transition-colors focus:outline-none',
                genre === id
                  ? 'border-primary text-primary'
                  : 'border-border text-muted-foreground focus:border-primary focus:text-primary',
              )}
            >
              {id === 'all' ? t('common.all') : genreLabels[id]?.[lang] ?? id}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-md border border-border bg-card px-3 py-10 text-center text-xs text-muted-foreground">
          {t('series.noResults')}
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {filtered.map((item) => {
            const last = lastWatched(item.id);
            const percent =
              last && last.duration_seconds > 0
                ? Math.round((last.position_seconds / last.duration_seconds) * 100)
                : 0;
            return (
              <PosterCard
                key={item.id}
                title={item.title[lang]}
                poster={item.poster}
                meta={`${item.seasons.length} ${t('series.seasons')} · ${seriesEpisodeCount(item)} ${t('series.episodeCount')}`}
                rating={item.rating}
                progress={percent}
                hue={item.hue}
                onSelect={() => {
                  setDetail(item);
                  setSeasonNumber(item.seasons[0]?.number ?? 1);
                }}
              />
            );
          })}
        </div>
      )}

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto p-0 md:max-w-2xl">
          {detail ? (
            <>
              <div className="relative aspect-video w-full overflow-hidden">
                <Artwork
                  src={detail.backdrop}
                  alt={detail.title[lang]}
                  label={detail.title[lang]}
                  hue={detail.hue}
                  className="h-full w-full"
                  imgClassName="opacity-70"
                />
                <div className="cine-scrim absolute inset-0" />
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <DialogHeader className="space-y-1 text-start">
                    <DialogTitle className="text-balance font-heading text-lg font-extrabold text-foreground md:text-xl">
                      {detail.title[lang]}
                    </DialogTitle>
                    <DialogDescription className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                      <span>{detail.year}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {detail.seasons.length} {t('series.seasons')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-primary">
                        <Star className="h-3 w-3" aria-hidden="true" />
                        {detail.rating.toFixed(1)}
                      </span>
                    </DialogDescription>
                  </DialogHeader>
                </div>
              </div>

              <div className="space-y-4 p-4">
                <p className="text-pretty text-[13px] leading-relaxed text-foreground/85">
                  {detail.synopsis[lang]}
                </p>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {detail.seasons.map((season) => (
                    <button
                      key={season.number}
                      type="button"
                      data-focusable="true"
                      onClick={() => setSeasonNumber(season.number)}
                      className={cn(
                        'shrink-0 rounded-sm border px-2.5 py-1 text-[11px] transition-colors focus:outline-none',
                        seasonNumber === season.number
                          ? 'border-primary text-primary'
                          : 'border-border text-muted-foreground focus:border-primary focus:text-primary',
                      )}
                    >
                      {t('series.season')} {season.number}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  {activeSeason?.episodes.map((episode) => {
                    const watched = watchedSet.has(watchedKey(detail.id, activeSeason.number, episode.number));
                    return (
                      <button
                        key={episode.id}
                        type="button"
                        data-focusable="true"
                        onClick={() => playEpisode(detail, activeSeason.number, episode)}
                        className="flex w-full items-center gap-2.5 rounded-sm border border-border bg-card px-2.5 py-2 text-start transition-colors focus:border-primary focus:outline-none"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border font-heading text-[11px] text-muted-foreground">
                          {episode.number}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12px] font-medium text-foreground">
                            {episode.title[lang]}
                          </span>
                          <span className="block text-[10px] text-muted-foreground">
                            {episode.duration} {t('common.min')}
                          </span>
                        </span>
                        {watched ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-label={t('series.watched')} />
                        ) : (
                          <Play className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <Button variant="outline" className="w-full" onClick={() => setDetail(null)}>
                  {t('common.close')}
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {playing ? (
        <PlayerOverlay
          track={playing}
          onClose={() => {
            setPlaying(null);
            setPlayingEpisode(null);
          }}
          onNext={playingEpisode ? nextEpisode : undefined}
          onProgress={(position, duration) => {
            if (!playingEpisode) return;
            const item = series.find((s) => s.id === playingEpisode.seriesId);
            if (!item) return;
            const season = item.seasons.find((s) => s.number === playingEpisode.season);
            const episode = season?.episodes.find((e) => e.number === playingEpisode.episode);
            if (!episode) return;
            void saveProgress({
              kind: 'series',
              media_id: item.id,
              title: `${item.title[lang]} — ${t('series.episode')} ${episode.number}`,
              poster: item.poster,
              season: playingEpisode.season,
              episode: playingEpisode.episode,
              position_seconds: Math.round(position),
              duration_seconds: Math.round(duration),
            });
          }}
        />
      ) : null}
    </div>
  );
}
