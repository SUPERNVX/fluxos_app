import React, { createContext, useContext, useReducer, useCallback, useEffect, useMemo, ReactNode, useRef, useState } from 'react';
import type { AudioState, AudioAction, EffectPreset, EffectSettingsSnapshot } from '../../types/audio';
import { audioReducer, DEFAULT_AUDIO_STATE } from '../hooks/audioReducer';
import { STORAGE_KEYS } from '../constants';

const STORAGE_KEY = STORAGE_KEYS.AUDIO_SETTINGS;

function extractSettingsSnapshot(state: AudioState): EffectSettingsSnapshot {
  const { isPlaying: _p, progress: _pr, currentTime: _ct, duration: _d, ...rest } = state;
  return JSON.parse(JSON.stringify(rest)) as EffectSettingsSnapshot;
}

const BASE_SNAPSHOT: EffectSettingsSnapshot = extractSettingsSnapshot(DEFAULT_AUDIO_STATE);

export const BUILT_IN_PRESETS: EffectPreset[] = [
  {
    id: 'preset_clean',
    name: 'Normal',
    icon: 'equalizer',
    isBuiltIn: true,
    settings: { ...BASE_SNAPSHOT },
  },
  {
    id: 'preset_slowed_reverb',
    name: 'Slowed + Reverb',
    icon: 'auto_awesome',
    isBuiltIn: true,
    settings: {
      ...BASE_SNAPSHOT,
      speed: 0.85,
      reverb: 55,
      reverbType: 'hall',
      bass: 25,
      etherealEcho: true,
      etherealLevels: { default: 0, hall: 100, room: 100, plate: 0 },
    },
  },
  {
    id: 'preset_nightcore',
    name: 'Nightcore',
    icon: 'bolt',
    isBuiltIn: true,
    settings: {
      ...BASE_SNAPSHOT,
      speed: 1.25,
      bass: 20,
      reverb: 15,
      reverbType: 'room',
    },
  },
  {
    id: 'preset_8d_spatial',
    name: '8D Orbit',
    icon: '360',
    isBuiltIn: true,
    settings: {
      ...BASE_SNAPSHOT,
      reverb: 30,
      reverbType: 'hall',
      eightD: {
        enabled: true,
        autoRotate: true,
        rotationSpeed: 0.8,
        manualPosition: 0,
        pattern: 'circle',
      },
    },
  },
  {
    id: 'preset_lofi_muffle',
    name: 'Lo-Fi Room',
    icon: 'nightlight',
    isBuiltIn: true,
    settings: {
      ...BASE_SNAPSHOT,
      speed: 0.95,
      reverb: 35,
      reverbType: 'room',
      spatialAudio: {
        ...BASE_SNAPSHOT.spatialAudio,
        muffle: { enabled: true, intensity: 45 },
      },
    },
  },
  {
    id: 'preset_broken_mic',
    name: 'Broken Mic',
    icon: 'mic_external_on',
    isBuiltIn: true,
    settings: {
      ...BASE_SNAPSHOT,
      distortion: {
        ...BASE_SNAPSHOT.distortion,
        brokenMic: { enabled: true, drive: 72, bass: 78, tone: 45, level: 78 },
      },
    },
  },
  {
    id: 'preset_bass_boost',
    name: 'Bass Boost+',
    icon: 'speaker',
    isBuiltIn: true,
    settings: {
      ...BASE_SNAPSHOT,
      bass: 75,
      reverb: 10,
      reverbType: 'room',
    },
  },
];

interface EffectsContextType {
  audioState: AudioState;
  dispatch: React.Dispatch<AudioAction>;
  presets: EffectPreset[];
  activePresetId: string | null;
  applyPreset: (presetId: string) => void;
  saveCustomPreset: (name: string, icon?: string) => EffectPreset;
  deleteCustomPreset: (presetId: string) => void;
  getTrackPresetId: (trackId: string) => string | null;
  setTrackPreset: (trackId: string, presetId: string | null) => void;
  setSpeed: (value: number) => void;
  setVolume: (value: number) => void;
  setBass: (value: number) => void;
  setReverb: (value: number) => void;
  setReverbType: (value: 'default' | 'hall' | 'room' | 'plate') => void;
  setEtherealEcho: (value: boolean) => void;
  setEtherealLevel: (type: 'default' | 'hall' | 'room' | 'plate', value: number) => void;
  setEtherealPreset: (preset: 'optimized' | 'total') => void;
  setEtherealEcoInBackground: (value: boolean) => void;
  setEightDEnabled: (value: boolean) => void;
  setEightDAutoRotate: (value: boolean) => void;
  setEightDRotationSpeed: (value: number) => void;
  setEightDManualPosition: (value: number) => void;
  setEightDPattern: (value: 'circle' | 'pingpong' | 'figure8' | 'random') => void;
  setFlangerEnabled: (value: boolean) => void;
  setFlangerRate: (value: number) => void;
  setFlangerDepth: (value: number) => void;
  setFlangerFeedback: (value: number) => void;
  setFlangerDelay: (value: number) => void;
  setTremoloEnabled: (value: boolean) => void;
  setTremoloRate: (value: number) => void;
  setTremoloDepth: (value: number) => void;
  setTremoloShape: (value: 'sine' | 'square' | 'triangle' | 'sawtooth') => void;
  setOverdriveEnabled: (value: boolean) => void;
  setOverdriveGain: (value: number) => void;
  setOverdriveTone: (value: number) => void;
  setOverdriveLevel: (value: number) => void;
  setDistortionEnabled: (value: boolean) => void;
  setDistortionAmount: (value: number) => void;
  setDistortionTone: (value: number) => void;
  setDistortionLevel: (value: number) => void;
  setBitcrusherEnabled: (value: boolean) => void;
  setBitcrusherBits: (value: number) => void;
  setBitcrusherSampleRate: (value: number) => void;
  setBrokenMicEnabled: (value: boolean) => void;
  setBrokenMicDrive: (value: number) => void;
  setBrokenMicBass: (value: number) => void;
  setBrokenMicTone: (value: number) => void;
  setBrokenMicLevel: (value: number) => void;
  setBinauralEnabled: (value: boolean) => void;
  setBinauralRoomSize: (value: number) => void;
  setBinauralDamping: (value: number) => void;
  setBinauralWidth: (value: number) => void;
  setMuffleEnabled: (value: boolean) => void;
  setMuffleIntensity: (value: number) => void;
}

const EffectsContext = createContext<EffectsContextType | undefined>(undefined);

function loadInitialAudioState(defaultState: AudioState): AudioState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaultState;
    const s = JSON.parse(saved);
    return {
      ...defaultState,
      speed: s.speed ?? defaultState.speed,
      volume: s.volume ?? defaultState.volume,
      bass: s.bass ?? defaultState.bass,
      reverb: s.reverb ?? defaultState.reverb,
      reverbType: s.reverbType ?? defaultState.reverbType,
      etherealEcho: s.etherealEcho ?? defaultState.etherealEcho,
      etherealLevels: s.etherealLevels
        ? {
            default: s.etherealLevels.default ?? defaultState.etherealLevels.default,
            hall: s.etherealLevels.hall ?? defaultState.etherealLevels.hall,
            room: s.etherealLevels.room ?? defaultState.etherealLevels.room,
            plate: s.etherealLevels.plate ?? defaultState.etherealLevels.plate,
          }
        : defaultState.etherealLevels,
      etherealEcoInBackground: s.etherealEcoInBackground ?? defaultState.etherealEcoInBackground,
      eightD: s.eightD
        ? { ...defaultState.eightD, ...s.eightD }
        : defaultState.eightD,
      modulation: s.modulation
        ? {
            flanger: s.modulation.flanger
              ? { ...defaultState.modulation.flanger, ...s.modulation.flanger }
              : defaultState.modulation.flanger,
            tremolo: s.modulation.tremolo
              ? { ...defaultState.modulation.tremolo, ...s.modulation.tremolo }
              : defaultState.modulation.tremolo,
          }
        : defaultState.modulation,
      distortion: s.distortion
        ? {
            overdrive: s.distortion.overdrive
              ? { ...defaultState.distortion.overdrive, ...s.distortion.overdrive }
              : defaultState.distortion.overdrive,
            distortion: s.distortion.distortion
              ? { ...defaultState.distortion.distortion, ...s.distortion.distortion }
              : defaultState.distortion.distortion,
            bitcrusher: s.distortion.bitcrusher
              ? { ...defaultState.distortion.bitcrusher, ...s.distortion.bitcrusher }
              : defaultState.distortion.bitcrusher,
            brokenMic: s.distortion.brokenMic
              ? { ...defaultState.distortion.brokenMic, ...s.distortion.brokenMic }
              : defaultState.distortion.brokenMic,
          }
        : defaultState.distortion,
      spatialAudio: s.spatialAudio
        ? {
            binaural: s.spatialAudio.binaural
              ? { ...defaultState.spatialAudio.binaural, ...s.spatialAudio.binaural }
              : defaultState.spatialAudio.binaural,
            muffle: s.spatialAudio.muffle
              ? { ...defaultState.spatialAudio.muffle, ...s.spatialAudio.muffle }
              : defaultState.spatialAudio.muffle,
          }
        : defaultState.spatialAudio,
    };
  } catch (e) {
    console.warn('Failed to load saved audio settings:', e);
    return defaultState;
  }
}

export const EffectsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [audioState, dispatch] = useReducer(audioReducer, DEFAULT_AUDIO_STATE, loadInitialAudioState);
  const [customPresets, setCustomPresets] = useState<EffectPreset[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_PRESETS);
      return raw ? (JSON.parse(raw) as EffectPreset[]) : [];
    } catch {
      return [];
    }
  });
  const [activePresetId, setActivePresetId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.ACTIVE_PRESET_ID) || 'preset_clean';
    } catch {
      return 'preset_clean';
    }
  });
  const [trackPresets, setTrackPresets] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.TRACK_PRESETS);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  const presets = useMemo(() => [...BUILT_IN_PRESETS, ...customPresets], [customPresets]);
  const presetsRef = useRef(presets);
  presetsRef.current = presets;
  const audioStateRef = useRef(audioState);
  audioStateRef.current = audioState;

  const isFirstRenderRef = useRef(true);

  const applyPreset = useCallback((presetId: string) => {
    const target = presetsRef.current.find((p) => p.id === presetId);
    if (!target) return;
    const mergedSettings = loadInitialAudioState({ ...DEFAULT_AUDIO_STATE, ...target.settings });
    dispatch({ type: 'APPLY_PRESET', settings: extractSettingsSnapshot(mergedSettings) });
    setActivePresetId(presetId);
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_PRESET_ID, presetId);
    } catch {
      // ignore
    }
  }, []);

  const saveCustomPreset = useCallback((name: string, icon: string = 'tune'): EffectPreset => {
    const newPreset: EffectPreset = {
      id: `custom_${Date.now()}`,
      name: name.trim(),
      icon,
      isBuiltIn: false,
      settings: extractSettingsSnapshot(audioStateRef.current),
    };
    setCustomPresets((prev) => {
      const next = [...prev, newPreset];
      try {
        localStorage.setItem(STORAGE_KEYS.CUSTOM_PRESETS, JSON.stringify(next));
        localStorage.setItem(STORAGE_KEYS.ACTIVE_PRESET_ID, newPreset.id);
      } catch {
        // ignore
      }
      return next;
    });
    setActivePresetId(newPreset.id);
    return newPreset;
  }, []);

  const deleteCustomPreset = useCallback((presetId: string) => {
    setCustomPresets((prev) => {
      const next = prev.filter((p) => p.id !== presetId);
      try {
        localStorage.setItem(STORAGE_KEYS.CUSTOM_PRESETS, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setActivePresetId((curr) => (curr === presetId ? null : curr));
    setTrackPresets((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const [k, v] of Object.entries(next)) {
        if (v === presetId) {
          delete next[k];
          changed = true;
        }
      }
      if (changed) {
        try {
          localStorage.setItem(STORAGE_KEYS.TRACK_PRESETS, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const getTrackPresetId = useCallback((trackId: string): string | null => {
    return trackPresets[trackId] ?? null;
  }, [trackPresets]);

  const setTrackPreset = useCallback((trackId: string, presetId: string | null) => {
    setTrackPresets((prev) => {
      const next = { ...prev };
      if (presetId) {
        next[trackId] = presetId;
      } else {
        delete next[trackId];
      }
      try {
        localStorage.setItem(STORAGE_KEYS.TRACK_PRESETS, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Save settings when they change (debounced, skipping initial mount)
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { isPlaying: _isPlaying, progress: _progress, currentTime: _currentTime, duration: _duration, ...settingsToSave } = audioState;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settingsToSave));
      } catch (e) {
        console.warn('Failed to save audio settings:', e);
      }
    }, 500);
    return () => { if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current); };
  }, [audioState]);

  // Typed setters (dispatch wrappers for consumer convenience)
  const setSpeed = useCallback((v: number) => dispatch({ type: 'SET_SPEED', value: v }), []);
  const setVolume = useCallback((v: number) => dispatch({ type: 'SET_VOLUME', value: v }), []);
  const setBass = useCallback((v: number) => dispatch({ type: 'SET_BASS', value: v }), []);
  const setReverb = useCallback((v: number) => dispatch({ type: 'SET_REVERB', value: v }), []);
  const setReverbType = useCallback((v: 'default' | 'hall' | 'room' | 'plate') => dispatch({ type: 'SET_REVERB_TYPE', value: v }), []);
  const setEtherealEcho = useCallback((v: boolean) => dispatch({ type: 'SET_ETHEREAL_ECHO', value: v }), []);
  const setEtherealLevel = useCallback((t: 'default' | 'hall' | 'room' | 'plate', v: number) => dispatch({ type: 'SET_ETHEREAL_LEVEL', reverbType: t, value: v }), []);
  const setEtherealPreset = useCallback((p: 'optimized' | 'total') => dispatch({ type: 'SET_ETHEREAL_PRESET', preset: p }), []);
  const setEtherealEcoInBackground = useCallback((v: boolean) => dispatch({ type: 'SET_ETHEREAL_ECO_IN_BACKGROUND', value: v }), []);
  const setEightDEnabled = useCallback((v: boolean) => dispatch({ type: 'SET_EIGHT_D_ENABLED', value: v }), []);
  const setEightDAutoRotate = useCallback((v: boolean) => dispatch({ type: 'SET_EIGHT_D_AUTO_ROTATE', value: v }), []);
  const setEightDRotationSpeed = useCallback((v: number) => dispatch({ type: 'SET_EIGHT_D_ROTATION_SPEED', value: v }), []);
  const setEightDManualPosition = useCallback((v: number) => dispatch({ type: 'SET_EIGHT_D_MANUAL_POSITION', value: v }), []);
  const setEightDPattern = useCallback((v: 'circle' | 'pingpong' | 'figure8' | 'random') => dispatch({ type: 'SET_EIGHT_D_PATTERN', value: v }), []);
  const setFlangerEnabled = useCallback((v: boolean) => dispatch({ type: 'SET_FLANGER_ENABLED', value: v }), []);
  const setFlangerRate = useCallback((v: number) => dispatch({ type: 'SET_FLANGER_RATE', value: v }), []);
  const setFlangerDepth = useCallback((v: number) => dispatch({ type: 'SET_FLANGER_DEPTH', value: v }), []);
  const setFlangerFeedback = useCallback((v: number) => dispatch({ type: 'SET_FLANGER_FEEDBACK', value: v }), []);
  const setFlangerDelay = useCallback((v: number) => dispatch({ type: 'SET_FLANGER_DELAY', value: v }), []);
  const setTremoloEnabled = useCallback((v: boolean) => dispatch({ type: 'SET_TREMOLO_ENABLED', value: v }), []);
  const setTremoloRate = useCallback((v: number) => dispatch({ type: 'SET_TREMOLO_RATE', value: v }), []);
  const setTremoloDepth = useCallback((v: number) => dispatch({ type: 'SET_TREMOLO_DEPTH', value: v }), []);
  const setTremoloShape = useCallback((v: 'sine' | 'square' | 'triangle' | 'sawtooth') => dispatch({ type: 'SET_TREMOLO_SHAPE', value: v }), []);
  const setOverdriveEnabled = useCallback((v: boolean) => dispatch({ type: 'SET_OVERDRIVE_ENABLED', value: v }), []);
  const setOverdriveGain = useCallback((v: number) => dispatch({ type: 'SET_OVERDRIVE_GAIN', value: v }), []);
  const setOverdriveTone = useCallback((v: number) => dispatch({ type: 'SET_OVERDRIVE_TONE', value: v }), []);
  const setOverdriveLevel = useCallback((v: number) => dispatch({ type: 'SET_OVERDRIVE_LEVEL', value: v }), []);
  const setDistortionEnabled = useCallback((v: boolean) => dispatch({ type: 'SET_DISTORTION_ENABLED', value: v }), []);
  const setDistortionAmount = useCallback((v: number) => dispatch({ type: 'SET_DISTORTION_AMOUNT', value: v }), []);
  const setDistortionTone = useCallback((v: number) => dispatch({ type: 'SET_DISTORTION_TONE', value: v }), []);
  const setDistortionLevel = useCallback((v: number) => dispatch({ type: 'SET_DISTORTION_LEVEL', value: v }), []);
  const setBitcrusherEnabled = useCallback((v: boolean) => dispatch({ type: 'SET_BITCRUSHER_ENABLED', value: v }), []);
  const setBitcrusherBits = useCallback((v: number) => dispatch({ type: 'SET_BITCRUSHER_BITS', value: v }), []);
  const setBitcrusherSampleRate = useCallback((v: number) => dispatch({ type: 'SET_BITCRUSHER_SAMPLE_RATE', value: v }), []);
  const setBrokenMicEnabled = useCallback((v: boolean) => dispatch({ type: 'SET_BROKEN_MIC_ENABLED', value: v }), []);
  const setBrokenMicDrive = useCallback((v: number) => dispatch({ type: 'SET_BROKEN_MIC_DRIVE', value: v }), []);
  const setBrokenMicBass = useCallback((v: number) => dispatch({ type: 'SET_BROKEN_MIC_BASS', value: v }), []);
  const setBrokenMicTone = useCallback((v: number) => dispatch({ type: 'SET_BROKEN_MIC_TONE', value: v }), []);
  const setBrokenMicLevel = useCallback((v: number) => dispatch({ type: 'SET_BROKEN_MIC_LEVEL', value: v }), []);
  const setBinauralEnabled = useCallback((v: boolean) => dispatch({ type: 'SET_BINAURAL_ENABLED', value: v }), []);
  const setBinauralRoomSize = useCallback((v: number) => dispatch({ type: 'SET_BINAURAL_ROOM_SIZE', value: v }), []);
  const setBinauralDamping = useCallback((v: number) => dispatch({ type: 'SET_BINAURAL_DAMPING', value: v }), []);
  const setBinauralWidth = useCallback((v: number) => dispatch({ type: 'SET_BINAURAL_WIDTH', value: v }), []);
  const setMuffleEnabled = useCallback((v: boolean) => dispatch({ type: 'SET_MUFFLE_ENABLED', value: v }), []);
  const setMuffleIntensity = useCallback((v: number) => dispatch({ type: 'SET_MUFFLE_INTENSITY', value: v }), []);

  // Memoized: all setters are stable (useCallback []), so consumers that only
  // call setters don't re-render on every audioState change (e.g. slider drags).
  const contextValue: EffectsContextType = useMemo(() => ({
    audioState,
    dispatch,
    presets,
    activePresetId,
    applyPreset,
    saveCustomPreset,
    deleteCustomPreset,
    getTrackPresetId,
    setTrackPreset,
    setSpeed, setVolume, setBass,
    setReverb, setReverbType, setEtherealEcho, setEtherealLevel, setEtherealPreset, setEtherealEcoInBackground,
    setEightDEnabled, setEightDAutoRotate, setEightDRotationSpeed, setEightDManualPosition, setEightDPattern,
    setFlangerEnabled, setFlangerRate, setFlangerDepth, setFlangerFeedback, setFlangerDelay,
    setTremoloEnabled, setTremoloRate, setTremoloDepth, setTremoloShape,
    setOverdriveEnabled, setOverdriveGain, setOverdriveTone, setOverdriveLevel,
    setDistortionEnabled, setDistortionAmount, setDistortionTone, setDistortionLevel,
    setBitcrusherEnabled, setBitcrusherBits, setBitcrusherSampleRate,
    setBrokenMicEnabled, setBrokenMicDrive, setBrokenMicBass, setBrokenMicTone, setBrokenMicLevel,
    setBinauralEnabled, setBinauralRoomSize, setBinauralDamping, setBinauralWidth,
    setMuffleEnabled, setMuffleIntensity,
  }), [audioState, dispatch, presets, activePresetId, applyPreset, saveCustomPreset, deleteCustomPreset, getTrackPresetId, setTrackPreset,
    setSpeed, setVolume, setBass,
    setReverb, setReverbType, setEtherealEcho, setEtherealLevel, setEtherealPreset, setEtherealEcoInBackground,
    setEightDEnabled, setEightDAutoRotate, setEightDRotationSpeed, setEightDManualPosition, setEightDPattern,
    setFlangerEnabled, setFlangerRate, setFlangerDepth, setFlangerFeedback, setFlangerDelay,
    setTremoloEnabled, setTremoloRate, setTremoloDepth, setTremoloShape,
    setOverdriveEnabled, setOverdriveGain, setOverdriveTone, setOverdriveLevel,
    setDistortionEnabled, setDistortionAmount, setDistortionTone, setDistortionLevel,
    setBitcrusherEnabled, setBitcrusherBits, setBitcrusherSampleRate,
    setBrokenMicEnabled, setBrokenMicDrive, setBrokenMicBass, setBrokenMicTone, setBrokenMicLevel,
    setBinauralEnabled, setBinauralRoomSize, setBinauralDamping, setBinauralWidth,
    setMuffleEnabled, setMuffleIntensity]);

  return (
    <EffectsContext.Provider value={contextValue}>
      {children}
    </EffectsContext.Provider>
  );
};

export const useEffects = (): EffectsContextType => {
  const context = useContext(EffectsContext);
  if (!context) {
    throw new Error('useEffects must be used within an EffectsProvider');
  }
  return context;
};
