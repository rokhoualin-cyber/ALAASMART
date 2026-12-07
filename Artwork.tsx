import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { channelInitials } from '@/data/catalog';

interface ArtworkProps {
  src: string;
  alt: string;
  label?: string;
  hue?: number;
  className?: string;
  imgClassName?: string;
  children?: ReactNode;
}

/** Affiche avec repli typographique déterministe si l'image ne charge pas. */
export function Artwork({ src, alt, label, hue = 40, className, imgClassName, children }: ArtworkProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className={cn('relative overflow-hidden bg-secondary', className)}>
      {!failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className={cn('h-full w-full object-cover', imgClassName)}
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center"
          style={{
            background: `radial-gradient(120% 90% at 30% 15%, hsl(${hue} 45% 26%) 0%, hsl(${hue} 30% 12%) 45%, #08090D 100%)`,
          }}
        >
          <span className="px-3 text-center font-heading text-lg font-bold tracking-[0.18em] text-foreground/70">
            {label ?? channelInitials(alt)}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}

interface MonogramProps {
  name: string;
  hue: number;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/** Tuile monogramme pour les chaînes (aucun logo de marque imité). */
export function Monogram({ name, hue, className, size = 'md' }: MonogramProps) {
  const sizes = {
    sm: 'h-9 w-9 text-[11px]',
    md: 'h-12 w-12 text-sm',
    lg: 'h-16 w-16 text-lg',
  };

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center rounded-md border border-border font-heading font-bold tracking-wider text-foreground/85',
        sizes[size],
        className,
      )}
      style={{
        background: `linear-gradient(150deg, hsl(${hue} 38% 22%) 0%, hsl(${hue} 26% 10%) 100%)`,
      }}
      aria-hidden="true"
    >
      {channelInitials(name)}
    </div>
  );
}
