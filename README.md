# ISLAM SMART

Application IPTV indépendante, configurée avec son propre identifiant Android : `com.islamsmart.app`.

## Développement

```bash
pnpm install
cp env.example .env
pnpm dev
```

## Vérifications et build Android

```bash
pnpm run lint
pnpm run build:web
pnpm run apk
```

Le workflow GitHub Actions **ISLAM SMART Android APK** exécute les contrôles TypeScript, Biome, Tailwind et le build web avant de générer l'APK Android debug. L'APK est publié comme artefact du workflow.

## Backend Supabase

Le code des Edge Functions se trouve dans `supabase/functions` :

- `device-auth` : crée/retrouve l'identité anonyme persistante de l'appareil.
- `pair-submit` : valide le code QR et transmet uniquement les données d'un abonnement.

Après avoir lié le projet Supabase :

```bash
supabase link --project-ref itfsaxkyoyongbkvikjs
supabase functions deploy device-auth
supabase functions deploy pair-submit
```

La migration SQL est dans `supabase/migrations`. Vérifiez d'abord si le schéma a déjà été appliqué avant d'exécuter `supabase db push` ou de marquer la migration comme appliquée.

**Sécurité :** ne placez jamais la clé `service_role` dans le fichier `.env` du client. Elle est utilisée uniquement côté Edge Functions. La clé `anon` de `env.example` est publique et les tables restent protégées par RLS.

## Portée du couplage QR

Le QR code ouvre directement une page de saisie hébergée par l'Edge Function `pair-submit` sur Supabase : le téléphone n'a pas besoin d'installer l'application ni d'être sur le même réseau. Le code comporte 8 chiffres, expire après 10 minutes et ne peut être utilisé qu'une fois. La fonction insère l'abonnement pour le compte du téléviseur dans une transaction SQL ; aucun mot de passe n'est conservé dans la session de couplage. Le téléphone ne reçoit aucun droit de modifier les réglages du téléviseur.
