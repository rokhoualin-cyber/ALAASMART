import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, MonitorPlay, ShieldCheck, SlidersHorizontal, Volume2 } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { Language } from '@/types/types';

function Row({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 border-b border-border py-3 last:border-b-0 md:flex-row md:items-center md:justify-between md:gap-4">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-foreground">{title}</p>
        {hint ? <p className="mt-0.5 text-pretty text-[10px] text-muted-foreground">{hint}</p> : null}
      </div>
      <div className="shrink-0 md:w-56">{children}</div>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof SlidersHorizontal;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-border bg-card p-3 md:p-4">
      <h2 className="mb-1 flex items-center gap-2 font-heading text-sm font-bold text-foreground">
        <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  const { t, settings, updateSettings, setLang } = useApp();
  const navigate = useNavigate();
  const [pinDraft, setPinDraft] = useState(settings.parental_pin);
  const [pinSaved, setPinSaved] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);

  useEffect(() => {
    setPinDraft(settings.parental_pin);
  }, [settings.parental_pin]);

  const savePin = async () => {
    if (!/^\d{4}$/.test(pinDraft)) return;
    await updateSettings({ parental_pin: pinDraft });
    setPinSaved(true);
    window.setTimeout(() => setPinSaved(false), 2000);
  };

  return (
    <div className="px-4 py-5 md:px-8">
      <div className="mb-4">
        <h1 className="font-heading text-xl font-extrabold text-foreground md:text-2xl">
          {t('settings.title')}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.subtitle')}</p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Section icon={SlidersHorizontal} title={t('settings.general')}>
          <Row title={t('settings.language')} hint={t('settings.languageHint')}>
            <Select
              value={settings.language}
              onValueChange={(value) => void setLang(value as Language)}
            >
              <SelectTrigger className="h-9 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ar">العربية</SelectItem>
                <SelectItem value="fr">Français</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </Row>

          <Row title={t('settings.backgrounds')} hint={t('settings.backgroundsHint')}>
            <div className="flex items-center justify-end gap-2">
              <span className="text-[11px] text-muted-foreground">
                {settings.background_rotation ? t('common.on') : t('common.off')}
              </span>
              <Switch
                checked={settings.background_rotation}
                onCheckedChange={(checked) => void updateSettings({ background_rotation: checked })}
                aria-label={t('settings.backgrounds')}
              />
            </div>
          </Row>

          <Row title={t('settings.remote')} hint={t('settings.remoteHint')}>
            <Select
              value={settings.remote_sensitivity}
              onValueChange={(value) => void updateSettings({ remote_sensitivity: value })}
            >
              <SelectTrigger className="h-9 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="slow">{t('settings.remoteSlow')}</SelectItem>
                <SelectItem value="normal">{t('settings.remoteNormal')}</SelectItem>
                <SelectItem value="fast">{t('settings.remoteFast')}</SelectItem>
              </SelectContent>
            </Select>
          </Row>
        </Section>

        <Section icon={MonitorPlay} title={t('settings.player')}>
          <Row title={t('settings.engine')} hint={t('settings.engineHint')}>
            <Select value={settings.player} onValueChange={(value) => void updateSettings({ player: value })}>
              <SelectTrigger className="h-9 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="native">{t('settings.engineNative')}</SelectItem>
                <SelectItem value="exo">{t('settings.engineExo')}</SelectItem>
                <SelectItem value="vlc">{t('settings.engineVlc')}</SelectItem>
              </SelectContent>
            </Select>
          </Row>

          <Row title={t('settings.quality')} hint={t('settings.qualityHint')}>
            <Select value={settings.quality} onValueChange={(value) => void updateSettings({ quality: value })}>
              <SelectTrigger className="h-9 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">{t('settings.qualityAuto')}</SelectItem>
                <SelectItem value="1080">1080p</SelectItem>
                <SelectItem value="720">720p</SelectItem>
                <SelectItem value="480">480p</SelectItem>
              </SelectContent>
            </Select>
          </Row>

          <Row title={t('settings.audio')} hint={t('settings.audioHint')}>
            <Select
              value={settings.audio_language}
              onValueChange={(value) => void updateSettings({ audio_language: value })}
            >
              <SelectTrigger className="h-9 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ar">العربية</SelectItem>
                <SelectItem value="fr">Français</SelectItem>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="original">{t('settings.original')}</SelectItem>
              </SelectContent>
            </Select>
          </Row>

          <Row title={t('settings.subtitles')} hint={t('settings.subtitlesHint')}>
            <Select
              value={settings.subtitle_language}
              onValueChange={(value) => void updateSettings({ subtitle_language: value })}
            >
              <SelectTrigger className="h-9 text-[12px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="off">{t('common.off')}</SelectItem>
                <SelectItem value="ar">العربية</SelectItem>
                <SelectItem value="fr">Français</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </Row>
        </Section>

        <Section icon={ShieldCheck} title={t('settings.parental')}>
          <Row title={t('settings.parentalLock')} hint={t('settings.parentalLockHint')}>
            <div className="flex items-center justify-end gap-2">
              <span className="text-[11px] text-muted-foreground">
                {settings.parental_locked ? t('common.on') : t('common.off')}
              </span>
              <Switch
                checked={settings.parental_locked}
                onCheckedChange={(checked) => void updateSettings({ parental_locked: checked })}
                aria-label={t('settings.parentalLock')}
              />
            </div>
          </Row>

          <Row title={t('settings.pin')} hint={t('settings.pinHint')}>
            <div className="flex items-center gap-2">
              <Input
                value={pinDraft}
                onChange={(event) => setPinDraft(event.target.value.replace(/\D/g, '').slice(0, 4))}
                inputMode="numeric"
                maxLength={4}
                aria-label={t('settings.pin')}
                className="h-9 px-2 text-center font-heading tracking-[0.4em]"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => void savePin()}
                disabled={pinDraft.length !== 4}
              >
                {pinSaved ? t('common.saved') : t('common.save')}
              </Button>
            </div>
          </Row>
        </Section>

        <Section icon={Volume2} title={t('settings.subscriptions')}>
          <Row title={t('settings.manageSubs')} hint={t('settings.manageSubsHint')}>
            <Button variant="outline" size="sm" className="w-full" onClick={() => navigate('/subscriptions')}>
              {t('nav.subscriptions')}
            </Button>
          </Row>
          <Row title={t('settings.pair')} hint={t('settings.pairHint')}>
            <Button variant="outline" size="sm" className="w-full" onClick={() => navigate('/subscriptions')}>
              {t('subs.pair')}
            </Button>
          </Row>
          <Row title={t('settings.exit')} hint={t('settings.exitHint')}>
            <Button variant="outline" size="sm" className="w-full" onClick={() => setExitOpen(true)}>
              <LogOut className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {t('settings.exit')}
            </Button>
          </Row>
        </Section>
      </div>

      <AlertDialog open={exitOpen} onOpenChange={setExitOpen}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-start">{t('settings.exitTitle')}</AlertDialogTitle>
            <AlertDialogDescription className="text-start text-xs">
              {t('settings.exitHint')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => navigate('/')}>{t('common.ok')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
