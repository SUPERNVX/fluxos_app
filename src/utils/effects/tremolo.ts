import type { TremoloEffect } from '../../types/audio';
import { createLFO } from './lfo';

// Create tremolo effect with consistent interface
export const createTremoloEffect = (
  context: AudioContext | OfflineAudioContext,
  rate: number,
  depth: number,
  shape: OscillatorType
): TremoloEffect => {
  const lfo = createLFO(context, rate, shape);
  const lfoGain = context.createGain();
  const outputGain = context.createGain();

  // Configuration
  lfoGain.gain.setValueAtTime(depth / 200, context.currentTime);

  // Connect LFO only when enabled to save audio-thread CPU
  let lfoConnected = false;
  lfo.connect(lfoGain);
  lfo.start();

  return {
    input: outputGain,
    output: outputGain,
    lfo,
    setEnabled: (enabled: boolean) => {
      if (enabled && !lfoConnected) {
        lfoGain.connect(outputGain.gain);
        lfoConnected = true;
      } else if (!enabled && lfoConnected) {
        try { lfoGain.disconnect(outputGain.gain); } catch { /* ignore */ }
        lfoConnected = false;
      }
    },
    updateRate: (r: number) => lfo.frequency.setValueAtTime(r, context.currentTime),
    updateDepth: (d: number) => {
      lfoGain.gain.linearRampToValueAtTime(d / 200, context.currentTime + 0.05);
    },
    updateShape: (s: OscillatorType) => {
      lfo.type = s;
    }
  };
};