import { Check, Monitor, Smartphone, Tablet, Tv } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { devices } from '@/data/catalog';

const ICONS = {
  tv: Tv,
  box: Monitor,
  phone: Smartphone,
  tablet: Tablet,
  desktop: Monitor,
} as const;

export default function AboutPage() {
  const { t, lang } = useApp();

  return (
    <div className="px-4 py-5 md:px-8">
      <div className="mb-5">
        <h1 className="font-heading text-xl font-extrabold text-foreground md:text-2xl">
          {t('about.title')}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">{t('about.subtitle')}</p>
      </div>

      <section className="mb-5 overflow-hidden rounded-md border border-border bg-card">
        <div className="relative px-4 py-6">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(70% 120% at 15% 0%, hsl(40 78% 60% / 0.12) 0%, transparent 65%)',
            }}
            aria-hidden="true"
          />
          <div className="relative flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-primary/40 font-heading text-sm font-extrabold text-primary">
              RC
            </span>
            <div className="min-w-0">
              <p className="font-heading text-base font-extrabold tracking-[0.16em] text-foreground">
                ROKHOU CINEMA
              </p>
              <p className="mt-1 text-pretty text-[12px] leading-relaxed text-muted-foreground">
                {t('about.description')}
              </p>
              <p className="mt-2 text-[10px] uppercase tracking-[0.2em] text-primary">
                {t('about.version')} 1.0.0
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mb-5">
        <h2 className="mb-2 font-heading text-sm font-bold text-foreground">{t('about.devices')}</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {devices.map((device) => {
            const Icon = ICONS[device.icon];
            return (
              <div key={device.id} className="rounded-md border border-border bg-card p-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-border text-primary">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <p className="min-w-0 flex-1 truncate text-[12px] font-semibold text-foreground">
                    {device.name[lang]}
                  </p>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-primary/40 px-1.5 py-0.5 text-[9px] uppercase text-primary">
                    <Check className="h-2.5 w-2.5" aria-hidden="true" />
                    {t('about.supported')}
                  </span>
                </div>
                <p className="mt-2 text-pretty text-[10px] leading-relaxed text-muted-foreground">
                  {device.note[lang]}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mb-5">
        <h2 className="mb-2 font-heading text-sm font-bold text-foreground">{t('about.features')}</h2>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {['about.f1', 'about.f2', 'about.f3', 'about.f4', 'about.f5', 'about.f6'].map((key) => (
            <li
              key={key}
              className="flex items-start gap-2 rounded-sm border border-border bg-card px-2.5 py-2 text-[11px] text-foreground/85"
            >
              <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
              <span className="text-pretty">{t(key)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-md border border-border bg-card p-3">
        <h2 className="mb-1 font-heading text-sm font-bold text-foreground">{t('about.legal')}</h2>
        <p className="text-pretty text-[10px] leading-relaxed text-muted-foreground">
          {t('about.legalText')}
        </p>
      </section>
    </div>
  );
}
