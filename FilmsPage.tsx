import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, Play, Search, Star } from 'lucide-react';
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
import { films, genreLabels, type Film } from '@/data/catalog';

const GENRES = ['all', 'action', 'drama', 'thriller', 'scifi', 'romance', 'mystery', 'adventure', 'war', 'crime'];

export default function FilmsPage() {
  const { t, lang, history, saveProgress } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('all');
  const [detail, setDetail] = useState<Film | null>(null);
  const [playing, setPlaying] = useState<PlayerTrack | null>(null);

  useEffect(() => {
    const detailId = params.get('detail');
    const playId = params.get('play');
    const target = films.find((f) => f.id === (detailId ?? playId));
    if (!target) return;
    if (playId) {
      openFilm(target);
      setParams({}, { replace: true });
    } else if (detailId) {
      setDetail(target);
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return films.filter((film) => {
      if (genre !== 'all' && !film.genreIds.includes(genre)) return false;
      if (!term) return true;
      return (
        film.title[lang].toLowerCase().includes(term) ||
        film.title.ar.toLowerCase().includes(term) ||
        film.title.en.toLowerCase().includes(term)
      );
    });
  }, [query, genre, lang]);

  const progressFor = (filmId: string) => {
    const entry = history.find((h) => h.kind === 'film' && h.media_id === filmId);
    if (!entry || entry.duration_seconds <= 0) return { percent: 0, position: 0 };
    return {
      percent: Math.round((entry.position_seconds / entry.duration_seconds) * 100),
      position: entry.position_seconds,
    };
  };

  function openFilm(film: Film) {
    const progress = progressFor(film.id);
    setDetail(null);
    setPlaying({
      id: film.id,
      title: film.title[lang],
      subtitle: `${film.year} · ${film.duration} ${t('common.min')}`,
      artwork: film.backdrop,
      hue: film.hue,
      live: false,
      durationSeconds: film.duration * 60,
      startAtSeconds: progress.position,
    });
  }

  return (
    <div className="px-4 py-5 md:px-8">
      <div className="mb-4">
        <h1 className="font-heading text-xl font-extrabold text-foreground md:text-2xl">
          {t('films.title')}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">{t('films.subtitle')}</p>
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
            placeholder={t('films.search')}
            aria-label={t('films.search')}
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
          {t('films.noResults')}
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {filtered.map((film) => {
            const progress = progressFor(film.id);
            return (
              <PosterCard
                key={film.id}
                title={film.title[lang]}
                poster={film.poster}
                meta={`${film.year} · ${film.duration} ${t('common.min')}`}
                rating={film.rating}
                progress={progress.percent}
                hue={film.hue}
                onSelect={() => setDetail(film)}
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
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {detail.duration} {t('common.min')}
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
                <div className="flex flex-wrap gap-1.5">
                  {detail.genreIds.map((id) => (
                    <span
                      key={id}
                      className="rounded-sm border border-border px-2 py-0.5 text-[10px] text-muted-foreground"
                    >
                      {genreLabels[id]?.[lang] ?? id}
                    </span>
                  ))}
                </div>

                <div>
                  <p className="mb-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                    {t('films.synopsis')}
                  </p>
                  <p className="text-pretty text-[13px] leading-relaxed text-foreground/85">
                    {detail.synopsis[lang]}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                      {t('films.director')}
                    </p>
                    <p className="mt-0.5 text-foreground">{detail.director}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                      {t('films.cast')}
                    </p>
                    <p className="mt-0.5 text-foreground">{detail.cast.join(', ')}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button className="flex-1" onClick={() => openFilm(detail)}>
                    <Play className="me-1.5 h-4 w-4" aria-hidden="true" />
                    {progressFor(detail.id).percent > 0
                      ? `${t('films.continueFrom')} ${progressFor(detail.id).percent}%`
                      : t('films.watchNow')}
                  </Button>
                  <Button variant="outline" onClick={() => setDetail(null)}>
                    {t('common.close')}
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {playing ? (
        <PlayerOverlay
          track={playing}
          onClose={() => setPlaying(null)}
          onProgress={(position, duration) => {
            const film = films.find((f) => f.id === playing.id);
            if (!film) return;
            void saveProgress({
              kind: 'film',
              media_id: film.id,
              title: film.title[lang],
              poster: film.poster,
              season: null,
              episode: null,
              position_seconds: Math.round(position),
              duration_seconds: Math.round(duration),
            });
          }}
        />
      ) : null}
    </div>
  );
}
