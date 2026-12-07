import { useMemo, useState } from 'react';
import { Play, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/contexts/AppContext';
import { ChannelTile } from '@/components/tv/cards';
import { PlayerOverlay, type PlayerTrack } from '@/components/tv/PlayerOverlay';
import { channels, matches } from '@/data/catalog';

export default function SportPage() {
  const { t, lang } = useApp();
  const [playing, setPlaying] = useState<PlayerTrack | null>(null);

  const sportChannels = useMemo(() => channels.filter((c) => c.bouquetIds.includes('sport')), []);
  const liveMatches = matches.filter((m) => m.status === 'live');
  const upcoming = matches.filter((m) => m.status === 'upcoming');

  const openChannel = (channelId: string) => {
    const channel = channels.find((c) => c.id === channelId);
    if (!channel) return;
    setPlaying({
      id: channel.id,
      title: channel.name,
      subtitle: `${channel.quality} · #${channel.number}`,
      artwork: `https://picsum.photos/seed/rokhou-ch-${channel.id}/1600/900`,
      hue: channel.hue,
      live: true,
    });
  };

  return (
    <div className="px-4 py-5 md:px-8">
      <div className="mb-4">
        <h1 className="font-heading text-xl font-extrabold text-foreground md:text-2xl">
          {t('sport.title')}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">{t('sport.subtitle')}</p>
      </div>

      <section className="mb-6">
        <h2 className="mb-2 font-heading text-sm font-bold text-foreground">{t('sport.liveMatches')}</h2>
        {liveMatches.length === 0 ? (
          <p className="rounded-md border border-border bg-card px-3 py-6 text-center text-xs text-muted-foreground">
            {t('sport.noMatches')}
          </p>
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {liveMatches.map((match) => (
              <div key={match.id} className="rounded-md border border-border bg-card p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="truncate text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    {match.competition[lang]}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-accent px-1.5 py-0.5 text-[9px] font-bold uppercase text-accent-foreground">
                    <span className="h-1 w-1 rounded-full bg-accent-foreground" />
                    {t('common.live')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">
                    {match.home}
                  </span>
                  <span className="shrink-0 font-heading text-sm font-bold tabular-nums text-primary">
                    {match.score}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-end text-[13px] font-medium text-foreground">
                    {match.away}
                  </span>
                </div>
                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => openChannel(match.channelId)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-sm border border-border py-1.5 text-[11px] text-foreground transition-colors focus:border-primary focus:text-primary focus:outline-none"
                >
                  <Play className="h-3 w-3" aria-hidden="true" />
                  {t('sport.watch')}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mb-6">
        <h2 className="mb-2 font-heading text-sm font-bold text-foreground">{t('sport.upcoming')}</h2>
        <div className="space-y-1.5">
          {upcoming.map((match) => (
            <div
              key={match.id}
              className="flex items-center gap-3 rounded-md border border-border bg-card px-3 py-2"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border text-muted-foreground">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-medium text-foreground">
                  {match.home} — {match.away}
                </span>
                <span className="block truncate text-[10px] text-muted-foreground">
                  {match.competition[lang]}
                </span>
              </span>
              <span className="shrink-0 font-heading text-[12px] font-bold tabular-nums text-primary">
                {match.kickoff}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-heading text-sm font-bold text-foreground">{t('sport.channels')}</h2>
        <div className={cn('grid gap-2 sm:grid-cols-2 lg:grid-cols-3')}>
          {sportChannels.map((channel) => (
            <ChannelTile key={channel.id} channel={channel} onSelect={() => openChannel(channel.id)} />
          ))}
        </div>
      </section>

      {playing ? <PlayerOverlay track={playing} onClose={() => setPlaying(null)} /> : null}
    </div>
  );
}
