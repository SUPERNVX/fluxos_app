import type { DistortionEffect } from '../../types/audio';
import { AUDIO_CONFIG } from '../../constants/audioConfig';

export type ClippingMode = 'soft' | 'hard';

const makeClippingCurve = (mode: ClippingMode, amount: number, samples: number = 4096): Float32Array<ArrayBuffer> => {
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;

  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    if (mode === 'soft') {
      // Soft clipping (tube/amp overdrive)
      curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
    } else {
      // Hard clipping (aggressive digital distortion)
      curve[i] = Math.sign(x) * (1 - Math.exp(-Math.abs(x * amount)));
    }
  }
  return curve;
};

export const createSaturationEffect = (
  context: AudioContext | OfflineAudioContext,
  mode: ClippingMode,
  amount: number,
  tone: number,
  level: number,
): DistortionEffect => {
  const waveshaper = context.createWaveShaper();
  const inputGain = context.createGain();
  const toneFilter = context.createBiquadFilter();
  const levelGain = context.createGain();
  const outputGain = context.createGain();

  let currentAmount = amount;

  inputGain.gain.setValueAtTime(1 + amount / 100, context.currentTime);
  toneFilter.type = 'lowpass';
  toneFilter.frequency.setValueAtTime(
    AUDIO_CONFIG.TONE_MIN_FREQUENCY + (tone / 100) * AUDIO_CONFIG.TONE_FREQUENCY_SPAN,
    context.currentTime,
  );
  levelGain.gain.setValueAtTime(level / 100, context.currentTime);

  waveshaper.curve = makeClippingCurve(mode, amount);
  waveshaper.oversample = '4x';

  inputGain.connect(waveshaper);
  waveshaper.connect(toneFilter);
  toneFilter.connect(levelGain);
  levelGain.connect(outputGain);

  return {
    input: inputGain,
    output: outputGain,
    toneFilter,
    levelGain,
    updateAmount: (newAmount: number) => {
      if (newAmount === currentAmount) return;
      currentAmount = newAmount;
      waveshaper.curve = makeClippingCurve(mode, newAmount);
      inputGain.gain.setValueAtTime(1 + newAmount / 100, context.currentTime);
    },
  };
};
