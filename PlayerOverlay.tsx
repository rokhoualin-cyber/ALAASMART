import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/contexts/AppContext';
import { Artwork } from '@/components/tv/Artwork';

export interface PlayerTrack {
  id: string;
  title: string;
  subtitle?: string;
  artwork: string;
  hue?: number;
  live?: boolean;
  durationSeconds?: number;
  startAtSeconds?: number;
  favorite?: boolean;
}

interface PlayerOverlayProps {
  track: PlayerTrack;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onToggleFavorite?: () => void;
  onProgress?: (positionSeconds: number, durationSeconds: number) => void;
}

function formatTime(total: number) {
  const safe = Math.max(0, Math.floor(total));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function PlayerOverlay({
  track,
  onClose,
  onPrev,
  onNext,
  onToggleFavorite,
  onProgress,
}: PlayerOverlayProps) {
  const { t, settings } = useApp();
  const duration = track.durationSeconds ?? 0;
  const [position, setPosition] = useState(track.startAtSeconds ?? 0);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimer = useRef<number | null>(null);
  const progressRef = useRef(onProgress);
  const positionRef = useRef(position);
  progressRef.current = onProgress;
  positionRef.current = position;

  useEffect(() => {
    setPosition(track.startAtSeconds ?? 0);
    setPlaying(true);
  }, [track.id, track.startAtSeconds]);

  useEffect(() => {
    if (!playing) return;
    const interval = window.setInterval(() => {
      setPosition((prev) => {
        if (track.live) return prev + 1;
        const next = prev + 1;
        if (duration > 0 && next >= duration) {
          setPlaying(false);
          return duration;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [playing, track.live, duration]);

  useEffect(() => {
    if (!progressRef.current || track.live || duration <= 0) return;
    const interval = window.setInterval(() => {
      progressRef.current?.(positionRef.current, duration);
    }, 15000);
    return () => window.clearInterval(interval);
  }, [duration, track.live]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
      if (event.key === ' ') {
        event.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const revealControls = () => {
    setControlsVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), 4000);
  };

  useEffect(() => {
    revealControls();
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, []);

  const percent = useMemo(() => {
    if (track.live || duration <= 0) return 100;
    return Math.min(100, (position / duration) * 100);
  }, [position, duration, track.live]);

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex flex-col bg-background',
        immersive ? '' : 'p-0',
      )}
      onMouseMove={revealControls}
      role="dialog"
      aria-modal="true"
      aria-label={track.title}
    >
      <div className="relative flex-1 overflow-hidden">
        <Artwork
          src={track.artwork}
          alt={track.title}
          label={track.title}
          hue={track.hue ?? 40}
          className="absolute inset-0 h-full w-full"
          imgClassName="scale-105 blur-[2px] opacity-60"
        />
        <div className="absolute inset-0 bg-background/55" />
        <div className="cine-grain absolute inset-0" />

        <div className="relative flex h-full flex-col items-center justify-center px-6 text-center">
          <p className="mb-2 text-[11px] uppercase tracking-[0.32em] text-primary">
            {track.live ? t('common.live') : t('player.demoNotice')}
          </p>
          <h1 className="max-w-3xl text-balance font-heading text-2xl font-extrabold text-foreground md:text-4xl">
            {track.title}
          </h1>
          {track.subtitle ? (
            <p className="mt-2 max-w-xl text-pretty text-sm text-muted-foreground">{track.subtitle}</p>
          ) : null}

          <div className="mt-6 flex items-end gap-1" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <span
                key={i}
                className={cn('cine-eq-bar block w-1 rounded-sm bg-primary/70', !playing && 'opacity-30')}
                style={{ height: 18 + (i % 4) * 9, animationDelay: `${i * 110}ms` }}
              />
            ))}
          </div>

          <p className="mt-4 text-[11px] text-muted-foreground">
            {t('live.streamDemo')} · {settings.quality.toUpperCase()}
          </p>
        </div>

        <div
          className={cn(
            'absolute inset-x-0 top-0 flex items-center justify-between gap-3 bg-gradient-to-b from-background/90 to-transparent p-4 transition-opacity duration-300',
            controlsVisible ? 'opacity-100' : 'opacity-0',
          )}
        >
          <button
            type="button"
            data-focusable="true"
            onClick={onClose}
            className="cine-control h-10 w-10"
            aria-label={t('player.back')}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2">
            {onToggleFavorite ? (
              <button
                type="button"
                data-focusable="true"
                onClick={onToggleFavorite}
                className={cn('cine-control h-10 w-10', track.favorite && 'border-primary text-primary')}
                aria-label={track.favorite ? t('live.removeFavorite') : t('live.addFavorite')}
              >
                <Heart className={cn('h-4 w-4', track.favorite && 'fill-current')} aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              data-focusable="true"
              onClick={() => setImmersive((v) => !v)}
              className="cine-control h-10 w-10"
              aria-label={t('player.fullscreen')}
            >
              {immersive ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div
          className={cn(
            'absolute inset-x-0 bottom-0 bg-gradient-to-t from-background via-background/85 to-transparent px-4 pb-4 pt-10 transition-opacity duration-300',
            controlsVisible ? 'opacity-100' : 'opacity-0',
          )}
        >
          {!track.live && duration > 0 ? (
            <div className="mb-3">
              <div className="h-1 w-full overflow-hidden rounded-full bg-foreground/15">
                <div className="h-full bg-primary transition-[width] duration-500" style={{ width: `${percent}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between text-[10px] text-muted-foreground">
                <span>{formatTime(position)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>
          ) : (
            <div className="mb-3 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-sm bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-accent-foreground" />
                {t('common.live')}
              </span>
              <span className="text-[10px] text-muted-foreground">{formatTime(position)}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {onPrev ? (
                <button
                  type="button"
                  data-focusable="true"
                  onClick={onPrev}
                  className="cine-control h-10 w-10"
                  aria-label={t('player.prev')}
                >
                  <SkipBack className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="button"
                data-focusable="true"
                onClick={() => setPlaying((p) => !p)}
                className="cine-control h-12 w-12 border-primary/60 text-primary"
                aria-label={playing ? t('player.pause') : t('player.play')}
              >
                {playing ? (
                  <Pause className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Play className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
              {onNext ? (
                <button
                  type="button"
                  data-focusable="true"
                  onClick={onNext}
                  className="cine-control h-10 w-10"
                  aria-label={t('player.next')}
                >
                  <SkipForward className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="button"
                data-focusable="true"
                onClick={() => setMuted((m) => !m)}
                className="cine-control h-10 w-10"
                aria-label={muted ? t('player.volume') : t('player.mute')}
              >
                {muted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden rounded-sm border border-white/15 px-2 py-1 text-[10px] text-white/70 md:inline">
                {settings.quality.toUpperCase()}
              </span>
              <button
                type="button"
                data-focusable="true"
                onClick={() => {
                  setPosition(0);
                  setPlaying(true);
                }}
                className="cine-control h-10 w-10"
                aria-label={t('player.replay')}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
