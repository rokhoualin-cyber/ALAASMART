import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Link2, Radio, Server, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fetchPairingSession, submitPairingPayload } from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { SubscriptionType } from '@/types/types';

const TYPES: { id: SubscriptionType; label: string; icon: typeof Server }[] = [
  { id: 'xtream', label: 'Xtream Codes', icon: Server },
  { id: 'm3u', label: 'M3U', icon: Link2 },
  { id: 'm3u8', label: 'M3U8', icon: Radio },
  { id: 'stalker', label: 'Stalker', icon: ShieldCheck },
];

export default function PairPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();

  const [sessionState, setSessionState] = useState<'checking' | 'valid' | 'invalid' | 'used'>('checking');
  const [type, setType] = useState<SubscriptionType>('xtream');
  const [name, setName] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [m3uUrl, setM3uUrl] = useState('');
  const [mac, setMac] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      if (!code) {
        setSessionState('invalid');
        return;
      }
      try {
        const session = await fetchPairingSession(code);
        if (cancelled) return;
        if (!session) setSessionState('invalid');
        else if (session.status !== 'waiting') setSessionState('used');
        else setSessionState('valid');
      } catch {
        if (!cancelled) setSessionState('invalid');
      }
    };
    void check();
    return () => {
      cancelled = true;
    };
  }, [code]);

  const submit = async () => {
    if (!code) return;
    if (!name.trim()) {
      setError('Indiquez un nom pour cet abonnement.');
      return;
    }
    if (type === 'xtream' && (!serverUrl.trim() || !username.trim() || !password.trim())) {
      setError('Serveur, identifiant et mot de passe sont requis.');
      return;
    }
    if ((type === 'm3u' || type === 'm3u8') && !/^https?:\/\/.+/i.test(m3uUrl.trim())) {
      setError('Le lien de la playlist doit commencer par http:// ou https://');
      return;
    }
    if (type === 'stalker' && !/^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/.test(mac.trim())) {
      setError('Adresse MAC invalide (format 00:1A:79:XX:XX:XX).');
      return;
    }

    setSending(true);
    setError('');
    const result = await submitPairingPayload(code, {
      name: name.trim(),
      type,
      server_url: serverUrl.trim() || null,
      username: username.trim() || null,
      password: password || null,
      m3u_url: m3uUrl.trim() || null,
      mac_address: mac.trim().toUpperCase() || null,
    });
    setSending(false);

    if (result.ok) {
      setDone(true);
      return;
    }
    setError(result.error ?? "L'envoi a échoué. Vérifiez le code affiché sur le téléviseur.");
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <header className="border-b border-border px-4 py-3">
        <p className="font-heading text-[12px] font-extrabold tracking-[0.2em] text-foreground">
          ROKHOU CINEMA
        </p>
        <p className="mt-0.5 text-[10px] text-muted-foreground">Couplage mobile</p>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-4 py-5">
        {sessionState === 'checking' ? (
          <p className="py-10 text-center text-xs text-muted-foreground">Vérification du code…</p>
        ) : null}

        {sessionState === 'invalid' ? (
          <div className="rounded-md border border-border bg-card p-4 text-center">
            <p className="text-sm font-medium text-foreground">Code introuvable</p>
            <p className="mt-1 text-pretty text-xs text-muted-foreground">
              Le code affiché sur le téléviseur est invalide ou a expiré. Relancez le couplage depuis
              l'écran Abonnements du téléviseur.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => navigate('/')}>
              Retour à l'accueil
            </Button>
          </div>
        ) : null}

        {sessionState === 'used' ? (
          <div className="rounded-md border border-border bg-card p-4 text-center">
            <p className="text-sm font-medium text-foreground">Code déjà utilisé</p>
            <p className="mt-1 text-pretty text-xs text-muted-foreground">
              Cette session de couplage a déjà été consommée. Générez un nouveau QR code sur le
              téléviseur.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => navigate('/')}>
              Retour à l'accueil
            </Button>
          </div>
        ) : null}

        {sessionState === 'valid' && done ? (
          <div className="rounded-md border border-primary/40 bg-card p-5 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-primary" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-foreground">Abonnement envoyé</p>
            <p className="mt-1 text-pretty text-xs text-muted-foreground">
              Le téléviseur a reçu votre abonnement. Il apparaîtra dans la liste des abonnements et
              pourra être activé depuis l'écran TV.
            </p>
            <p className="mt-3 text-[10px] text-muted-foreground">
              Seul l'ajout d'abonnement est autorisé depuis le téléphone.
            </p>
          </div>
        ) : null}

        {sessionState === 'valid' && !done ? (
          <>
            <div className="mb-4 rounded-md border border-border bg-card px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Code de couplage
              </p>
              <p className="font-heading text-lg font-extrabold tracking-[0.3em] text-primary">
                {code}
              </p>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1.5">
                {TYPES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setType(item.id)}
                      className={cn(
                        'flex items-center gap-1.5 rounded-sm border px-2 py-2 text-[11px] transition-colors',
                        type === item.id
                          ? 'border-primary text-primary'
                          : 'border-border text-muted-foreground',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pair-name" className="text-[11px]">
                  Nom de l'abonnement
                </Label>
                <Input
                  id="pair-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Mon abonnement IPTV"
                  className="h-10 px-2 text-[13px]"
                />
              </div>

              {type === 'xtream' || type === 'stalker' ? (
                <div className="space-y-1.5">
                  <Label htmlFor="pair-server" className="text-[11px]">
                    Serveur
                  </Label>
                  <Input
                    id="pair-server"
                    value={serverUrl}
                    onChange={(event) => setServerUrl(event.target.value)}
                    placeholder="http://serveur:8080"
                    className="h-10 px-2 text-[13px]"
                  />
                </div>
              ) : null}

              {type === 'xtream' ? (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="pair-user" className="text-[11px]">
                      Identifiant
                    </Label>
                    <Input
                      id="pair-user"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      autoComplete="off"
                      className="h-10 px-2 text-[13px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pair-pass" className="text-[11px]">
                      Mot de passe
                    </Label>
                    <Input
                      id="pair-pass"
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      autoComplete="new-password"
                      className="h-10 px-2 text-[13px]"
                    />
                  </div>
                </>
              ) : null}

              {type === 'm3u' || type === 'm3u8' ? (
                <div className="space-y-1.5">
                  <Label htmlFor="pair-url" className="text-[11px]">
                    Lien de la playlist
                  </Label>
                  <Input
                    id="pair-url"
                    value={m3uUrl}
                    onChange={(event) => setM3uUrl(event.target.value)}
                    placeholder="https://exemple.com/playlist.m3u"
                    className="h-10 px-2 text-[13px]"
                  />
                </div>
              ) : null}

              {type === 'stalker' ? (
                <div className="space-y-1.5">
                  <Label htmlFor="pair-mac" className="text-[11px]">
                    Adresse MAC
                  </Label>
                  <Input
                    id="pair-mac"
                    value={mac}
                    onChange={(event) => setMac(event.target.value)}
                    placeholder="00:1A:79:XX:XX:XX"
                    className="h-10 px-2 font-mono text-[13px]"
                  />
                </div>
              ) : null}

              {error ? <p className="text-[11px] text-destructive">{error}</p> : null}

              <Button className="w-full" onClick={() => void submit()} disabled={sending}>
                {sending ? 'Envoi…' : "Envoyer au téléviseur"}
              </Button>

              <p className="text-pretty text-[10px] leading-relaxed text-muted-foreground">
                Depuis le téléphone, seul l'ajout d'abonnement est autorisé. Les autres réglages du
                téléviseur restent protégés et ne peuvent pas être modifiés à distance.
              </p>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
