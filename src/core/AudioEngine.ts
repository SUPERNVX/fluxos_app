import {
  AUDIO_CONFIG,
  DEFAULT_MODULATION,
  DEFAULT_DISTORTION,
  DEFAULT_SPATIAL_AUDIO
} from '../constants/audioConfig';
import type {
  AudioNodes,
  AudioState,
  BitCrusherEffect,
  BrokenMicEffect,
  DistortionEffect,
  FlangerEffect,
  TremoloEffect,
} from '../types/audio';
import {
  createFlangerEffect,
  createTremoloEffect,
  createBitCrusher,
  createSaturationEffect,
  createBrokenMicEffect,
  createMuffleEffect,
  createImpulseResponse,
  createBinauralImpulseResponse,
} from '../utils/effects';
import { AudioWorkletService } from './AudioWorkletService';

type EffectObject = FlangerEffect | TremoloEffect | DistortionEffect | BitCrusherEffect | BrokenMicEffect;

type EffectBlockResult = {
  merger: GainNode;
  wetGain: GainNode;
  dryGain: GainNode;
};

export class AudioEngine {
  private context: AudioContext | OfflineAudioContext;
  private nodes: AudioNodes = {};
  private workletService: AudioWorkletService | null = null;
  private workletInitialized: boolean = false;

  private currentState: AudioState;
  private lastBinauralParams: { roomSize: number; damping: number } | null = null;

  // Physical bypass tracking — source node feeding each effect block
  private blockSources: Map<string, AudioNode> = new Map();
  // Whether each block's input is currently connected to its source
  private blockConnected: Map<string, boolean> = new Map();
  // Whether each reverb convolver is connected to its gain node
  private reverbConnected: Record<string, boolean> = {
    default: true,
    hall: true,
    room: true,
    plate: true,
  };
  // Previous applied state for O(1) sub-tree diffing
  private lastAppliedState: AudioState | null = null;

  // Lazy reverb IR cache — generated on first use instead of at startup
  private reverbIRCache: Record<string, AudioBuffer> = {};

  // Background visibility hook — heavy effects intentionally stay live
  // when backgrounded per user request; kept for lifecycle symmetry

  constructor(context: AudioContext | OfflineAudioContext, initialState?: Partial<AudioState>) {
    this.context = context;
    this.currentState = {
      isPlaying: false,
      progress: 0,
      currentTime: 0,
      duration: 0,
      speed: AUDIO_CONFIG.DEFAULT_SPEED,
      reverb: AUDIO_CONFIG.DEFAULT_REVERB,
      reverbType: 'default',
      volume: AUDIO_CONFIG.DEFAULT_VOLUME,
      bass: AUDIO_CONFIG.DEFAULT_BASS,
      etherealEcho: false,
      etherealLevels: { default: 0, hall: 100, room: 100, plate: 0 },
      etherealEcoInBackground: false,

      eightD: {
        enabled: false,
        autoRotate: true,
        rotationSpeed: AUDIO_CONFIG.EIGHT_D_ROTATION_SPEED,
        manualPosition: 0,
        pattern: 'circle',
      },
      modulation: { ...DEFAULT_MODULATION },
      distortion: { ...DEFAULT_DISTORTION },
      spatialAudio: { ...DEFAULT_SPATIAL_AUDIO, muffle: { enabled: false, intensity: 0 } },
      ...initialState
    };

    this.setupAudioGraph();
    this.initializeWorklet();
  }

  // ─── Lifecycle ───────────────────────────────────────────────────

  private async initializeWorklet(): Promise<void> {
    if (!(this.context instanceof AudioContext)) {
      return;
    }

    try {
      this.workletService = new AudioWorkletService(this.context);
      const registered = await this.workletService.registerWorklet();

      if (registered) {
        this.workletInitialized = true;
        this.upgradeBitcrusherToWorklet();
      }
    } catch (error) {
      console.warn('AudioEngine: Worklet initialization failed, using fallback', error);
    }
  }

  /**
   * Replace the ScriptProcessor-based bitcrusher with an AudioWorkletNode
   * after the worklet has been registered. Hot-swaps the processing node
   * without rebuilding the entire effects chain.
   */
  private upgradeBitcrusherToWorklet() {
    if (!this.workletService || !this.workletInitialized) return;
    if (!(this.context instanceof AudioContext)) return;

    const oldEffect = this.nodes.bitcrusher;
    if (!oldEffect) return;

    try {
      const newEffect = createBitCrusher(
        this.context,
        this.currentState.distortion.bitcrusher.bits,
        this.currentState.distortion.bitcrusher.sampleRate,
        this.workletService,
      );

      // The wetGain currently receives from oldEffect.output.
      // Disconnect old output and connect new output in its place.
      if (this.nodes.bitcrusherWetGain) {
        oldEffect.output.disconnect(this.nodes.bitcrusherWetGain);
        newEffect.output.connect(this.nodes.bitcrusherWetGain);
      }

      // Source connects to newEffect.input only when bitcrusher is currently enabled.
      const source = this.blockSources.get('bitcrusher');
      if (source) {
        try { source.disconnect(oldEffect.input); } catch { /* ignore */ }
        if (this.currentState.distortion.bitcrusher.enabled) {
          source.connect(newEffect.input);
          this.blockConnected.set('bitcrusher', true);
        } else {
          this.blockConnected.set('bitcrusher', false);
        }
      }

      this.nodes.bitcrusher = newEffect;
    } catch (error) {
      console.warn('Failed to upgrade bitcrusher to worklet:', error);
    }
  }

  public getContext() {
    return this.context;
  }

  // ─── Audio Graph Construction ────────────────────────────────────

  private setupAudioGraph() {
    const ctx = this.context;

    this.cleanupNodes();

    const mainGain = ctx.createGain();
    const dryGain = ctx.createGain();

    this.setupReverbNetwork(ctx, mainGain, dryGain);

    let currentNode: AudioNode = mainGain;

    // Effects chain — each block is individually try/caught so one
    // failure doesn't break the entire audio graph
    currentNode = this.buildFlangerBlock(ctx, currentNode);
    currentNode = this.buildTremoloBlock(ctx, currentNode);
    currentNode = this.buildOverdriveBlock(ctx, currentNode);
    currentNode = this.buildDistortionBlock(ctx, currentNode);
    currentNode = this.buildBitcrusherBlock(ctx, currentNode);
    currentNode = this.buildBrokenMicBlock(ctx, currentNode);
    currentNode = this.buildMuffleBlock(ctx, currentNode);
    currentNode = this.buildBinauralBlock(ctx, currentNode);
    currentNode = this.buildEightDBlock(ctx, currentNode);
    currentNode = this.buildBassBoostBlock(ctx, currentNode);

    this.nodes.finalNode = currentNode;
    currentNode.connect(ctx.destination);

    this.applyState(this.currentState, true);
  }

  private setupReverbNetwork(
    ctx: AudioContext | OfflineAudioContext,
    mainGain: GainNode,
    dryGain: GainNode,
  ) {
    const defaultConvolver = ctx.createConvolver();
    const hallConvolver = ctx.createConvolver();
    const roomConvolver = ctx.createConvolver();
    const plateConvolver = ctx.createConvolver();

    const defaultReverbGain = ctx.createGain();
    const hallReverbGain = ctx.createGain();
    const roomReverbGain = ctx.createGain();
    const plateReverbGain = ctx.createGain();

    // IR buffers generated lazily on first use (saves ~200ms startup)
    defaultConvolver.buffer = null;
    hallConvolver.buffer = null;
    roomConvolver.buffer = null;
    plateConvolver.buffer = null;

    defaultReverbGain.connect(defaultConvolver).connect(mainGain);
    hallReverbGain.connect(hallConvolver).connect(mainGain);
    roomReverbGain.connect(roomConvolver).connect(mainGain);
    plateReverbGain.connect(plateConvolver).connect(mainGain);
    dryGain.connect(mainGain);

    this.nodes = {
      ...this.nodes,
      mainGain, dryGain,
      defaultConvolver, hallConvolver, roomConvolver, plateConvolver,
      defaultReverbGain, hallReverbGain, roomReverbGain, plateReverbGain,
    };
  }

  // ─── Effect Block Helpers ────────────────────────────────────────

  /**
   * Wires an effect object (input/output interface) into the chain with
   * wet/dry routing.
   */
  private createEffectBlock(
    ctx: AudioContext | OfflineAudioContext,
    source: AudioNode,
    effect: EffectObject,
  ): EffectBlockResult {
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0;
    const dryGain = ctx.createGain();
    dryGain.gain.value = 1;
    const merger = ctx.createGain();

    source.connect(effect.input);
    effect.output.connect(wetGain);
    source.connect(dryGain);
    wetGain.connect(merger);
    dryGain.connect(merger);

    return { merger, wetGain, dryGain };
  }

  /**
   * Wires a raw AudioNode (e.g. BiquadFilter) into the chain with
   * wet/dry routing.
   */
  private createNodeBlock(
    ctx: AudioContext | OfflineAudioContext,
    source: AudioNode,
    node: AudioNode,
  ): EffectBlockResult {
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0;
    const dryGain = ctx.createGain();
    dryGain.gain.value = 1;
    const merger = ctx.createGain();

    source.connect(node).connect(wetGain);
    source.connect(dryGain);
    wetGain.connect(merger);
    dryGain.connect(merger);

    return { merger, wetGain, dryGain };
  }

  // ─── Individual Effect Blocks ────────────────────────────────────

  private buildFlangerBlock(ctx: AudioContext | OfflineAudioContext, source: AudioNode): AudioNode {
    try {
      const effect = createFlangerEffect(ctx, 0, 0, 0, 0);
      const { merger, wetGain, dryGain } = this.createEffectBlock(ctx, source, effect);
      this.nodes.flanger = effect;
      this.nodes.flangerWetGain = wetGain;
      this.nodes.flangerDryGain = dryGain;
      this.blockSources.set('flanger', source);
      this.blockConnected.set('flanger', true);
      return merger;
    } catch (error) {
      console.warn('Failed to create flanger:', error);
      return source;
    }
  }

  private buildTremoloBlock(ctx: AudioContext | OfflineAudioContext, source: AudioNode): AudioNode {
    try {
      const effect = createTremoloEffect(ctx, 0, 0, 'sine');
      const { merger, wetGain, dryGain } = this.createEffectBlock(ctx, source, effect);
      this.nodes.tremolo = effect;
      this.nodes.tremoloWetGain = wetGain;
      this.nodes.tremoloDryGain = dryGain;
      this.blockSources.set('tremolo', source);
      this.blockConnected.set('tremolo', true);
      return merger;
    } catch (error) {
      console.warn('Failed to create tremolo:', error);
      return source;
    }
  }

  private buildOverdriveBlock(ctx: AudioContext | OfflineAudioContext, source: AudioNode): AudioNode {
    try {
      const effect = createSaturationEffect(ctx, 'soft', 0, 0, 0);
      const { merger, wetGain, dryGain } = this.createEffectBlock(ctx, source, effect);
      this.nodes.overdrive = effect;
      this.nodes.overdriveWetGain = wetGain;
      this.nodes.overdriveDryGain = dryGain;
      this.blockSources.set('overdrive', source);
      this.blockConnected.set('overdrive', true);
      return merger;
    } catch (error) {
      console.warn('Failed to create overdrive:', error);
      return source;
    }
  }

  private buildDistortionBlock(ctx: AudioContext | OfflineAudioContext, source: AudioNode): AudioNode {
    try {
      const effect = createSaturationEffect(ctx, 'hard', 0, 0, 0);
      const { merger, wetGain, dryGain } = this.createEffectBlock(ctx, source, effect);
      this.nodes.distortion = effect;
      this.nodes.distortionWetGain = wetGain;
      this.nodes.distortionDryGain = dryGain;
      this.blockSources.set('distortion', source);
      this.blockConnected.set('distortion', true);
      return merger;
    } catch (error) {
      console.warn('Failed to create distortion:', error);
      return source;
    }
  }

  private buildBitcrusherBlock(ctx: AudioContext | OfflineAudioContext, source: AudioNode): AudioNode {
    try {
      const effect = createBitCrusher(ctx, 16, 44100, this.workletService);
      const { merger, wetGain, dryGain } = this.createEffectBlock(ctx, source, effect);
      this.nodes.bitcrusher = effect;
      this.nodes.bitcrusherWetGain = wetGain;
      this.nodes.bitcrusherDryGain = dryGain;
      this.blockSources.set('bitcrusher', source);
      this.blockConnected.set('bitcrusher', true);
      return merger;
    } catch (error) {
      console.warn('Failed to create bitcrusher:', error);
      return source;
    }
  }

  private buildBrokenMicBlock(ctx: AudioContext | OfflineAudioContext, source: AudioNode): AudioNode {
    try {
      const defaults = DEFAULT_DISTORTION.brokenMic;
      const effect = createBrokenMicEffect(ctx, defaults.drive, defaults.bass, defaults.tone, defaults.level);
      const { merger, wetGain, dryGain } = this.createEffectBlock(ctx, source, effect);
      this.nodes.brokenMic = effect;
      this.nodes.brokenMicWetGain = wetGain;
      this.nodes.brokenMicDryGain = dryGain;
      this.blockSources.set('brokenMic', source);
      this.blockConnected.set('brokenMic', true);
      return merger;
    } catch (error) {
      console.warn('Failed to create broken mic:', error);
      return source;
    }
  }

  private buildMuffleBlock(ctx: AudioContext | OfflineAudioContext, source: AudioNode): AudioNode {
    try {
      const effect = createMuffleEffect(ctx, 0);
      const { merger, wetGain, dryGain } = this.createNodeBlock(ctx, source, effect);
      this.nodes.muffle = effect as BiquadFilterNode;
      this.nodes.muffleWetGain = wetGain;
      this.nodes.muffleDryGain = dryGain;
      this.blockSources.set('muffle', source);
      this.blockConnected.set('muffle', true);
      return merger;
    } catch (error) {
      console.warn('Failed to create muffle:', error);
      return source;
    }
  }

  private buildBinauralBlock(ctx: AudioContext | OfflineAudioContext, source: AudioNode): AudioNode {
    try {
      const convolver = ctx.createConvolver();
      const gain = ctx.createGain();
      convolver.buffer = null;

      const wetGain = ctx.createGain();
      wetGain.gain.value = 0;
      const dryGain = ctx.createGain();
      dryGain.gain.value = 1;
      const merger = ctx.createGain();

      source.connect(convolver).connect(gain).connect(wetGain);
      source.connect(dryGain);
      wetGain.connect(merger);
      dryGain.connect(merger);

      this.nodes.binauralProcessor = { convolver, gain };
      this.nodes.binauralWetGain = wetGain;
      this.nodes.binauralDryGain = dryGain;
      this.blockSources.set('binaural', source);
      this.blockConnected.set('binaural', true);
      return merger;
    } catch (error) {
      console.warn('Failed to create binaural:', error);
      return source;
    }
  }

  private buildEightDBlock(ctx: AudioContext | OfflineAudioContext, source: AudioNode): AudioNode {
    try {
      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 1;
      panner.maxDistance = 10000;
      panner.rolloffFactor = 1;
      panner.coneInnerAngle = 360;
      panner.coneOuterAngle = 0;
      panner.coneOuterGain = 0;

      this.initListenerPosition(ctx);

      const { merger, wetGain, dryGain } = this.createNodeBlock(ctx, source, panner);
      this.nodes.eightDPanner = panner;
      this.nodes.eightDWetGain = wetGain;
      this.nodes.eightDDryGain = dryGain;
      this.blockSources.set('eightD', source);
      this.blockConnected.set('eightD', true);
      return merger;
    } catch (error) {
      console.warn('Failed to create 8D panner:', error);
      return source;
    }
  }

  private initListenerPosition(ctx: AudioContext | OfflineAudioContext) {
    if (!ctx.listener) return;

    if (ctx.listener.positionX) {
      ctx.listener.positionX.value = 0;
      ctx.listener.positionY.value = 0;
      ctx.listener.positionZ.value = 0;
      ctx.listener.forwardX.value = 0;
      ctx.listener.forwardY.value = 0;
      ctx.listener.forwardZ.value = -1;
      ctx.listener.upX.value = 0;
      ctx.listener.upY.value = 1;
      ctx.listener.upZ.value = 0;
    } else {
      // Deprecated API fallback
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (ctx.listener as any).setPosition?.(0, 0, 0);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (ctx.listener as any).setOrientation?.(0, 0, -1, 0, 1, 0);
    }
  }

  private buildBassBoostBlock(ctx: AudioContext | OfflineAudioContext, source: AudioNode): AudioNode {
    try {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowshelf';
      filter.frequency.setValueAtTime(AUDIO_CONFIG.BASS_BOOST_FREQUENCY, 0);

      const { merger, wetGain, dryGain } = this.createNodeBlock(ctx, source, filter);
      this.nodes.bassBoost = filter;
      this.nodes.bassWetGain = wetGain;
      this.nodes.bassDryGain = dryGain;
      this.blockSources.set('bass', source);
      this.blockConnected.set('bass', true);
      return merger;
    } catch (error) {
      console.warn('Failed to create bass boost:', error);
      return source;
    }
  }

  // ─── Cleanup ─────────────────────────────────────────────────────

  public cleanupNodes() {
    Object.values(this.nodes).forEach(node => {
      if (!node || typeof node !== 'object') return;

      // Stop LFO oscillators in effect objects (flanger, tremolo)
      if ('lfo' in node && node.lfo instanceof OscillatorNode) {
        try { node.lfo.stop(); } catch { /* already stopped */ }
      }

      if ('disconnect' in node && typeof (node as AudioNode).disconnect === 'function') {
        try { (node as AudioNode).disconnect(); } catch { /* ignore */ }
      } else if ('input' in node && 'output' in node) {
        try { (node as { input: AudioNode }).input.disconnect(); } catch { /* ignore */ }
        try { (node as { output: AudioNode }).output.disconnect(); } catch { /* ignore */ }
      }
    });
    this.nodes = {};
    this.lastAppliedState = null;
    this.reverbConnected = { default: true, hall: true, room: true, plate: true };
  }

  // ─── Source Connection ───────────────────────────────────────────

  public connectSource(source: AudioNode) {
    if (this.nodes.dryGain) source.connect(this.nodes.dryGain);
    if (this.nodes.defaultReverbGain) source.connect(this.nodes.defaultReverbGain);
    if (this.nodes.hallReverbGain) source.connect(this.nodes.hallReverbGain);
    if (this.nodes.roomReverbGain) source.connect(this.nodes.roomReverbGain);
    if (this.nodes.plateReverbGain) source.connect(this.nodes.plateReverbGain);
  }

  // ─── Physical Bypass Helpers ────────────────────────────────────

  /**
   * Lazily generate and cache a reverb impulse response.
   * Called on first use instead of at startup — saves ~200ms init time.
   */
  private ensureReverbIR(type: string): AudioBuffer {
    if (!this.reverbIRCache[type]) {
      this.reverbIRCache[type] = createImpulseResponse(
        this.context,
        type as 'default' | 'hall' | 'room' | 'plate',
      );
    }
    return this.reverbIRCache[type];
  }

  /**
   * Physically connect or disconnect an effect block's input from its
   * source node. When disconnected, the effect nodes receive no audio
   * and do zero processing work — real CPU savings vs wetGain=0.
   */
  private toggleBlockConnection(name: string, inputNode: AudioNode, enabled: boolean) {
    const source = this.blockSources.get(name);
    if (!source) return;

    if (enabled && !this.blockConnected.get(name)) {
      source.connect(inputNode);
      this.blockConnected.set(name, true);
    } else if (!enabled && this.blockConnected.get(name)) {
      source.disconnect(inputNode);
      this.blockConnected.set(name, false);
    }
  }

  /**
   * Physically connect or disconnect a reverb convolver from its gain node.
   * An active ConvolverNode with a non-null buffer runs FFT convolution
   * continuously even if its input gain is 0 — disconnecting inactive
   * convolvers saves significant CPU (especially in Ethereal 'optimized' mode).
   */
  private toggleReverbConnection(
    type: string,
    gainNode: GainNode | undefined,
    convolver: ConvolverNode | undefined,
    active: boolean,
  ) {
    if (!gainNode || !convolver) return;

    if (active) {
      if (!convolver.buffer) {
        convolver.buffer = this.ensureReverbIR(type);
      }
      if (!this.reverbConnected[type]) {
        gainNode.connect(convolver);
        this.reverbConnected[type] = true;
      }
    } else if (this.reverbConnected[type]) {
      try {
        gainNode.disconnect(convolver);
      } catch {
        // Ignore if already disconnected
      }
      this.reverbConnected[type] = false;
    }
  }

  // ─── Background Profile ─────────────────────────────────────────

  /**
   * Background visibility transition — intentionally a no-op for audio routing.
   * All reverbs, 8D HRTF and binaural stay fully live in background per
   * user request (fidelity over battery).
   */
  public setBackgroundProfile(_active: boolean) {}

  /**
   * Re-apply all state parameters unconditionally with a smooth ramp.
   * Used when the AudioContext resumes after OS suspension so convolver
   * gains ramp smoothly instead of clipping.
   */
  public reapplyState(state: AudioState) {
    this.lastAppliedState = null;
    this.applyState(state, false);
  }

  // ─── State Application ───────────────────────────────────────────

  public applyState(state: AudioState, immediate = false) {
    const prev = immediate ? null : this.lastAppliedState;
    this.currentState = state;
    this.lastAppliedState = state;

    const ctx = this.context;
    const now = ctx.currentTime;
    const rampTime = immediate ? 0 : 0.01;

    if (!prev || prev.volume !== state.volume) {
      this.applyVolume(state, now, rampTime);
    }
    if (
      !prev ||
      prev.reverb !== state.reverb ||
      prev.reverbType !== state.reverbType ||
      prev.etherealEcho !== state.etherealEcho ||
      prev.etherealLevels !== state.etherealLevels
    ) {
      this.applyReverb(state, now, rampTime);
    }
    if (!prev || prev.bass !== state.bass) {
      this.applyBass(state, now, rampTime);
    }
    if (!prev || prev.modulation.flanger !== state.modulation.flanger) {
      this.applyFlanger(state, now, rampTime);
    }
    if (!prev || prev.modulation.tremolo !== state.modulation.tremolo) {
      this.applyTremolo(state, now, rampTime);
    }
    if (!prev || prev.distortion.overdrive !== state.distortion.overdrive) {
      this.applyOverdrive(state, now, rampTime);
    }
    if (!prev || prev.distortion.distortion !== state.distortion.distortion) {
      this.applyDistortion(state, now, rampTime);
    }
    if (!prev || prev.distortion.bitcrusher !== state.distortion.bitcrusher) {
      this.applyBitcrusher(state, now, rampTime);
    }
    if (!prev || prev.distortion.brokenMic !== state.distortion.brokenMic) {
      this.applyBrokenMic(state, now, rampTime);
    }
    if (!prev || prev.spatialAudio.muffle !== state.spatialAudio.muffle) {
      this.applyMuffle(state, now, rampTime);
    }
    if (!prev || prev.spatialAudio.binaural !== state.spatialAudio.binaural) {
      this.applyBinaural(state, now, rampTime);
    }
    if (!prev || prev.eightD !== state.eightD) {
      this.applyEightD(state, now, rampTime);
    }
  }

  private applyVolume(state: AudioState, now: number, rampTime: number) {
    if (this.nodes.mainGain) {
      this.nodes.mainGain.gain.linearRampToValueAtTime(state.volume / 100, now + rampTime);
    }
  }

  private applyReverb(state: AudioState, now: number, rampTime: number) {
    if (this.nodes.dryGain) {
      this.nodes.dryGain.gain.linearRampToValueAtTime(1.0, now + rampTime);
    }

    const configureSlot = (
      type: 'default' | 'hall' | 'room' | 'plate',
      gainNode: GainNode | undefined,
      convolver: ConvolverNode | undefined,
      level: number,
    ) => {
      if (!gainNode) return;
      const isActive = level > 0;
      this.toggleReverbConnection(type, gainNode, convolver, isActive);
      gainNode.gain.linearRampToValueAtTime(isActive ? level : 0, now + rampTime);
    };

    if (state.etherealEcho) {
      const lv = state.etherealLevels;
      configureSlot('default', this.nodes.defaultReverbGain, this.nodes.defaultConvolver, lv.default / 100);
      configureSlot('hall', this.nodes.hallReverbGain, this.nodes.hallConvolver, lv.hall / 100);
      configureSlot('room', this.nodes.roomReverbGain, this.nodes.roomConvolver, lv.room / 100);
      configureSlot('plate', this.nodes.plateReverbGain, this.nodes.plateConvolver, lv.plate / 100);
    } else {
      const reverbValue = state.reverb / 100;
      configureSlot('default', this.nodes.defaultReverbGain, this.nodes.defaultConvolver, state.reverbType === 'default' ? reverbValue : 0);
      configureSlot('hall', this.nodes.hallReverbGain, this.nodes.hallConvolver, state.reverbType === 'hall' ? reverbValue : 0);
      configureSlot('room', this.nodes.roomReverbGain, this.nodes.roomConvolver, state.reverbType === 'room' ? reverbValue : 0);
      configureSlot('plate', this.nodes.plateReverbGain, this.nodes.plateConvolver, state.reverbType === 'plate' ? reverbValue : 0);
    }
  }

  private applyBass(state: AudioState, now: number, rampTime: number) {
    if (this.nodes.bassBoost && this.nodes.bassWetGain && this.nodes.bassDryGain) {
      const bassGainValue = state.bass / 100 * AUDIO_CONFIG.BASS_BOOST_MAX_GAIN;
      this.nodes.bassBoost.gain.linearRampToValueAtTime(bassGainValue, now + rampTime);
      const isActive = state.bass > 0;
      this.toggleBlockConnection('bass', this.nodes.bassBoost, isActive);
      this.nodes.bassWetGain.gain.linearRampToValueAtTime(isActive ? 1 : 0, now + rampTime);
      this.nodes.bassDryGain.gain.linearRampToValueAtTime(isActive ? 0 : 1, now + rampTime);
    }
  }

  private applyFlanger(state: AudioState, now: number, rampTime: number) {
    if (this.nodes.flanger && this.nodes.flangerWetGain && this.nodes.flangerDryGain) {
      const enabled = state.modulation.flanger.enabled;
      this.toggleBlockConnection('flanger', this.nodes.flanger.input, enabled);
      this.nodes.flanger.setEnabled?.(enabled);
      if (enabled) {
        this.nodes.flanger.updateRate?.(state.modulation.flanger.rate);
        this.nodes.flanger.updateDepth?.(state.modulation.flanger.depth);
        this.nodes.flanger.updateFeedback?.(state.modulation.flanger.feedback);
      }
      this.nodes.flangerWetGain.gain.linearRampToValueAtTime(enabled ? 1 : 0, now + rampTime);
      this.nodes.flangerDryGain.gain.linearRampToValueAtTime(enabled ? 0 : 1, now + rampTime);
    }
  }

  private applyTremolo(state: AudioState, now: number, rampTime: number) {
    if (this.nodes.tremolo && this.nodes.tremoloWetGain && this.nodes.tremoloDryGain) {
      const enabled = state.modulation.tremolo.enabled;
      this.toggleBlockConnection('tremolo', this.nodes.tremolo.input, enabled);
      this.nodes.tremolo.setEnabled?.(enabled);
      if (enabled) {
        this.nodes.tremolo.updateRate?.(state.modulation.tremolo.rate);
        this.nodes.tremolo.updateDepth?.(state.modulation.tremolo.depth);
        this.nodes.tremolo.updateShape?.(state.modulation.tremolo.shape);
      }
      this.nodes.tremoloWetGain.gain.linearRampToValueAtTime(enabled ? 1 : 0, now + rampTime);
      this.nodes.tremoloDryGain.gain.linearRampToValueAtTime(enabled ? 0 : 1, now + rampTime);
    }
  }

  private applyOverdrive(state: AudioState, now: number, rampTime: number) {
    if (this.nodes.overdrive && this.nodes.overdriveWetGain && this.nodes.overdriveDryGain) {
      const enabled = state.distortion.overdrive.enabled;
      this.toggleBlockConnection('overdrive', this.nodes.overdrive.input, enabled);
      if (enabled) {
        this.nodes.overdrive.updateAmount?.(state.distortion.overdrive.gain);
        if (this.nodes.overdrive.toneFilter) this.nodes.overdrive.toneFilter.frequency.linearRampToValueAtTime(AUDIO_CONFIG.TONE_MIN_FREQUENCY + (state.distortion.overdrive.tone / 100) * AUDIO_CONFIG.TONE_FREQUENCY_SPAN, now + rampTime);
        if (this.nodes.overdrive.levelGain) this.nodes.overdrive.levelGain.gain.linearRampToValueAtTime(state.distortion.overdrive.level / 100, now + rampTime);
      }
      this.nodes.overdriveWetGain.gain.linearRampToValueAtTime(enabled ? 1 : 0, now + rampTime);
      this.nodes.overdriveDryGain.gain.linearRampToValueAtTime(enabled ? 0 : 1, now + rampTime);
    }
  }

  private applyDistortion(state: AudioState, now: number, rampTime: number) {
    if (this.nodes.distortion && this.nodes.distortionWetGain && this.nodes.distortionDryGain) {
      const enabled = state.distortion.distortion.enabled;
      this.toggleBlockConnection('distortion', this.nodes.distortion.input, enabled);
      if (enabled) {
        this.nodes.distortion.updateAmount?.(state.distortion.distortion.amount);
        if (this.nodes.distortion.toneFilter) this.nodes.distortion.toneFilter.frequency.linearRampToValueAtTime(AUDIO_CONFIG.TONE_MIN_FREQUENCY + (state.distortion.distortion.tone / 100) * AUDIO_CONFIG.TONE_FREQUENCY_SPAN, now + rampTime);
        if (this.nodes.distortion.levelGain) this.nodes.distortion.levelGain.gain.linearRampToValueAtTime(state.distortion.distortion.level / 100, now + rampTime);
      }
      this.nodes.distortionWetGain.gain.linearRampToValueAtTime(enabled ? 1 : 0, now + rampTime);
      this.nodes.distortionDryGain.gain.linearRampToValueAtTime(enabled ? 0 : 1, now + rampTime);
    }
  }

  private applyBitcrusher(state: AudioState, now: number, rampTime: number) {
    if (this.nodes.bitcrusher && this.nodes.bitcrusherWetGain && this.nodes.bitcrusherDryGain) {
      const enabled = state.distortion.bitcrusher.enabled;
      this.toggleBlockConnection('bitcrusher', this.nodes.bitcrusher.input, enabled);
      if (enabled) {
        this.nodes.bitcrusher.updateBits?.(state.distortion.bitcrusher.bits);
        this.nodes.bitcrusher.updateSampleRate?.(state.distortion.bitcrusher.sampleRate);
      }
      this.nodes.bitcrusherWetGain.gain.linearRampToValueAtTime(enabled ? 1 : 0, now + rampTime);
      this.nodes.bitcrusherDryGain.gain.linearRampToValueAtTime(enabled ? 0 : 1, now + rampTime);
    }
  }

  private applyBrokenMic(state: AudioState, now: number, rampTime: number) {
    const effect = this.nodes.brokenMic;
    const wet = this.nodes.brokenMicWetGain;
    const dry = this.nodes.brokenMicDryGain;
    if (!effect || !wet || !dry) return;

    // Presets saved before this effect existed have no brokenMic key.
    const params = state.distortion.brokenMic ?? DEFAULT_DISTORTION.brokenMic;
    const enabled = params.enabled;

    this.toggleBlockConnection('brokenMic', effect.input, enabled);
    if (enabled) {
      effect.updateDrive(params.drive);
      effect.updateBass(params.bass);
      effect.updateTone(params.tone);
      effect.updateLevel(params.level);
    }

    wet.gain.linearRampToValueAtTime(enabled ? 1 : 0, now + rampTime);
    dry.gain.linearRampToValueAtTime(enabled ? 0 : 1, now + rampTime);
  }

  private applyMuffle(state: AudioState, now: number, rampTime: number) {
    if (this.nodes.muffle && this.nodes.muffleWetGain && this.nodes.muffleDryGain) {
      const { enabled, intensity } = state.spatialAudio.muffle;
      this.toggleBlockConnection('muffle', this.nodes.muffle, enabled);
      this.nodes.muffleWetGain.gain.linearRampToValueAtTime(enabled ? 1 : 0, now + rampTime);
      this.nodes.muffleDryGain.gain.linearRampToValueAtTime(enabled ? 0 : 1, now + rampTime);
      if (enabled) {
        const maxFreq = AUDIO_CONFIG.MUFFLE_MAX_FREQUENCY;
        const minFreq = AUDIO_CONFIG.MUFFLE_MIN_FREQUENCY;
        const frequency = maxFreq - (intensity / 100) * (maxFreq - minFreq);
        this.nodes.muffle.frequency.linearRampToValueAtTime(frequency, now + rampTime);
      }
    }
  }

  private applyBinaural(state: AudioState, now: number, rampTime: number) {
    if (this.nodes.binauralProcessor && this.nodes.binauralWetGain && this.nodes.binauralDryGain) {
      const { enabled, roomSize, damping, width } = state.spatialAudio.binaural;
      this.toggleBlockConnection('binaural', this.nodes.binauralProcessor.convolver, enabled);
      this.nodes.binauralWetGain.gain.linearRampToValueAtTime(enabled ? 1 : 0, now + rampTime);
      this.nodes.binauralDryGain.gain.linearRampToValueAtTime(enabled ? 0 : 1, now + rampTime);

      if (enabled) {
        try {
          if (
            !this.lastBinauralParams ||
            this.lastBinauralParams.roomSize !== roomSize ||
            this.lastBinauralParams.damping !== damping
          ) {
            const newImpulse = createBinauralImpulseResponse(this.context, roomSize, damping);
            this.nodes.binauralProcessor.convolver.buffer = newImpulse;
            this.lastBinauralParams = { roomSize, damping };
          }
          this.nodes.binauralProcessor.gain.gain.setValueAtTime(width / 100, now);
        } catch (error) {
          console.warn('Error updating binaural parameters:', error);
        }
      } else {
        this.lastBinauralParams = null;
      }
    }
  }

  private applyEightD(state: AudioState, now: number, rampTime: number) {
    if (this.nodes.eightDPanner && this.nodes.eightDWetGain && this.nodes.eightDDryGain) {
      const { enabled, manualPosition, pattern } = state.eightD;
      this.toggleBlockConnection('eightD', this.nodes.eightDPanner, enabled);
      this.nodes.eightDWetGain.gain.linearRampToValueAtTime(enabled ? 1 : 0, now + rampTime);
      this.nodes.eightDDryGain.gain.linearRampToValueAtTime(enabled ? 0 : 1, now + rampTime);

      if (enabled) {
        const angleInRadians = (manualPosition * Math.PI) / 180;
        let x = Math.sin(angleInRadians);
        let z = Math.cos(angleInRadians);
        const y = 0;

        switch (pattern) {
          case 'pingpong':
            z = 0.5;
            break;
          case 'figure8':
            x = Math.sin(angleInRadians);
            z = Math.sin(2 * angleInRadians) * 0.5;
            break;
          case 'random':
            x = Math.sin(angleInRadians);
            z = Math.cos(angleInRadians * 0.7);
            break;
          case 'circle':
          default:
            break;
        }

        this.nodes.eightDPanner.positionX.linearRampToValueAtTime(x, now + rampTime);
        this.nodes.eightDPanner.positionY.linearRampToValueAtTime(y, now + rampTime);
        this.nodes.eightDPanner.positionZ.linearRampToValueAtTime(z, now + rampTime);
      }
    }
  }

  // ─── 8D Position Update (hot path) ──────────────────────────────

  public updateEightDPannerPosition(x: number, y: number, z: number) {
    if (this.nodes.eightDPanner) {
      const now = this.context.currentTime;
      this.nodes.eightDPanner.positionX.linearRampToValueAtTime(x, now + 0.05);
      this.nodes.eightDPanner.positionY.linearRampToValueAtTime(y, now + 0.05);
      this.nodes.eightDPanner.positionZ.linearRampToValueAtTime(z, now + 0.05);
    }
  }
}
