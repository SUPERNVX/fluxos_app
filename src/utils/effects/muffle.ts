// Create muffle effect (muffled sound)
import { AUDIO_CONFIG } from '../../constants/audioConfig';

export const createMuffleEffect = (context: AudioContext | OfflineAudioContext, intensity: number) => {
  const muffleFilter = context.createBiquadFilter();
  muffleFilter.type = 'lowpass';

  // Intensity (0-100) controls the cutoff frequency.
  // The curve was adjusted to be more noticeable.
  const maxFreq = AUDIO_CONFIG.MUFFLE_MAX_FREQUENCY; // Start cutting earlier
  const minFreq = AUDIO_CONFIG.MUFFLE_MIN_FREQUENCY; // Deeper final cutoff
  const frequency = maxFreq - (intensity / 100) * (maxFreq - minFreq);

  muffleFilter.frequency.setValueAtTime(frequency, context.currentTime);
  muffleFilter.Q.setValueAtTime(1.2, context.currentTime); // Slightly increased Q for a more characteristic sound

  return muffleFilter;
};
