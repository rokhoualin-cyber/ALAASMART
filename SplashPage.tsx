import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';

const TOTAL = 7;

export default function SplashPage() {
  const navigate = useNavigate();
  const { t } = useApp();
  const [remaining, setRemaining] = useState(TOTAL);

  useEffect(() => {
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (remaining === 0) navigate('/', { replace: true });
  }, [remaining, navigate]);

  const progress = ((TOTAL - remaining) / TOTAL) * 100;

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-background px-6">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 50% at 50% 42%, hsl(40 78% 60% / 0.14) 0%, transparent 70%)',
        }}
        aria-hidden="true"
      />
      <div className="cine-grain pointer-events-none absolute inset-0" aria-hidden="true" />
      <div
        className="cine-sweep pointer-events-none absolute inset-y-0 w-1/3"
        style={{
          background:
            'linear-gradient(90deg, transparent, hsl(40 78% 60% / 0.10), transparent)',
        }}
        aria-hidden="true"
      />

      <div className="relative flex flex-col items-center text-center">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-lg border border-primary/40">
          <span className="font-heading text-2xl font-extrabold tracking-tight text-primary">RC</span>
        </div>

        <h1 className="font-heading text-3xl font-extrabold tracking-[0.22em] text-foreground md:text-5xl">
          ROKHOU
        </h1>
        <p className="mt-2 font-heading text-[11px] uppercase tracking-[0.55em] text-primary md:text-sm">
          Cinema
        </p>
        <p className="mt-5 max-w-xs text-pretty text-xs text-muted-foreground md:text-sm">
          {t('app.tagline')}
        </p>

        <div className="mt-10 w-56">
          <div className="h-px w-full bg-border">
            <div
              className="h-px bg-primary transition-[width] duration-1000 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
            <span>{t('app.loading')}</span>
            <span className="font-heading text-sm font-bold tabular-nums text-primary">{remaining}</span>
          </div>
        </div>

        <button
          type="button"
          data-focusable="true"
          onClick={() => navigate('/', { replace: true })}
          className="mt-8 rounded-sm border border-border px-5 py-2 text-[11px] uppercase tracking-[0.24em] text-muted-foreground transition-colors focus:border-primary focus:text-primary focus:outline-none"
        >
          {t('app.skip')}
        </button>
      </div>
    </div>
  );
}
