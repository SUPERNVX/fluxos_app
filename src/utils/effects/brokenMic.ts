import type { BrokenMicEffect } from '../../types/audio';
import { BROKEN_MIC } from '../../constants/audioConfig';

// "Broken mic" chain: bass shelf (boomy proximity) -> drive -> hard clipping
// (blown capsule) -> low-pass (small speaker) -> output trim.
//
// The shelf sits BEFORE the clipper on purpose: a +18 dB lift after an already
// clipped signal pushes the output past full scale (4x with the defaults) and
// the whole mix clips at the destination. Before the clipper the boost only
// makes the capsule saturate harder, which is the sound we want.
const makeHardClipCurve = (drive: number, samples: number = 4096): Float32Array<ArrayBuffer> => {
  const curve = new Float32Array(samples);
  const limit = 0.7;

  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    const clipped = Math.max(-limit, Math.min(limit, x * drive));
    // Rescale so the plateau sits just under full scale.
    curve[i] = (clipped / limit) * 0.95;
  }

  return curve;
};

export const createBrokenMicEffect = (
  context: AudioContext | OfflineAudioContext,
  drive: number,
  bass: number,
  tone: number,
  level: number,
): BrokenMicEffect => {
  const input = context.createGain();
  const bassShelf = context.createBiquadFilter();
  const preGain = context.createGain();
  const shaper = context.createWaveShaper();
  const toneFilter = context.createBiquadFilter();
  const levelGain = context.createGain();
  const output = context.createGain();

  let currentDrive = -1;

  const applyDrive = (value: number) => {
    if (value === currentDrive) return;
    currentDrive = value;
    const gain = 1 + (value / 100) * (BROKEN_MIC.DRIVE_MAX - 1);
    preGain.gain.setValueAtTime(gain, context.currentTime);
    shaper.curve = makeHardClipCurve(gain);
  };

  applyDrive(drive);
  shaper.oversample = '4x';

  bassShelf.type = 'lowshelf';
  bassShelf.frequency.setValueAtTime(BROKEN_MIC.BASS_SHELF_FREQUENCY, context.currentTime);
  bassShelf.gain.setValueAtTime((bass / 100) * BROKEN_MIC.BASS_SHELF_MAX_GAIN, context.currentTime);

  toneFilter.type = 'lowpass';
  toneFilter.Q.setValueAtTime(0.7, context.currentTime);
  toneFilter.frequency.setValueAtTime(
    BROKEN_MIC.TONE_MIN_FREQUENCY + (tone / 100) * BROKEN_MIC.TONE_FREQUENCY_SPAN,
    context.currentTime,
  );

  levelGain.gain.setValueAtTime((level / 100) * BROKEN_MIC.MAX_OUTPUT_GAIN, context.currentTime);

  input.connect(bassShelf);
  bassShelf.connect(preGain);
  preGain.connect(shaper);
  shaper.connect(toneFilter);
  toneFilter.connect(levelGain);
  levelGain.connect(output);

  return {
    input,
    output,
    updateDrive: (value: number) => applyDrive(value),
    updateBass: (value: number) => {
      bassShelf.gain.setTargetAtTime(
        (value / 100) * BROKEN_MIC.BASS_SHELF_MAX_GAIN,
        context.currentTime,
        0.01,
      );
    },
    updateTone: (value: number) => {
      toneFilter.frequency.setTargetAtTime(
        BROKEN_MIC.TONE_MIN_FREQUENCY + (value / 100) * BROKEN_MIC.TONE_FREQUENCY_SPAN,
        context.currentTime,
        0.01,
      );
    },
    updateLevel: (value: number) => {
      levelGain.gain.setTargetAtTime(
        (value / 100) * BROKEN_MIC.MAX_OUTPUT_GAIN,
        context.currentTime,
        0.01,
      );
    },
  };
};
