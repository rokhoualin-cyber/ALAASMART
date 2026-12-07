import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Check,
  CreditCard,
  Link2,
  Pencil,
  Plus,
  QrCode,
  Radio,
  Server,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/contexts/AppContext';
import { createPairingSession, fetchPairingSession, consumePairingSession } from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import type { Subscription, SubscriptionType } from '@/types/types';

const TYPES: { id: SubscriptionType; label: string; icon: typeof Server; hint: string }[] = [
  { id: 'xtream', label: 'Xtream Codes', icon: Server, hint: 'subs.hintXtream' },
  { id: 'm3u', label: 'M3U', icon: Link2, hint: 'subs.hintM3u' },
  { id: 'm3u8', label: 'M3U8', icon: Radio, hint: 'subs.hintM3u8' },
  { id: 'stalker', label: 'Stalker Portal', icon: CreditCard, hint: 'subs.hintStalker' },
];

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

interface FormState {
  name: string;
  type: SubscriptionType;
  server_url: string;
  username: string;
  password: string;
  m3u_url: string;
  mac_address: string;
  expires_at: string;
  channel_count: string;
}

const EMPTY: FormState = {
  name: '',
  type: 'xtream',
  server_url: '',
  username: '',
  password: '',
  m3u_url: '',
  mac_address: '',
  expires_at: '',
  channel_count: '',
};

export default function SubscriptionsPage() {
  const {
    t,
    subscriptions,
    activeSubscription,
    addSubscription,
    editSubscription,
    removeSubscription,
    activate,
    refreshSubscriptions,
  } = useApp();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Subscription | null>(null);

  const [pairOpen, setPairOpen] = useState(false);
  const [pairCode, setPairCode] = useState('');
  const [pairQr, setPairQr] = useState('');
  const [pairError, setPairError] = useState('');
  const [pairStatus, setPairStatus] = useState<'waiting' | 'received' | 'expired'>('waiting');
  const [pairExpiresAt, setPairExpiresAt] = useState<number | null>(null);
  const pairPollInFlight = useRef(false);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setError('');
    setFormOpen(true);
  };

  const openEdit = (sub: Subscription) => {
    setEditing(sub);
    setForm({
      name: sub.name,
      type: sub.type as SubscriptionType,
      server_url: sub.server_url ?? '',
      username: sub.username ?? '',
      password: sub.password ?? '',
      m3u_url: sub.m3u_url ?? '',
      mac_address: sub.mac_address ?? '',
      expires_at: sub.expires_at ? sub.expires_at.slice(0, 10) : '',
      channel_count: String(sub.channel_count ?? ''),
    });
    setError('');
    setFormOpen(true);
  };

  const validate = (): string => {
    if (!form.name.trim()) return t('subs.errName');
    if (form.type === 'xtream') {
      if (!isHttpUrl(form.server_url.trim())) return t('subs.errServer');
      if (!form.username.trim() || !form.password.trim()) return t('subs.errCredentials');
    }
    if (form.type === 'm3u' || form.type === 'm3u8') {
      if (!isHttpUrl(form.m3u_url.trim())) return t('subs.errUrl');
    }
    if (form.type === 'stalker') {
      if (!isHttpUrl(form.server_url.trim())) return t('subs.errServer');
      if (!/^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/.test(form.mac_address.trim()))
        return t('subs.errMac');
    }
    return '';
  };

  const submit = async () => {
    const message = validate();
    if (message) {
      setError(message);
      return;
    }
    setSaving(true);
    setError('');
    const payload = {
      name: form.name.trim(),
      type: form.type,
      server_url: form.server_url.trim() || null,
      username: form.username.trim() || null,
      password: form.password || null,
      m3u_url: form.m3u_url.trim() || null,
      mac_address: form.mac_address.trim().toUpperCase() || null,
      expires_at: form.expires_at ? new Date(`${form.expires_at}T23:59:59`).toISOString() : null,
      channel_count: Number(form.channel_count) > 0 ? Number(form.channel_count) : 0,
      status: 'active' as const,
    };
    try {
      if (editing) {
        await editSubscription(editing.id, payload);
      } else {
        await addSubscription(payload);
      }
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  const startPairing = async () => {
    setPairOpen(true);
    setPairError('');
    setPairQr('');
    setPairCode('');
    setPairStatus('waiting');
    setPairExpiresAt(null);
    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const code = String(10000000 + (random[0] % 90000000));
    try {
      const session = await createPairingSession(code);
      const expiry = Date.parse(session.expires_at);
      setPairExpiresAt(Number.isFinite(expiry) ? expiry : null);
      setPairCode(code);
      const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
      if (!supabaseUrl) throw new Error(t('subs.qrUnavailable'));
      const url = `${supabaseUrl}/functions/v1/pair-submit?code=${code}`;
      const dataUrl = await QRCode.toDataURL(url, {
        width: 320,
        margin: 1,
        color: { dark: '#E8B44A', light: '#08090D' },
      });
      setPairQr(dataUrl);
    } catch (err) {
      setPairError(err instanceof Error ? err.message : t('common.error'));
    }
  };

  const statusLabel = (sub: Subscription) => {
    if (sub.status === 'expired') return t('subs.expired');
    if (sub.status === 'error') return t('subs.error');
    return t('subs.active');
  };

  const expiryLabel = (sub: Subscription) => {
    if (!sub.expires_at) return t('subs.noExpiry');
    return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(sub.expires_at));
  };

  const sorted = useMemo(
    () => [...subscriptions].sort((a, b) => Number(b.is_active) - Number(a.is_active)),
    [subscriptions],
  );

  useEffect(() => {
    if (!pairOpen) {
      setPairCode('');
      setPairQr('');
      setPairExpiresAt(null);
    }
  }, [pairOpen]);

  useEffect(() => {
    if (!pairOpen || !pairCode || pairStatus !== 'waiting') return;
    const id = window.setInterval(() => {
      if (pairExpiresAt !== null && Date.now() >= pairExpiresAt) {
        setPairStatus('expired');
        return;
      }
      if (pairPollInFlight.current) return;
      pairPollInFlight.current = true;
      void (async () => {
        try {
          const session = await fetchPairingSession(pairCode);
          if (session && session.status === 'received') {
            setPairStatus('received');
            await refreshSubscriptions();
            await consumePairingSession(session.id);
          }
        } catch {
          /* le téléviseur réessaiera au prochain cycle */
        } finally {
          pairPollInFlight.current = false;
        }
      })();
    }, 3000);
    return () => window.clearInterval(id);
  }, [pairOpen, pairCode, pairStatus, pairExpiresAt, refreshSubscriptions]);

  return (
    <div className="px-4 py-5 md:px-8">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-xl font-extrabold text-foreground md:text-2xl">
            {t('subs.title')}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('subs.subtitle')}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void startPairing()}>
            <QrCode className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {t('subs.pair')}
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {t('subs.add')}
          </Button>
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-6 text-center">
          <p className="text-sm font-medium text-foreground">{t('subs.empty')}</p>
          <p className="mx-auto mt-1 max-w-md text-pretty text-xs text-muted-foreground">
            {t('subs.emptyHint')}
          </p>
          <Button className="mt-4" size="sm" onClick={openCreate}>
            <Plus className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {t('subs.add')}
          </Button>
        </div>
      ) : (
        <div className="grid gap-2.5 md:grid-cols-2">
          {sorted.map((sub) => {
            const typeMeta = TYPES.find((item) => item.id === sub.type);
            const Icon = typeMeta?.icon ?? Server;
            const isActive = sub.id === activeSubscription?.id;
            return (
              <div
                key={sub.id}
                className={cn(
                  'flex flex-col rounded-md border bg-card p-3',
                  isActive ? 'border-primary/60' : 'border-border',
                )}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border',
                      isActive ? 'border-primary/50 text-primary' : 'border-border text-muted-foreground',
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-foreground">{sub.name}</p>
                    <p className="truncate text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                      {typeMeta?.label ?? sub.type}
                    </p>
                  </div>
                  {isActive ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-primary/50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary">
                      <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      {t('subs.active')}
                    </span>
                  ) : null}
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <dt className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                      {t('subs.channels')}
                    </dt>
                    <dd className="mt-0.5 font-heading text-[13px] font-bold tabular-nums text-foreground">
                      {sub.channel_count}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                      {t('subs.expiry')}
                    </dt>
                    <dd className="mt-0.5 truncate text-foreground">{expiryLabel(sub)}</dd>
                  </div>
                </dl>

                <p className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      sub.status === 'active' ? 'bg-primary' : 'bg-destructive',
                    )}
                  />
                  {statusLabel(sub)}
                </p>

                <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-2.5">
                  {!isActive ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => void activate(sub.id)}
                    >
                      {t('subs.activate')}
                    </Button>
                  ) : (
                    <span className="flex-1 text-[10px] text-muted-foreground">{t('subs.inUse')}</span>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => openEdit(sub)} aria-label={t('common.edit')}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setToDelete(sub)}
                    aria-label={t('common.delete')}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-4 text-[10px] leading-relaxed text-muted-foreground">{t('subs.demoNote')}</p>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-start font-heading text-lg">
              {editing ? t('subs.edit') : t('subs.add')}
            </DialogTitle>
            <DialogDescription className="text-start text-xs">
              {t('subs.formHint')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              {TYPES.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, type: item.id }))}
                    className={cn(
                      'flex items-center gap-1.5 rounded-sm border px-2 py-2 text-[11px] transition-colors',
                      form.type === item.id
                        ? 'border-primary text-primary'
                        : 'border-border text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sub-name" className="text-[11px]">
                {t('subs.name')}
              </Label>
              <Input
                id="sub-name"
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder={t('subs.namePlaceholder')}
                className="h-9 px-2 text-[12px]"
              />
            </div>

            {form.type === 'xtream' || form.type === 'stalker' ? (
              <div className="space-y-1.5">
                <Label htmlFor="sub-server" className="text-[11px]">
                  {t('subs.server')}
                </Label>
                <Input
                  id="sub-server"
                  value={form.server_url}
                  onChange={(event) => setForm((prev) => ({ ...prev, server_url: event.target.value }))}
                  placeholder="http://serveur:8080"
                  className="h-9 px-2 text-[12px]"
                />
              </div>
            ) : null}

            {form.type === 'xtream' ? (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor="sub-user" className="text-[11px]">
                    {t('subs.username')}
                  </Label>
                  <Input
                    id="sub-user"
                    value={form.username}
                    onChange={(event) => setForm((prev) => ({ ...prev, username: event.target.value }))}
                    autoComplete="off"
                    className="h-9 px-2 text-[12px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sub-pass" className="text-[11px]">
                    {t('subs.password')}
                  </Label>
                  <Input
                    id="sub-pass"
                    type="password"
                    value={form.password}
                    onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
                    autoComplete="new-password"
                    className="h-9 px-2 text-[12px]"
                  />
                </div>
              </div>
            ) : null}

            {form.type === 'm3u' || form.type === 'm3u8' ? (
              <div className="space-y-1.5">
                <Label htmlFor="sub-url" className="text-[11px]">
                  {t('subs.playlistUrl')}
                </Label>
                <Input
                  id="sub-url"
                  value={form.m3u_url}
                  onChange={(event) => setForm((prev) => ({ ...prev, m3u_url: event.target.value }))}
                  placeholder="https://exemple.com/playlist.m3u"
                  className="h-9 px-2 text-[12px]"
                />
              </div>
            ) : null}

            {form.type === 'stalker' ? (
              <div className="space-y-1.5">
                <Label htmlFor="sub-mac" className="text-[11px]">
                  {t('subs.mac')}
                </Label>
                <Input
                  id="sub-mac"
                  value={form.mac_address}
                  onChange={(event) => setForm((prev) => ({ ...prev, mac_address: event.target.value }))}
                  placeholder="00:1A:79:XX:XX:XX"
                  className="h-9 px-2 font-mono text-[12px]"
                />
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="sub-exp" className="text-[11px]">
                  {t('subs.expiry')}
                </Label>
                <Input
                  id="sub-exp"
                  type="date"
                  value={form.expires_at}
                  onChange={(event) => setForm((prev) => ({ ...prev, expires_at: event.target.value }))}
                  className="h-9 px-2 text-[12px]"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sub-count" className="text-[11px]">
                  {t('subs.channels')}
                </Label>
                <Input
                  id="sub-count"
                  type="number"
                  min={0}
                  value={form.channel_count}
                  onChange={(event) => setForm((prev) => ({ ...prev, channel_count: event.target.value }))}
                  placeholder="0"
                  className="h-9 px-2 text-[12px]"
                />
              </div>
            </div>

            {error ? <p className="text-[11px] text-destructive">{error}</p> : null}

            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => setFormOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button className="flex-1" onClick={() => void submit()} disabled={saving}>
                {saving ? t('common.saving') : t('common.save')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(toDelete)} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-start">{t('subs.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription className="text-start text-xs">
              {t('subs.deleteHint')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (toDelete) void removeSubscription(toDelete.id);
                setToDelete(null);
              }}
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={pairOpen} onOpenChange={setPairOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-start font-heading text-lg">{t('subs.pairTitle')}</DialogTitle>
            <DialogDescription className="text-start text-xs">{t('subs.pairHint')}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center gap-3">
            {pairStatus === 'expired' ? (
              <div className="flex h-48 w-48 flex-col items-center justify-center gap-3 rounded-sm border border-border bg-secondary p-4 text-center">
                <p className="text-xs text-muted-foreground">{t('subs.qrExpired')}</p>
                <Button size="sm" onClick={() => void startPairing()}>{t('subs.qrNew')}</Button>
              </div>
            ) : pairQr ? (
              <img
                src={pairQr}
                alt={t('subs.pairTitle')}
                className="h-48 w-48 rounded-sm border border-border bg-background p-1"
              />
            ) : (
              <div className="flex h-48 w-48 items-center justify-center rounded-sm border border-border bg-secondary">
                <QrCode className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
              </div>
            )}

            {pairCode && pairStatus !== 'expired' ? (
              <>
                <p className="font-heading text-2xl font-extrabold tracking-[0.3em] text-primary">
                  {pairCode}
                </p>
                <p className="text-center text-[10px] text-muted-foreground">{t('subs.pairCodeHint')}</p>
                <p
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[10px]',
                    pairStatus === 'received'
                      ? 'border-primary text-primary'
                      : 'border-border text-muted-foreground',
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      pairStatus === 'received' ? 'bg-primary' : 'bg-muted-foreground',
                    )}
                  />
                  {pairStatus === 'received' ? t('subs.qrReceived') : t('subs.qrWaiting')}
                </p>
                <Link
                  to={`/pair/${pairCode}`}
                  className="text-[10px] text-muted-foreground underline underline-offset-2 hover:text-primary"
                >
                  {t('subs.pairOpen')}
                </Link>
              </>
            ) : null}

            {pairError ? <p className="text-[11px] text-destructive">{pairError}</p> : null}

            <p className="text-center text-[10px] leading-relaxed text-muted-foreground">
              {t('subs.pairSecurity')}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
