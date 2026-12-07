import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Play, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Artwork, Monogram } from '@/components/tv/Artwork';
import type { Channel } from '@/data/catalog';

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="truncate font-heading text-base font-bold text-foreground md:text-lg">{title}</h2>
        {subtitle ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function Rail({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('cine-rail -mx-1 px-1', className)}>{children}</div>;
}

interface PosterCardProps {
  title: string;
  poster: string;
  meta?: string;
  rating?: number;
  progress?: number;
  hue?: number;
  onSelect: () => void;
  width?: 'sm' | 'md';
}

export function PosterCard({
  title,
  poster,
  meta,
  rating,
  progress,
  hue = 40,
  onSelect,
  width = 'md',
}: PosterCardProps) {
  return (
    <button
      type="button"
      data-focusable="true"
      onClick={onSelect}
      className={cn(
        'cine-glow cine-edge group relative block overflow-hidden rounded-md border border-border bg-card text-start transition-transform duration-200 ease-out',
        'focus:scale-[1.04] focus:border-primary/70 focus:outline-none',
        'hover:border-primary/40',
        width === 'md' ? 'w-[132px] md:w-[168px]' : 'w-[112px] md:w-[140px]',
      )}
    >
      <Artwork
        src={poster}
        alt={title}
        label={title}
        hue={hue}
        className="aspect-[2/3] w-full"
        imgClassName="transition-transform duration-500 group-hover:scale-[1.03]"
      >
        <div className="cine-scrim-soft absolute inset-0" />
        {typeof rating === 'number' ? (
          <span className="absolute end-1.5 top-1.5 inline-flex items-center gap-1 rounded-sm bg-background/80 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
            <Star className="h-2.5 w-2.5" aria-hidden="true" />
            {rating.toFixed(1)}
          </span>
        ) : null}
        <div className="absolute inset-x-0 bottom-0 p-2">
          <p className="line-clamp-2 font-heading text-[12px] font-bold leading-tight text-foreground md:text-[13px]">
            {title}
          </p>
          {meta ? <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{meta}</p> : null}
        </div>
        {typeof progress === 'number' && progress > 0 ? (
          <div className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground/15">
            <div className="h-full bg-primary" style={{ width: `${Math.min(100, progress)}%` }} />
          </div>
        ) : null}
      </Artwork>
    </button>
  );
}

interface ChannelTileProps {
  channel: Channel;
  active?: boolean;
  favorite?: boolean;
  onSelect: () => void;
  compact?: boolean;
}

export function ChannelTile({ channel, active, favorite, onSelect, compact }: ChannelTileProps) {
  return (
    <button
      type="button"
      data-focusable="true"
      onClick={onSelect}
      className={cn(
        'cine-glow cine-edge group flex w-full items-center gap-2.5 rounded-md border bg-card px-2.5 py-2 text-start transition-colors duration-150',
        'focus:border-primary/70 focus:outline-none',
        active ? 'border-primary/60 bg-secondary' : 'border-border hover:border-primary/30',
        compact ? 'py-1.5' : '',
      )}
    >
      <Monogram name={channel.name} hue={channel.hue} size={compact ? 'sm' : 'md'} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-foreground">{channel.name}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span className="rounded-sm border border-border px-1 py-px font-semibold tracking-wide">
            {channel.quality}
          </span>
          <span className="truncate">#{channel.number}</span>
        </span>
      </span>
      {favorite ? <span className="shrink-0 text-[10px] text-primary">★</span> : null}
      {active ? (
        <span className="flex shrink-0 items-end gap-0.5" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="cine-eq-bar block w-0.5 rounded-sm bg-primary"
              style={{ height: 10, animationDelay: `${i * 140}ms` }}
            />
          ))}
        </span>
      ) : null}
    </button>
  );
}

export function PlatformChip({
  name,
  initials,
  hue,
  onSelect,
}: {
  name: string;
  initials: string;
  hue: number;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      data-focusable="true"
      onClick={onSelect}
      className="cine-glow group flex w-[104px] shrink-0 flex-col items-center gap-2 rounded-md border border-border bg-card px-2 py-3 transition-colors focus:border-primary/70 focus:outline-none md:w-[124px]"
    >
      <span
        className="flex h-10 w-10 items-center justify-center rounded-md border border-border font-heading text-sm font-bold tracking-wider text-foreground/85"
        style={{ background: `linear-gradient(150deg, hsl(${hue} 40% 24%) 0%, hsl(${hue} 28% 10%) 100%)` }}
        aria-hidden="true"
      >
        {initials}
      </span>
      <span className="w-full truncate text-center text-[11px] text-muted-foreground group-focus:text-foreground">
        {name}
      </span>
    </button>
  );
}

export function PlayBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground">
      <Play className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}

export function RailArrows({ onPrev, onNext }: { onPrev: () => void; onNext: () => void }) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        data-focusable="true"
        onClick={onPrev}
        aria-label="Précédent"
        className="flex h-7 w-7 items-center justify-center rounded-sm border border-border text-muted-foreground transition-colors focus:border-primary focus:text-primary focus:outline-none"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        data-focusable="true"
        onClick={onNext}
        aria-label="Suivant"
        className="flex h-7 w-7 items-center justify-center rounded-sm border border-border text-muted-foreground transition-colors focus:border-primary focus:text-primary focus:outline-none"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
