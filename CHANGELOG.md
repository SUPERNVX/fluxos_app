# Changelog

All notable changes to Fluxos are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2026-12-31

First public release: Android app and installable PWA with a local music library, background playback and real-time audio effects. See the [README](README.md) for the full feature list.

### Fixed

- The first headset button press after a pause now resumes playback. The published playback state is updated before pausing, and a short pause→play rescue (10 s window) covers stale state from the media session.
- Playback starts the audio element before resuming the audio context, so WebView autoplay rules do not swallow the resume.
