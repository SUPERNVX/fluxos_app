/**
 * AudioWorklet processor for bitcrushing effect.
 * Handles sample-rate reduction (sample-and-hold) and bit-depth quantization.
 * Each channel maintains independent state to avoid stereo phase mismatch.
 */
class BitCrusherProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._counters = new Map();
    this._heldValues = new Map();
  }

  static get parameterDescriptors() {
    return [
      { name: 'bitDepth', defaultValue: 16, minValue: 1, maxValue: 16, automationRate: 'a-rate' },
      { name: 'sampleRate', defaultValue: 44100, minValue: 100, maxValue: 44100, automationRate: 'a-rate' },
    ];
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];

    if (!input || !input.length) return true;

    const numChannels = input.length;

    for (let channel = 0; channel < numChannels; channel++) {
      const inputData = input[channel];
      const outputData = output[channel];

      if (!this._counters.has(channel)) {
        this._counters.set(channel, 0);
        this._heldValues.set(channel, 0);
      }

      let counter = this._counters.get(channel);
      let heldValue = this._heldValues.get(channel);

      const bitDepths = parameters.bitDepth;
      const sampleRates = parameters.sampleRate;

      for (let i = 0; i < outputData.length; i++) {
        // a-rate params: one value per sample (or constant if length === 1)
        const bits = bitDepths.length > 1 ? bitDepths[i] : bitDepths[0];
        const sr = sampleRates.length > 1 ? sampleRates[i] : sampleRates[0];

        counter++;

        // Sample-and-hold downsampling
        const ratio = sampleRate / sr;
        if (counter >= ratio) {
          heldValue = inputData[i];
          counter = 0;
        }

        // Bit-depth quantization
        const step = Math.pow(2, bits) - 1;
        outputData[i] = Math.round(heldValue * step) / step;
      }

      this._counters.set(channel, counter);
      this._heldValues.set(channel, heldValue);
    }

    return true;
  }
}

registerProcessor('bitcrusher-processor', BitCrusherProcessor);
