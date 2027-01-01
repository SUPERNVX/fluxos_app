// --- AUDIO PLAYER CONFIGURATION --- //
export const AUDIO_CONFIG = {
  // Visualizer settings
  WAVEFORM_SAMPLES: 200,

  // Playback defaults
  DEFAULT_SPEED: 1.0,
  MIN_SPEED: 0.5,
  MAX_SPEED: 2.0,
  SPEED_STEP: 0.05,

  DEFAULT_VOLUME: 100,
  DEFAULT_REVERB: 0,
  DEFAULT_BASS: 0,

  // Audio processing
  BASS_BOOST_FREQUENCY: 250, // Hz
  BASS_BOOST_MAX_GAIN: 20, // dB

  // Muffle filter sweep range (Hz) — intensity maps min..max
  MUFFLE_MAX_FREQUENCY: 12000, // Start cutting earlier
  MUFFLE_MIN_FREQUENCY: 400, // Deeper final cutoff

  // Saturation/overdrive/distortion tone band (Hz), tone % maps across it
  TONE_MIN_FREQUENCY: 1000,
  TONE_FREQUENCY_SPAN: 4000,

  // Spatial audio
  EIGHT_D_ROTATION_SPEED: 0.2, // Rotations per second (changed from 0.5 to 0.2)
} as const;

// --- DEFAULT EFFECT VALUES --- //
// Single source of truth for effect defaults is DEFAULT_AUDIO_STATE in
// src/mobile/hooks/audioReducer.ts (the live state used by RESET actions).
// The constants below mirror those numbers for the engine's initial seed —
// keep them in sync when editing the reducer.
export const DEFAULT_MODULATION = {
  flanger: {
    enabled: false,
    rate: 0.5, // Hz
    depth: 50, // %
    feedback: 50, // %
    delay: 5, // ms
  },
  tremolo: {
    enabled: false,
    rate: 5, // Hz
    depth: 50, // %
    shape: 'sine' as const,
  },
} as const;

// Default effect values for distortion
export const DEFAULT_DISTORTION = {
  overdrive: {
    enabled: false,
    gain: 50, // %
    tone: 50, // %
    level: 50, // %
  },
  distortion: {
    enabled: false,
    amount: 50, // %
    tone: 50, // %
    level: 50, // %
  },
  bitcrusher: {
    enabled: false,
    bits: 16, // bits
    sampleRate: 44100, // Hz
  },
  brokenMic: {
    enabled: false,
    drive: 60, // %
    bass: 70, // %
    tone: 45, // %
    level: 70, // %
  },
} as const;

// Broken mic chain range (see src/utils/effects/brokenMic.ts)
export const BROKEN_MIC = {
  DRIVE_MAX: 26,
  BASS_SHELF_FREQUENCY: 180, // Hz
  BASS_SHELF_MAX_GAIN: 18, // dB
  TONE_MIN_FREQUENCY: 1200, // Hz
  TONE_FREQUENCY_SPAN: 4800, // Hz
  MAX_OUTPUT_GAIN: 1.0,
} as const;

// Default values for spatial audio
export const DEFAULT_SPATIAL_AUDIO = {
  binaural: {
    enabled: false,
    roomSize: 50, // %
    damping: 50, // %
    width: 50, // %
  },
  muffle: {
    enabled: false,
    intensity: 0, // %
  },
} as const;
