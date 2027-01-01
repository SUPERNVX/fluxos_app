# Fluxos

Fluxos is a local music player for Android with real-time audio effects, built with React, Capacitor and the Web Audio API. It also runs as an installable PWA in the browser.

**[Download the latest APK](https://github.com/SUPERNVX/fluxos_app/releases/latest)** · [Report an issue](https://github.com/SUPERNVX/fluxos_app/issues)

## Features

- **Local library** — scans audio files on the device (Music, Download and custom folders), reads tags and cover art, and shows a searchable, virtualized library. Supports MP3, WAV, M4A, FLAC, OGG and AAC.
- **Playback** — queue, playlists, favorites, recently played, plus persistent session restore.
- **Background playback** — media notification and lock-screen controls through a MediaSession foreground service. The service also handles media keys (play/pause, next, previous) from headsets.
- **Real-time effects** — processed with the Web Audio API:
  - Speed (0.5x–2.0x), volume boost and bass boost
  - Reverb (hall, room, plate) and Ethereal Echo
  - 8D audio with auto or manual rotation and four movement patterns (circle, ping-pong, figure 8, random)
  - Flanger and tremolo
  - Overdrive, distortion, bitcrusher and Broken Mic
  - Binaural room processing and Muffle
- **Presets** — built-in presets (Normal, Slowed + Reverb, Nightcore, 8D Orbit, Lo-Fi Room, Broken Mic, Bass Boost+) plus custom presets. A preset can be linked to a track.
- **Visuals** — spectrogram and progress bar views, cover-art backdrop, light and dark themes.
- **Languages** — English, Português, Español, Français, Deutsch, Русский, 中文 and 日本語.

## Install

Requires Android 7.0 (API 24) or newer.

1. Download `Fluxos-2.0.0.apk` from the [Releases](https://github.com/SUPERNVX/fluxos_app/releases/latest) page.
2. Open the file on the phone and allow installation from unknown sources if asked.
3. On first launch, grant access to audio files and notifications.

The release APK is signed with the project's release key.

## Privacy

Fluxos works offline. There are no accounts, no ads, no analytics and no telemetry. The library, playlists, favorites, presets and settings stay on the device (IndexedDB and localStorage).

When the device is online, the app loads the Outfit, Inter, Space Mono, Orbitron and Spline Sans fonts from Google Fonts. No other data leaves the device.

## Web / PWA

```bash
npm install
npm run dev     # development server
npm run build   # production build in dist/ (installable PWA)
```

The Android build adds device library scanning and background playback; the web build uses the browser file picker.

## Build from source

Requirements:

- Node.js 20.19+ or 22.12+
- JDK 21
- Android SDK with compileSdk 36 (Android Studio or the command-line tools). Point `ANDROID_HOME` to the SDK or create `android/local.properties` with `sdk.dir=/path/to/Android/Sdk`.

```bash
npm install
npm run build:mobile   # applies the media-session patch, type-checks and builds dist/
npx cap sync android   # copies dist/ and plugins into the Android project
cd android && ./gradlew assembleDebug
```

Other scripts:

```bash
npm run lint           # oxlint
npm test               # vitest
npm run build          # web production build
```

### Media-session patch

The Android media controls depend on `@capgo/capacitor-media-session`. `scripts/patch-media-session.mjs` patches that plugin inside `node_modules` so the first headset press after a pause resumes playback and the published playback state stays in sync. `npm install` restores the original plugin files, so run `npm run patch:mediasession` (or `npm run build:mobile`) after installing dependencies.

### Release APK

Release signing reads `android/keystore.properties`, or `~/.android-keys/fluxos-keystore.properties` if the first file does not exist:

```properties
storeFile=/absolute/path/to/release.jks
storePassword=change-me
keyAlias=release
keyPassword=change-me
```

Without that file, `assembleRelease` produces an unsigned APK.

```bash
cd android && ./gradlew assembleRelease
# android/app/build/outputs/apk/release/app-release.apk
```

## Project structure

```
src/
├── core/            Audio engine and worklet loading
├── mobile/          App UI: pages, components, context, hooks, services, utils
├── utils/effects/   Web Audio effect implementations (reverb, 8D, Broken Mic, ...)
├── i18n/locales/    Eight language files
├── lib/             Small pure helpers with unit tests
└── types/           Shared TypeScript types
scripts/             Media-session patch script
android/             Capacitor Android project
```

## Tech stack

React 19 · TypeScript · Vite · Tailwind CSS · Capacitor 8 · Web Audio API · IndexedDB (`idb`) · i18next · vite-plugin-pwa · Vitest · oxlint

## Android permissions

| Permission | Why |
|---|---|
| `READ_MEDIA_AUDIO`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` | Read the music library from device storage and cache cover art on older Android versions |
| `POST_NOTIFICATIONS` | Show the playback notification on Android 13+ |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `WAKE_LOCK` | Keep playback running with the screen off or the app in the background |
| `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` | Optional prompt to stop the system from killing background playback |
| `INTERNET` | Load web fonts and update the PWA |

## License

MIT — see [LICENSE](LICENSE).

Fonts are served by Google Fonts under the SIL Open Font License. Icons use Material Symbols.
