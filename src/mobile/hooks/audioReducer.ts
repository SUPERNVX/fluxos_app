import type { AudioState, AudioAction } from '../../types/audio';

export const DEFAULT_AUDIO_STATE: AudioState = {
  isPlaying: false,
  progress: 0,
  currentTime: 0,
  duration: 0,
  speed: 1.0,
  reverb: 0,
  reverbType: 'default',
  volume: 100,
  bass: 0,
  etherealEcho: false,
  etherealLevels: { default: 0, hall: 100, room: 100, plate: 0 },
  etherealEcoInBackground: false,
  eightD: {
    enabled: false,
    autoRotate: true,
    rotationSpeed: 1.0,
    manualPosition: 0,
    pattern: 'circle',
  },
  modulation: {
    flanger: { enabled: false, rate: 0.5, depth: 50, feedback: 50, delay: 5 },
    tremolo: { enabled: false, rate: 5, depth: 50, shape: 'sine' },
  },
  distortion: {
    overdrive: { enabled: false, gain: 50, tone: 50, level: 50 },
    distortion: { enabled: false, amount: 50, tone: 50, level: 50 },
    bitcrusher: { enabled: false, bits: 16, sampleRate: 44100 },
    brokenMic: { enabled: false, drive: 60, bass: 70, tone: 45, level: 70 },
  },
  spatialAudio: {
    binaural: { enabled: false, roomSize: 50, damping: 50, width: 50 },
    muffle: { enabled: false, intensity: 50 },
  },
};

const DEFAULT_MODULATION = DEFAULT_AUDIO_STATE.modulation;
const DEFAULT_DISTORTION = DEFAULT_AUDIO_STATE.distortion;
const DEFAULT_SPATIAL = DEFAULT_AUDIO_STATE.spatialAudio;

export function audioReducer(state: AudioState, action: AudioAction): AudioState {
  switch (action.type) {
    // Basic controls
    case 'SET_SPEED':
      return { ...state, speed: action.value };
    case 'SET_VOLUME':
      return { ...state, volume: action.value };
    case 'SET_BASS':
      return { ...state, bass: action.value };

    // Reverb
    case 'SET_REVERB':
      return { ...state, reverb: action.value };
    case 'SET_REVERB_TYPE':
      return { ...state, reverbType: action.value };
    case 'SET_ETHEREAL_ECHO':
      return { ...state, etherealEcho: action.value };
    case 'SET_ETHEREAL_LEVEL':
      return { ...state, etherealLevels: { ...state.etherealLevels, [action.reverbType]: action.value } };
    case 'SET_ETHEREAL_PRESET':
      return {
        ...state,
        etherealLevels:
          action.preset === 'optimized'
            ? { default: 0, hall: 100, room: 100, plate: 0 }
            : { default: 100, hall: 100, room: 100, plate: 100 },
      };
    case 'SET_ETHEREAL_ECO_IN_BACKGROUND':
      return { ...state, etherealEcoInBackground: action.value };

    // 8D Audio
    case 'SET_EIGHT_D_ENABLED':
      return { ...state, eightD: { ...state.eightD, enabled: action.value } };
    case 'SET_EIGHT_D_AUTO_ROTATE':
      return { ...state, eightD: { ...state.eightD, autoRotate: action.value } };
    case 'SET_EIGHT_D_ROTATION_SPEED':
      return { ...state, eightD: { ...state.eightD, rotationSpeed: action.value } };
    case 'SET_EIGHT_D_MANUAL_POSITION':
      return { ...state, eightD: { ...state.eightD, manualPosition: action.value } };
    case 'SET_EIGHT_D_PATTERN':
      return { ...state, eightD: { ...state.eightD, pattern: action.value } };

    // Flanger
    case 'SET_FLANGER_ENABLED':
      return { ...state, modulation: { ...state.modulation, flanger: { ...state.modulation.flanger, enabled: action.value } } };
    case 'SET_FLANGER_RATE':
      return { ...state, modulation: { ...state.modulation, flanger: { ...state.modulation.flanger, rate: action.value } } };
    case 'SET_FLANGER_DEPTH':
      return { ...state, modulation: { ...state.modulation, flanger: { ...state.modulation.flanger, depth: action.value } } };
    case 'SET_FLANGER_FEEDBACK':
      return { ...state, modulation: { ...state.modulation, flanger: { ...state.modulation.flanger, feedback: action.value } } };
    case 'SET_FLANGER_DELAY':
      return { ...state, modulation: { ...state.modulation, flanger: { ...state.modulation.flanger, delay: action.value } } };

    // Tremolo
    case 'SET_TREMOLO_ENABLED':
      return { ...state, modulation: { ...state.modulation, tremolo: { ...state.modulation.tremolo, enabled: action.value } } };
    case 'SET_TREMOLO_RATE':
      return { ...state, modulation: { ...state.modulation, tremolo: { ...state.modulation.tremolo, rate: action.value } } };
    case 'SET_TREMOLO_DEPTH':
      return { ...state, modulation: { ...state.modulation, tremolo: { ...state.modulation.tremolo, depth: action.value } } };
    case 'SET_TREMOLO_SHAPE':
      return { ...state, modulation: { ...state.modulation, tremolo: { ...state.modulation.tremolo, shape: action.value } } };

    // Overdrive
    case 'SET_OVERDRIVE_ENABLED':
      return { ...state, distortion: { ...state.distortion, overdrive: { ...state.distortion.overdrive, enabled: action.value } } };
    case 'SET_OVERDRIVE_GAIN':
      return { ...state, distortion: { ...state.distortion, overdrive: { ...state.distortion.overdrive, gain: action.value } } };
    case 'SET_OVERDRIVE_TONE':
      return { ...state, distortion: { ...state.distortion, overdrive: { ...state.distortion.overdrive, tone: action.value } } };
    case 'SET_OVERDRIVE_LEVEL':
      return { ...state, distortion: { ...state.distortion, overdrive: { ...state.distortion.overdrive, level: action.value } } };

    // Distortion
    case 'SET_DISTORTION_ENABLED':
      return { ...state, distortion: { ...state.distortion, distortion: { ...state.distortion.distortion, enabled: action.value } } };
    case 'SET_DISTORTION_AMOUNT':
      return { ...state, distortion: { ...state.distortion, distortion: { ...state.distortion.distortion, amount: action.value } } };
    case 'SET_DISTORTION_TONE':
      return { ...state, distortion: { ...state.distortion, distortion: { ...state.distortion.distortion, tone: action.value } } };
    case 'SET_DISTORTION_LEVEL':
      return { ...state, distortion: { ...state.distortion, distortion: { ...state.distortion.distortion, level: action.value } } };

    // Bitcrusher
    case 'SET_BITCRUSHER_ENABLED':
      return { ...state, distortion: { ...state.distortion, bitcrusher: { ...state.distortion.bitcrusher, enabled: action.value } } };
    case 'SET_BITCRUSHER_BITS':
      return { ...state, distortion: { ...state.distortion, bitcrusher: { ...state.distortion.bitcrusher, bits: action.value } } };
    case 'SET_BITCRUSHER_SAMPLE_RATE':
      return { ...state, distortion: { ...state.distortion, bitcrusher: { ...state.distortion.bitcrusher, sampleRate: action.value } } };

    // Broken Mic
    case 'SET_BROKEN_MIC_ENABLED':
      return { ...state, distortion: { ...state.distortion, brokenMic: { ...state.distortion.brokenMic, enabled: action.value } } };
    case 'SET_BROKEN_MIC_DRIVE':
      return { ...state, distortion: { ...state.distortion, brokenMic: { ...state.distortion.brokenMic, drive: action.value } } };
    case 'SET_BROKEN_MIC_BASS':
      return { ...state, distortion: { ...state.distortion, brokenMic: { ...state.distortion.brokenMic, bass: action.value } } };
    case 'SET_BROKEN_MIC_TONE':
      return { ...state, distortion: { ...state.distortion, brokenMic: { ...state.distortion.brokenMic, tone: action.value } } };
    case 'SET_BROKEN_MIC_LEVEL':
      return { ...state, distortion: { ...state.distortion, brokenMic: { ...state.distortion.brokenMic, level: action.value } } };

    // Binaural
    case 'SET_BINAURAL_ENABLED':
      return { ...state, spatialAudio: { ...state.spatialAudio, binaural: { ...state.spatialAudio.binaural, enabled: action.value } } };
    case 'SET_BINAURAL_ROOM_SIZE':
      return { ...state, spatialAudio: { ...state.spatialAudio, binaural: { ...state.spatialAudio.binaural, roomSize: action.value } } };
    case 'SET_BINAURAL_DAMPING':
      return { ...state, spatialAudio: { ...state.spatialAudio, binaural: { ...state.spatialAudio.binaural, damping: action.value } } };
    case 'SET_BINAURAL_WIDTH':
      return { ...state, spatialAudio: { ...state.spatialAudio, binaural: { ...state.spatialAudio.binaural, width: action.value } } };

    // Muffle
    case 'SET_MUFFLE_ENABLED':
      return { ...state, spatialAudio: { ...state.spatialAudio, muffle: { ...state.spatialAudio.muffle, enabled: action.value } } };
    case 'SET_MUFFLE_INTENSITY':
      return { ...state, spatialAudio: { ...state.spatialAudio, muffle: { ...state.spatialAudio.muffle, intensity: action.value } } };

    // Resets (share references into DEFAULT_AUDIO_STATE's nested objects —
    // safe because this reducer never mutates its inputs)
    case 'RESET_MUFFLE_EFFECTS':
      return { ...state, spatialAudio: { ...state.spatialAudio, muffle: DEFAULT_SPATIAL.muffle } };
    case 'RESET_MODULATION_EFFECTS':
      return { ...state, modulation: DEFAULT_MODULATION };
    case 'RESET_DISTORTION_EFFECTS':
      return { ...state, distortion: DEFAULT_DISTORTION };
    case 'RESET_SPATIAL_AUDIO_EFFECTS':
      return { ...state, spatialAudio: DEFAULT_SPATIAL };
    case 'APPLY_PRESET':
      return {
        ...state,
        ...action.settings,
      };
    case 'RESET':
      return { ...DEFAULT_AUDIO_STATE, isPlaying: state.isPlaying, currentTime: state.currentTime, progress: state.progress, duration: state.duration };

    default:
      return state;
  }
}
