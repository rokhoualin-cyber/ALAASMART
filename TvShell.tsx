import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Baby,
  Clapperboard,
  CreditCard,
  Film,
  Home,
  Info,
  Menu,
  Settings,
  Trophy,
  Tv,
  Wifi,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/contexts/AppContext';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useSpatialNavigation } from '@/hooks/useSpatialNavigation';

const NAV = [
  { to: '/', key: 'nav.home', icon: Home, end: true },
  { to: '/live', key: 'nav.live', icon: Tv },
  { to: '/films', key: 'nav.films', icon: Film },
  { to: '/series', key: 'nav.series', icon: Clapperboard },
  { to: '/sport', key: 'nav.sport', icon: Trophy },
  { to: '/kids', key: 'nav.kids', icon: Baby },
  { to: '/subscriptions', key: 'nav.subscriptions', icon: CreditCard },
  { to: '/settings', key: 'nav.settings', icon: Settings },
  { to: '/about', key: 'nav.about', icon: Info },
];

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useApp();
  return (
    <nav className="flex flex-col gap-0.5" aria-label={t('nav.home')}>
      {NAV.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            data-focusable="true"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'group flex min-h-11 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors duration-150 focus:outline-none',
                'focus:bg-sidebar-accent focus:text-primary',
                isActive
                  ? 'bg-sidebar-accent text-primary'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{t(item.key)}</span>
                {isActive ? <span className="ms-auto h-1.5 w-1.5 rounded-full bg-primary" /> : null}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-1">
      <span
        className="flex h-9 w-9 items-center justify-center rounded-md border border-primary/40 font-heading text-[13px] font-extrabold tracking-tight text-primary"
        aria-hidden="true"
      >
        RC
      </span>
      <span className="min-w-0">
        <span className="block truncate font-heading text-[13px] font-extrabold tracking-[0.14em] text-foreground">
          ROKHOU
        </span>
        <span className="block truncate text-[9px] uppercase tracking-[0.3em] text-muted-foreground">
          Cinema
        </span>
      </span>
    </div>
  );
}

export function TvShell({ children }: { children: ReactNode }) {
  const { t, activeSubscription, lang } = useApp();
  const now = useClock();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useSpatialNavigation(true);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const time = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : lang === 'fr' ? 'fr-FR' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);

  const date = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : lang === 'fr' ? 'fr-FR' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(now);

  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="hidden w-56 shrink-0 flex-col border-e border-sidebar-border bg-sidebar md:flex">
        <div className="px-3 py-4">
          <Brand />
        </div>
        <div className="mx-3 h-px bg-sidebar-border" />
        <div className="flex-1 overflow-y-auto px-2 py-3">
          <NavList />
        </div>
        <div className="border-t border-sidebar-border px-3 py-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {t('home.subscription')}
          </p>
          <p className="mt-1 truncate text-[12px] font-medium text-foreground">
            {activeSubscription?.name ?? t('home.noSubscription')}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                activeSubscription ? 'bg-primary' : 'bg-muted-foreground',
              )}
            />
            {activeSubscription
              ? `${activeSubscription.channel_count} ${t('common.channels')}`
              : t('subs.demoMode')}
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-background/85 px-3 py-2.5 backdrop-blur-md md:px-6">
          <button
            type="button"
            data-focusable="true"
            onClick={() => setMenuOpen(true)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border text-foreground focus:border-primary focus:text-primary focus:outline-none md:hidden"
            aria-label={t('nav.home')}
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate font-heading text-[13px] font-bold tracking-[0.16em] text-foreground md:text-sm">
              ROKHOU CINEMA
            </p>
            <p className="truncate text-[10px] text-muted-foreground">{date}</p>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-sm border border-border px-2 py-1 text-[10px] text-muted-foreground sm:flex">
              <Wifi className="h-3 w-3 text-primary" aria-hidden="true" />
              {activeSubscription ? t('subs.active') : t('subs.demoMode')}
            </span>
            <span className="font-heading text-base font-bold tabular-nums text-foreground md:text-lg">
              {time}
            </span>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-hidden">{children}</main>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="right" className="w-64 border-sidebar-border bg-sidebar p-0">
          <SheetTitle className="sr-only">{t('nav.home')}</SheetTitle>
          <div className="px-3 py-4">
            <Brand />
          </div>
          <div className="mx-3 h-px bg-sidebar-border" />
          <div className="px-2 py-3">
            <NavList onNavigate={() => setMenuOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
