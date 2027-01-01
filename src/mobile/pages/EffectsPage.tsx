import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { usePlayer } from '../context/PlayerContext';
import { useEffects } from '../context/EffectsContext';
import { MobileToggle } from '../components/MobileToggle';
import { MobileSlider } from '../components/MobileSlider';
import AnimatedAudioIcon from '../components/AnimatedAudioIcon';
import { useTranslation } from 'react-i18next';
import { APP_INFO } from '../constants';

const PRESET_ICONS = ['tune', 'auto_awesome', 'bolt', '360', 'nightlight', 'speaker', 'headphones', 'favorite'] as const;

const EffectsPage: React.FC = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { currentTrack } = usePlayer();
    const {
        audioState,
        presets,
        activePresetId,
        applyPreset,
        saveCustomPreset,
        deleteCustomPreset,
        getTrackPresetId,
        setTrackPreset,
        setSpeed,
        setVolume,
        setBass,
        setReverb,
        setReverbType,
        setEtherealEcho,
        setEtherealLevel,
        setEtherealPreset,
        setEightDEnabled,
        setEightDAutoRotate,
        setEightDRotationSpeed,
        setEightDManualPosition,
        setEightDPattern,
        setFlangerEnabled,
        setFlangerRate,
        setFlangerDepth,
        setFlangerFeedback,
        setFlangerDelay,
        setTremoloEnabled,
        setTremoloRate,
        setTremoloDepth,
        setTremoloShape,
        setOverdriveEnabled,
        setOverdriveGain,
        setOverdriveTone,
        setOverdriveLevel,
        setDistortionEnabled,
        setDistortionAmount,
        setDistortionTone,
        setDistortionLevel,
        setBitcrusherEnabled,
        setBitcrusherBits,
        setBitcrusherSampleRate,
        setBrokenMicEnabled,
        setBrokenMicDrive,
        setBrokenMicBass,
        setBrokenMicTone,
        setBrokenMicLevel,
        setBinauralEnabled,
        setBinauralRoomSize,
        setBinauralDamping,
        setBinauralWidth,
        setMuffleEnabled,
        setMuffleIntensity
    } = useEffects();

    const [showSaveModal, setShowSaveModal] = useState(false);
    const [newPresetName, setNewPresetName] = useState('');
    const [selectedIcon, setSelectedIcon] = useState<string>('auto_awesome');

    const currentTrackPresetId = currentTrack ? getTrackPresetId(currentTrack.id) : null;
    const isLinkedToCurrentTrack = !!currentTrack && !!activePresetId && currentTrackPresetId === activePresetId;

    const handleSavePreset = () => {
        if (!newPresetName.trim()) return;
        saveCustomPreset(newPresetName.trim(), selectedIcon);
        setNewPresetName('');
        setShowSaveModal(false);
    };

    const handleToggleTrackLink = () => {
        if (!currentTrack || !activePresetId) return;
        if (isLinkedToCurrentTrack) {
            setTrackPreset(currentTrack.id, null);
        } else {
            setTrackPreset(currentTrack.id, activePresetId);
        }
    };

    // Destructure audio state for easier access
    const { speed, volume, bass, reverb, reverbType, etherealEcho, etherealLevels, eightD, modulation, distortion, spatialAudio } = audioState;

    return (
        <div className="bg-background-light dark:bg-background-dark font-body antialiased transition-colors duration-300 relative min-h-screen">
            <div className="pointer-events-none fixed inset-0 z-50 opacity-10 bg-[linear-gradient(to_bottom,rgba(255,255,255,0),rgba(255,255,255,0)_50%,rgba(0,0,0,0.02)_50%,rgba(0,0,0,0.02))_repeat;] bg-size-[100%_4px]"></div>
            <div className="max-w-md mx-auto min-h-screen flex flex-col relative pb-24">

                <header className="flex items-center justify-between px-6 py-6 z-10">
                    <button onClick={() => navigate(-1)} className="text-text-light dark:text-text-dark p-2 rounded-full hover:bg-gray-200 dark:hover:bg-gray-800 transition">
                        <span className="material-symbols-outlined">arrow_back</span>
                    </button>
                    <h1 className="text-lg font-display font-bold text-text-light dark:text-text-dark tracking-widest uppercase text-shadow-neon">
                        {t('effects.title')} <span className="text-primary text-xs ml-1">v{APP_INFO.VERSION}</span>
                    </h1>
                </header>

                <main className="flex-1 px-6 space-y-5 overflow-y-auto no-scrollbar z-10 pb-10">
                    {/* Now Playing Mini Card */}
                    {currentTrack && (
                        <div onClick={() => navigate('/player')} className="bg-surface-light dark:bg-surface-dark p-4 rounded-2xl shadow-lg border-l-4 border-primary flex items-center space-x-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                            <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-gray-900">
                                {currentTrack.coverUrl ? (
                                    <img alt={currentTrack.title} className="object-cover w-full h-full opacity-80" src={currentTrack.coverUrl} />
                                ) : (
                                    <div className="w-full h-full bg-linear-to-br from-primary/50 to-secondary/50" />
                                )}
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <AnimatedAudioIcon className="text-white" />
                                </div>
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-xs text-secondary font-display font-bold uppercase mb-0.5">{t('player.now_playing')}</p>
                                <h3 className="text-text-light dark:text-text-dark font-bold text-sm truncate">{currentTrack.title}</h3>
                                <p className="text-gray-500 dark:text-gray-400 text-xs truncate">{currentTrack.artist}</p>
                            </div>
                        </div>
                    )}

                    {/* HORIZONTAL SCROLLABLE PRESETS BAR (Below currently playing track) */}
                    <div className="bg-surface-light dark:bg-surface-dark p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-3">
                        <div className="flex items-center justify-between">
                            <h3 className="font-display font-bold text-text-light dark:text-text-dark text-sm uppercase tracking-wider flex items-center">
                                <span className="material-symbols-outlined text-primary text-lg mr-2">bookmarks</span>
                                {t('effects.presets', { defaultValue: 'Presets' })}
                            </h3>
                            <div className="flex items-center gap-2">
                                {currentTrack && activePresetId && (
                                    <button
                                        onClick={handleToggleTrackLink}
                                        className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-display font-bold uppercase transition-all active:scale-95 ${
                                            isLinkedToCurrentTrack
                                                ? 'bg-secondary text-white shadow-[0_0_10px_rgba(139,92,246,0.4)]'
                                                : 'bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400 hover:text-primary'
                                        }`}
                                        title={t('effects.link_to_track', { defaultValue: 'Vincular à faixa' })}
                                    >
                                        <span className="material-symbols-outlined text-sm">
                                            {isLinkedToCurrentTrack ? 'link' : 'add_link'}
                                        </span>
                                        {isLinkedToCurrentTrack
                                            ? t('effects.linked_to_track', { defaultValue: 'Fixado na faixa' })
                                            : t('effects.link_to_track', { defaultValue: 'Fixar na faixa' })}
                                    </button>
                                )}
                                <button
                                    onClick={() => setShowSaveModal(true)}
                                    className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-display font-bold uppercase hover:bg-primary/20 active:scale-95 transition-all"
                                >
                                    <span className="material-symbols-outlined text-sm">add</span>
                                    {t('effects.save_preset', { defaultValue: 'Salvar' })}
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
                            {presets.map((preset) => {
                                const isActive = activePresetId === preset.id;
                                const isTrackDefault = currentTrackPresetId === preset.id;
                                return (
                                    <motion.div
                                        key={preset.id}
                                        whileTap={{ scale: 0.95 }}
                                        className="relative shrink-0 flex items-center"
                                    >
                                        <button
                                            onClick={() => applyPreset(preset.id)}
                                            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-display text-xs font-bold whitespace-nowrap transition-all duration-300 border ${
                                                isActive
                                                    ? 'bg-linear-to-r from-primary to-secondary text-white border-transparent shadow-neon'
                                                    : 'bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 border-gray-200/60 dark:border-white/10 hover:border-primary/40'
                                            } ${!preset.isBuiltIn ? 'pr-8' : ''}`}
                                        >
                                            <span className="material-symbols-outlined text-base">
                                                {preset.icon}
                                            </span>
                                            <span>{preset.name}</span>
                                            {isTrackDefault && (
                                                <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_6px_#22d3ee]" />
                                            )}
                                        </button>
                                        {!preset.isBuiltIn && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    deleteCustomPreset(preset.id);
                                                }}
                                                className={`absolute right-1.5 p-1 rounded-full transition-colors ${
                                                    isActive
                                                        ? 'text-white/80 hover:text-white hover:bg-black/20'
                                                        : 'text-gray-400 hover:text-red-500 hover:bg-black/5 dark:hover:bg-white/10'
                                                }`}
                                                aria-label={t('common.delete', { defaultValue: 'Excluir' })}
                                            >
                                                <span className="material-symbols-outlined text-sm">close</span>
                                            </button>
                                        )}
                                    </motion.div>
                                );
                            })}
                        </div>
                    </div>

                    {/* BASIC CONTROLS */}
                    <div className="bg-surface-light dark:bg-surface-dark p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-4">
                        <h3 className="font-display font-bold text-text-light dark:text-text-dark text-sm uppercase tracking-wider flex items-center">
                            <span className="material-symbols-outlined text-primary text-lg mr-2">tune</span>
                            {t('effects.basic')}
                        </h3>

                        <MobileSlider label={t('effects.speed')} value={speed} onChange={setSpeed} min={0.5} max={2.0} step={0.05} unit="x" />
                        <MobileSlider label={t('effects.volume')} value={volume} onChange={setVolume} min={0} max={200} step={1} unit="%" />
                        <MobileSlider label={t('effects.bass')} value={bass} onChange={setBass} min={0} max={100} step={1} unit="%" />
                    </div>

                    {/* REVERB SECTION */}
                    <div className="bg-surface-light dark:bg-surface-dark p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-display font-bold text-text-light dark:text-text-dark text-sm uppercase tracking-wider flex items-center">
                                <span className={`material-symbols-outlined text-lg mr-2 transition-colors ${reverb > 0 || etherealEcho ? 'text-primary' : 'text-secondary'}`}>church</span>
                                {t('effects.reverb')}
                            </h3>
                            {(reverb > 0 || etherealEcho) && <span className="w-2 h-2 rounded-full bg-primary shadow-neon-dot"></span>}
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                            {(['default', 'hall', 'room', 'plate'] as const).map((type) => (
                                <button
                                    key={type}
                                    onClick={() => setReverbType(type)}
                                    className={`py-2 rounded-lg font-display text-xs font-bold uppercase transition ${reverbType === type
                                        ? 'bg-primary text-white shadow-neon'
                                        : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:border-primary'
                                        }`}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>

                        <MobileSlider label={t('effects.amount')} value={reverb} onChange={setReverb} min={0} max={100} step={5} unit="%" />

                        <MobileToggle label={t('effects.ethereal')} checked={etherealEcho} onChange={setEtherealEcho} icon="auto_awesome" />
                        {etherealEcho && (
                            <div className="space-y-3 ml-2 pl-4 border-l-2 border-primary/30">
                                <p className="text-xs font-display font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">Mix por reverb</p>
                                {(['default', 'hall', 'room', 'plate'] as const).map((k) => (
                                    <div key={k} className="transition-all duration-500 ease-out">
                                        <MobileSlider
                                            label={k}
                                            value={etherealLevels[k]}
                                            onChange={(v) => setEtherealLevel(k, v)}
                                            min={0}
                                            max={100}
                                            step={5}
                                            unit="%"
                                        />
                                    </div>
                                ))}
                                <div className="grid grid-cols-2 gap-2 pt-1">
                                    <button
                                        onClick={() => setEtherealPreset('optimized')}
                                        className={`py-2.5 rounded-xl font-display text-xs font-bold uppercase tracking-wide transition-all duration-300 active:scale-95 ${
                                            etherealLevels.default === 0 && etherealLevels.plate === 0 && etherealLevels.hall === 100 && etherealLevels.room === 100
                                                ? 'bg-primary text-white shadow-neon'
                                                : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                                        }`}
                                    >
                                        Otimizado
                                    </button>
                                    <button
                                        onClick={() => setEtherealPreset('total')}
                                        className={`py-2.5 rounded-xl font-display text-xs font-bold uppercase tracking-wide transition-all duration-300 active:scale-95 ${
                                            etherealLevels.default === 100 && etherealLevels.hall === 100 && etherealLevels.room === 100 && etherealLevels.plate === 100
                                                ? 'bg-primary text-white shadow-neon'
                                                : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                                        }`}
                                    >
                                        Total
                                    </button>
                                </div>
                                <p className="text-xs text-gray-400 leading-relaxed">
                                    Otimizado: só Hall e Room em 100% — mais leve sem perder a cauda.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* 8D AUDIO SECTION */}
                    <div className="bg-surface-light dark:bg-surface-dark p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-4">
                        <MobileToggle label={t('effects.8d_audio')} checked={eightD.enabled} onChange={setEightDEnabled} icon="360" />

                        {eightD.enabled && (
                            <div className="space-y-4 ml-2 pl-4 border-l-2 border-primary/30">
                                <MobileToggle label={t('effects.auto_rotate')} checked={eightD.autoRotate} onChange={setEightDAutoRotate} />

                                {eightD.autoRotate ? (
                                    <>
                                        <MobileSlider
                                            label={t('effects.rotation_speed')}
                                            value={eightD.rotationSpeed}
                                            onChange={setEightDRotationSpeed}
                                            min={0.1}
                                            max={2.0}
                                            step={0.1}
                                            unit="x"
                                        />

                                        <div className="space-y-2">
                                            <label className="text-xs font-display font-semibold text-gray-700 dark:text-gray-300 uppercase">{t('effects.pattern')}</label>
                                            <div className="grid grid-cols-2 gap-2">
                                                {(['circle', 'pingpong', 'figure8', 'random'] as const).map((pattern) => (
                                                    <button
                                                        key={pattern}
                                                        onClick={() => setEightDPattern(pattern)}
                                                        className={`py-2 rounded-lg font-display text-xs font-bold uppercase transition ${eightD.pattern === pattern
                                                            ? 'bg-primary text-white'
                                                            : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                                                            }`}
                                                    >
                                                        {pattern}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <MobileSlider
                                        label={t('effects.manual_position')}
                                        value={eightD.manualPosition}
                                        onChange={setEightDManualPosition}
                                        min={0}
                                        max={360}
                                        step={1}
                                        unit="°"
                                    />
                                )}
                            </div>
                        )}
                    </div>

                    {/* MODULATION EFFECTS */}
                    <div className="bg-surface-light dark:bg-surface-dark p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-display font-bold text-text-light dark:text-text-dark text-sm uppercase tracking-wider flex items-center">
                                <span className={`material-symbols-outlined text-lg mr-2 transition-colors ${modulation.flanger.enabled || modulation.tremolo.enabled ? 'text-primary' : 'text-secondary'}`}>waves</span>
                                {t('effects.modulation')}
                            </h3>
                            {(modulation.flanger.enabled || modulation.tremolo.enabled) && <span className="w-2 h-2 rounded-full bg-primary shadow-neon-dot"></span>}
                        </div>

                        {/* Flanger */}
                        <div className="space-y-3">
                            <MobileToggle label={t('effects.flanger')} checked={modulation.flanger.enabled} onChange={setFlangerEnabled} />
                            {modulation.flanger.enabled && (
                                <div className="space-y-3 ml-2 pl-4 border-l-2 border-primary/30">
                                    <MobileSlider label={t('effects.rate')} value={modulation.flanger.rate} onChange={setFlangerRate} min={0.1} max={10} step={0.1} unit="Hz" />
                                    <MobileSlider label={t('effects.depth')} value={modulation.flanger.depth} onChange={setFlangerDepth} min={0} max={100} step={1} unit="%" />
                                    <MobileSlider label={t('effects.feedback')} value={modulation.flanger.feedback} onChange={setFlangerFeedback} min={0} max={100} step={1} unit="%" />
                                    <MobileSlider label={t('effects.delay')} value={modulation.flanger.delay} onChange={setFlangerDelay} min={0} max={20} step={1} unit="ms" />
                                </div>
                            )}
                        </div>

                        {/* Tremolo */}
                        <div className="space-y-3">
                            <MobileToggle label={t('effects.tremolo')} checked={modulation.tremolo.enabled} onChange={setTremoloEnabled} />
                            {modulation.tremolo.enabled && (
                                <div className="space-y-3 ml-2 pl-4 border-l-2 border-primary/30">
                                    <MobileSlider label={t('effects.rate')} value={modulation.tremolo.rate} onChange={setTremoloRate} min={0.1} max={20} step={0.1} unit="Hz" />
                                    <MobileSlider label={t('effects.depth')} value={modulation.tremolo.depth} onChange={setTremoloDepth} min={0} max={100} step={1} unit="%" />

                                    <div className="space-y-2">
                                        <label className="text-xs font-display font-semibold text-gray-700 dark:text-gray-300 uppercase">{t('effects.shape')}</label>
                                        <select
                                            value={modulation.tremolo.shape}
                                            onChange={(e) => setTremoloShape(e.target.value as 'sine' | 'square' | 'triangle' | 'sawtooth')}
                                            className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-sm"
                                        >
                                            <option value="sine">{t('effects.shapes.sine')}</option>
                                            <option value="square">{t('effects.shapes.square')}</option>
                                            <option value="triangle">{t('effects.shapes.triangle')}</option>
                                            <option value="sawtooth">{t('effects.shapes.sawtooth')}</option>
                                        </select>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* DISTORTION EFFECTS */}
                    <div className="bg-surface-light dark:bg-surface-dark p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-display font-bold text-text-light dark:text-text-dark text-sm uppercase tracking-wider flex items-center">
                                <span className={`material-symbols-outlined text-lg mr-2 transition-colors ${distortion.overdrive.enabled || distortion.distortion.enabled || distortion.bitcrusher.enabled || distortion.brokenMic.enabled ? 'text-primary' : 'text-secondary'}`}>graphic_eq</span>
                                {t('effects.distortion')}
                            </h3>
                            {(distortion.overdrive.enabled || distortion.distortion.enabled || distortion.bitcrusher.enabled || distortion.brokenMic.enabled) && <span className="w-2 h-2 rounded-full bg-primary shadow-neon-dot"></span>}
                        </div>

                        {/* Overdrive */}
                        <div className="space-y-3">
                            <MobileToggle label={t('effects.overdrive')} checked={distortion.overdrive.enabled} onChange={setOverdriveEnabled} />
                            {distortion.overdrive.enabled && (
                                <div className="space-y-3 ml-2 pl-4 border-l-2 border-primary/30">
                                    <MobileSlider label={t('effects.gain')} value={distortion.overdrive.gain} onChange={setOverdriveGain} min={0} max={100} step={1} unit="%" />
                                    <MobileSlider label={t('effects.tone')} value={distortion.overdrive.tone} onChange={setOverdriveTone} min={0} max={100} step={1} unit="%" />
                                    <MobileSlider label={t('effects.level')} value={distortion.overdrive.level} onChange={setOverdriveLevel} min={0} max={100} step={1} unit="%" />
                                </div>
                            )}
                        </div>

                        {/* Distortion */}
                        <div className="space-y-3">
                            <MobileToggle label={t('effects.distortion')} checked={distortion.distortion.enabled} onChange={setDistortionEnabled} />
                            {distortion.distortion.enabled && (
                                <div className="space-y-3 ml-2 pl-4 border-l-2 border-primary/30">
                                    <MobileSlider label={t('effects.amount')} value={distortion.distortion.amount} onChange={setDistortionAmount} min={0} max={100} step={1} unit="%" />
                                    <MobileSlider label={t('effects.tone')} value={distortion.distortion.tone} onChange={setDistortionTone} min={0} max={100} step={1} unit="%" />
                                    <MobileSlider label={t('effects.level')} value={distortion.distortion.level} onChange={setDistortionLevel} min={0} max={100} step={1} unit="%" />
                                </div>
                            )}
                        </div>

                        {/* Bitcrusher */}
                        <div className="space-y-3">
                            <MobileToggle label={t('effects.bitcrusher')} checked={distortion.bitcrusher.enabled} onChange={setBitcrusherEnabled} />
                            {distortion.bitcrusher.enabled && (
                                <div className="space-y-3 ml-2 pl-4 border-l-2 border-primary/30">
                                    <MobileSlider label={t('effects.bits')} value={distortion.bitcrusher.bits} onChange={setBitcrusherBits} min={1} max={16} step={1} />
                                    <MobileSlider label={t('effects.sample_rate')} value={distortion.bitcrusher.sampleRate} onChange={setBitcrusherSampleRate} min={1000} max={44100} step={100} unit="Hz" />
                                </div>
                            )}
                        </div>

                        {/* Broken Mic */}
                        <div className="space-y-3">
                            <MobileToggle label={t('effects.broken_mic')} checked={distortion.brokenMic.enabled} onChange={setBrokenMicEnabled} />
                            {distortion.brokenMic.enabled && (
                                <div className="space-y-3 ml-2 pl-4 border-l-2 border-primary/30">
                                    <p className="text-xs text-gray-400 leading-relaxed">{t('effects.broken_mic_hint')}</p>
                                    <MobileSlider label={t('effects.drive')} value={distortion.brokenMic.drive} onChange={setBrokenMicDrive} min={0} max={100} step={1} unit="%" />
                                    <MobileSlider label={t('effects.bass')} value={distortion.brokenMic.bass} onChange={setBrokenMicBass} min={0} max={100} step={1} unit="%" />
                                    <MobileSlider label={t('effects.tone')} value={distortion.brokenMic.tone} onChange={setBrokenMicTone} min={0} max={100} step={1} unit="%" />
                                    <MobileSlider label={t('effects.level')} value={distortion.brokenMic.level} onChange={setBrokenMicLevel} min={0} max={100} step={1} unit="%" />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* SPATIAL AUDIO */}
                    <div className="bg-surface-light dark:bg-surface-dark p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-display font-bold text-text-light dark:text-text-dark text-sm uppercase tracking-wider flex items-center">
                                <span className={`material-symbols-outlined text-lg mr-2 transition-colors ${spatialAudio.binaural.enabled || spatialAudio.muffle.enabled ? 'text-primary' : 'text-secondary'}`}>surround_sound</span>
                                {t('effects.spatial')}
                            </h3>
                            {(spatialAudio.binaural.enabled || spatialAudio.muffle.enabled) && <span className="w-2 h-2 rounded-full bg-primary shadow-neon-dot"></span>}
                        </div>

                        {/* Binaural */}
                        <div className="space-y-3">
                            <MobileToggle label={t('effects.binaural')} checked={spatialAudio.binaural.enabled} onChange={setBinauralEnabled} />
                            {spatialAudio.binaural.enabled && (
                                <div className="space-y-3 ml-2 pl-4 border-l-2 border-primary/30">
                                    <MobileSlider label={t('effects.room_size')} value={spatialAudio.binaural.roomSize} onChange={setBinauralRoomSize} min={0} max={100} step={1} unit="%" />
                                    <MobileSlider label={t('effects.damping')} value={spatialAudio.binaural.damping} onChange={setBinauralDamping} min={0} max={100} step={1} unit="%" />
                                    <MobileSlider label={t('effects.width')} value={spatialAudio.binaural.width} onChange={setBinauralWidth} min={0} max={100} step={1} unit="%" />
                                </div>
                            )}
                        </div>

                        {/* Muffle */}
                        <div className="space-y-3">
                            <MobileToggle label={t('effects.muffle')} checked={spatialAudio.muffle.enabled} onChange={setMuffleEnabled} />
                            {spatialAudio.muffle.enabled && (
                                <div className="space-y-3 ml-2 pl-4 border-l-2 border-primary/30">
                                    <MobileSlider label={t('effects.intensity')} value={spatialAudio.muffle.intensity} onChange={setMuffleIntensity} min={0} max={100} step={1} unit="%" />
                                </div>
                            )}
                        </div>
                    </div>

                </main>
            </div>

            {createPortal(
                <AnimatePresence>
                    {showSaveModal && (
                        <>
                            <motion.div
                                key="preset-backdrop"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="fixed inset-0 z-9999 bg-black/60 backdrop-blur-sm"
                                onClick={() => setShowSaveModal(false)}
                            />
                            <motion.div
                                key="preset-sheet"
                                initial={{ y: '100%' }}
                                animate={{ y: 0 }}
                                exit={{ y: '100%' }}
                                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                                className="fixed bottom-0 left-0 right-0 z-10000 bg-white dark:bg-card-dark rounded-t-3xl p-6 max-w-md mx-auto border-t border-gray-200 dark:border-white/10 shadow-2xl"
                            >
                                <div className="flex justify-center -mt-2 mb-4">
                                    <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full" />
                                </div>
                                <h3 className="text-lg font-display font-bold text-gray-900 dark:text-white mb-1">
                                    {t('effects.save_preset_title', { defaultValue: 'Salvar Preset de Efeitos' })}
                                </h3>
                                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                                    {t('effects.save_preset_subtitle', { defaultValue: 'Salva sua combinação atual de velocidade, reverb, 8D e filtros.' })}
                                </p>

                                <input
                                    type="text"
                                    value={newPresetName}
                                    onChange={(e) => setNewPresetName(e.target.value)}
                                    placeholder={t('effects.preset_name_placeholder', { defaultValue: 'Ex: Meu Slowed Favorito' })}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary mb-4 text-sm font-display"
                                    autoFocus
                                    onKeyDown={(e) => e.key === 'Enter' && handleSavePreset()}
                                />

                                <div className="mb-5">
                                    <p className="text-xs font-display font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2">
                                        {t('effects.choose_icon', { defaultValue: 'Ícone' })}
                                    </p>
                                    <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
                                        {PRESET_ICONS.map((icon) => (
                                            <button
                                                key={icon}
                                                type="button"
                                                onClick={() => setSelectedIcon(icon)}
                                                className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center transition-all ${
                                                    selectedIcon === icon
                                                        ? 'bg-primary text-white shadow-neon scale-105'
                                                        : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-400'
                                                }`}
                                            >
                                                <span className="material-symbols-outlined text-xl">{icon}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex gap-3">
                                    <button
                                        onClick={() => setShowSaveModal(false)}
                                        className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 font-display font-semibold text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                                    >
                                        {t('common.cancel')}
                                    </button>
                                    <button
                                        onClick={handleSavePreset}
                                        disabled={!newPresetName.trim()}
                                        className="flex-1 py-3 rounded-xl bg-linear-to-r from-primary to-secondary text-white font-display font-bold text-sm shadow-neon disabled:opacity-40 transition-all active:scale-95"
                                    >
                                        {t('common.save')}
                                    </button>
                                </div>
                            </motion.div>
                        </>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </div>
    );
};

export default EffectsPage;
