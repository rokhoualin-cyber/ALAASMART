# ALAASMART repair branch

This branch contains isolated build and Android packaging fixes. The original `main` branch remains unchanged while the APK pipeline is verified.

Android SDK package list is passed as separate lines to sdkmanager.

CI now uses the current Android SDK setup action and installs API 35 build tools separately.

The original dependency versions from the uploaded project are retained; only scripts and project name were corrected.

CI and local APK builds now prefer the checked-in pnpm lockfile.

The Vite resolver now handles flattened internal alias paths such as components, contexts, pages, and services.

CI install is allowed to refresh the existing pnpm lockfile because the original flattened upload had a stale importer.

The Supabase JS client was upgraded to a compatible current v2 release after the old bundle exposed missing re-export errors.

The Vite 8/Rolldown build hit missing-export errors in Supabase's re-exported types; the repair branch now uses Vite 7 with its compatible React plugin.

The import resolver now excludes node_modules so dependency-internal relative imports resolve within their own packages.
