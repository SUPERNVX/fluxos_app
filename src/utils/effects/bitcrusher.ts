import type { BitCrusherEffect } from '../../types/audio';
import type { AudioWorkletService } from '../../core/AudioWorkletService';

const BITCRUSHER_WORKLET_NAME = 'bitcrusher-processor';

/**
 * Creates a bitcrusher effect with sample-rate reduction and bit-depth quantization.
 * Uses AudioWorkletNode when available (live context), ScriptProcessorNode as fallback (offline).
 * Both paths use per-channel counters to avoid stereo phase mismatch.
 */
export const createBitCrusher = (
  context: AudioContext | OfflineAudioContext,
  bits: number,
  sampleRate: number,
  workletService?: AudioWorkletService | null,
): BitCrusherEffect => {
  const inputGain = context.createGain();
  const outputGain = context.createGain();
  const waveshaper = context.createWaveShaper();

  let currentBits = bits;

  // Bit-depth quantization curve (shared by both paths)
  const createBitcrushCurve = (b: number, samples: number = 4096) => {
    const curve = new Float32Array(samples);
    const step = Math.pow(2, b) - 1;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.round(x * step) / step;
    }
    return curve;
  };

  waveshaper.curve = createBitcrushCurve(bits);

  // ─── Worklet Path ─────────────────────────────────────────────
  if (workletService?.ready && context instanceof AudioContext) {
    const workletNode = workletService.createNode(BITCRUSHER_WORKLET_NAME, {
      parameterData: { bitDepth: bits, sampleRate: sampleRate },
    });

    if (workletNode) {
      // Set initial param values
      workletNode.parameters.get('bitDepth')?.setValueAtTime(bits, context.currentTime);
      workletNode.parameters.get('sampleRate')?.setValueAtTime(sampleRate, context.currentTime);

      inputGain.connect(workletNode);
      workletNode.connect(waveshaper);
      waveshaper.connect(outputGain);

      return {
        input: inputGain,
        output: outputGain,
        updateBits: (b: number) => {
          workletNode.parameters.get('bitDepth')?.setValueAtTime(b, context.currentTime);
          if (b !== currentBits) {
            currentBits = b;
            waveshaper.curve = createBitcrushCurve(b);
          }
        },
        updateSampleRate: (sr: number) => {
          workletNode.parameters.get('sampleRate')?.setValueAtTime(sr, context.currentTime);
        },
      };
    }
  }

  // ─── ScriptProcessor Fallback (offline + worklet unavailable) ──
  let currentSampleRate = sampleRate;

  // Per-channel state (fixes shared-counter stereo bug)
  const counters: number[] = [];
  const heldValues: number[] = [];

  const processor = context.createScriptProcessor(4096, 2, 2);

  processor.onaudioprocess = (event) => {
    const inputBuf = event.inputBuffer;
    const outputBuf = event.outputBuffer;
    const numChannels = outputBuf.numberOfChannels;

    // Ensure per-channel arrays are sized correctly
    while (counters.length < numChannels) { counters.push(0); heldValues.push(0); }

    for (let ch = 0; ch < numChannels; ch++) {
      const inputData = inputBuf.getChannelData(ch);
      const outputData = outputBuf.getChannelData(ch);
      const ratio = context.sampleRate / currentSampleRate;

      for (let i = 0; i < outputData.length; i++) {
        counters[ch]++;
        if (counters[ch] >= ratio) {
          heldValues[ch] = inputData[i];
          counters[ch] = 0;
        }
        outputData[i] = heldValues[ch];
      }
    }
  };

  inputGain.connect(processor);
  processor.connect(waveshaper);
  waveshaper.connect(outputGain);

  return {
    input: inputGain,
    output: outputGain,
    updateBits: (b: number) => {
      if (b !== currentBits) {
        currentBits = b;
        waveshaper.curve = createBitcrushCurve(b);
      }
    },
    updateSampleRate: (sr: number) => {
      currentSampleRate = sr;
    },
  };
};
