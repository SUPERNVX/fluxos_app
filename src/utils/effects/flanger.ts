import type { FlangerEffect } from '../../types/audio';
import { createLFO } from './lfo';

// Create flanger effect with consistent interface
export const createFlangerEffect = (
  context: AudioContext | OfflineAudioContext,
  rate: number,
  depth: number,
  feedback: number,
  delayTime: number
): FlangerEffect => {
  const delayNode = context.createDelay(0.02);
  const lfo = createLFO(context, rate);
  const lfoGain = context.createGain();
  const feedbackGain = context.createGain();
  const wetGain = context.createGain();
  const dryGain = context.createGain();
  const outputGain = context.createGain();

  // Flanger settings (shorter delay than chorus)
  delayNode.delayTime.setValueAtTime(delayTime / 1000, context.currentTime);
  lfoGain.gain.setValueAtTime((depth / 100) * (delayTime / 1000), context.currentTime);
  feedbackGain.gain.setValueAtTime(feedback / 100, context.currentTime);
  wetGain.gain.setValueAtTime(0.5, context.currentTime);
  dryGain.gain.setValueAtTime(0.5, context.currentTime);

  // Connect LFO only when enabled to save audio-thread CPU
  let lfoConnected = false;
  lfo.connect(lfoGain);
  lfo.start();

  // Connect feedback (more intense than chorus)
  delayNode.connect(feedbackGain);
  feedbackGain.connect(delayNode);

  // Connect wet/dry
  delayNode.connect(wetGain);
  wetGain.connect(outputGain);
  dryGain.connect(outputGain);

  return {
    input: delayNode,
    output: outputGain,
    dry: dryGain,
    lfo,
    setEnabled: (enabled: boolean) => {
      if (enabled && !lfoConnected) {
        lfoGain.connect(delayNode.delayTime);
        lfoConnected = true;
      } else if (!enabled && lfoConnected) {
        try { lfoGain.disconnect(delayNode.delayTime); } catch { /* ignore */ }
        lfoConnected = false;
      }
    },
    updateRate: (r: number) => lfo.frequency.setValueAtTime(r, context.currentTime),
    updateDepth: (d: number) => {
      const lfoAmount = (d / 100) * (delayTime / 1000);
      lfoGain.gain.linearRampToValueAtTime(lfoAmount, context.currentTime + 0.05);
    },
    updateFeedback: (fb: number) => feedbackGain.gain.setValueAtTime(fb / 100, context.currentTime)
  };
};