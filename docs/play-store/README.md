# Google Play — quick notes

Android project: `android/` (Capacitor). Application ID: `com.youneek.atlas3i`.  
Display name on launcher / Play: **3iAtlas: The Game**.

Listing premise (do not rename the app): you are the reptilian crew of 3I/ATLAS. Hide from Earth’s telescopes, look like a natural comet, and scan for starseeds. Full web/App Store copy lives in `README.md` and `docs/app-store/LISTING.md`.

Full owner checklist: **[SETUP.md](./SETUP.md)**.

## Release build

```bash
npm ci
npm run bundle:android   # vite build + cap sync + patch branding + gradle bundleRelease
```

Output AAB: `android/app/build/outputs/bundle/release/app-release.aab`

Sign via `android/keystore.properties` (gitignored) or CI secrets — see SETUP.md.  
**Never commit** `.jks` / `.keystore` / service-account JSON.

## CI

`.github/workflows/android-release.yml` — `workflow_dispatch` only. Builds a release AAB artifact; uploads to Play **internal** testing when `PLAY_SERVICE_ACCOUNT_JSON` + keystore secrets are set.

## In-app products

Same IDs as Apple (`src/lib/iapProducts.js`). Billing via `@capgo/native-purchases` (Play Billing). Optional server verify: `supabase/functions/verifyGooglePurchase`.

## Icons / splash

```bash
npm run icons:native
```

Regenerates full-bleed adaptive icons + splash (`#01010c`) and strips the default 16.7% adaptive inset so the medallion is not tiny on the launcher.
