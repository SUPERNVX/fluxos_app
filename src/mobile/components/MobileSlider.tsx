import React from 'react';

interface MobileSliderProps {
    label: string;
    value: number;
    onChange: (value: number) => void;
    min: number;
    max: number;
    step: number;
    unit?: string;
    disabled?: boolean;
}

export const MobileSlider: React.FC<MobileSliderProps> = ({
    label,
    value,
    onChange,
    min,
    max,
    step,
    unit = '',
    disabled = false
}) => {
    const percentage = max !== min ? ((value - min) / (max - min)) * 100 : 0;

    return (
        <div className="space-y-2">
            <div className="flex justify-between items-center">
                <label className="text-xs font-display font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                    {label}
                </label>
                <span className="text-xs font-mono bg-gray-200 dark:bg-gray-700 px-2 py-0.5 rounded text-primary font-bold">
                    {value}{unit}
                </span>
            </div>
            <div className="relative">
                <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    onChange={(e) => onChange(Number(e.target.value))}
                    disabled={disabled}
                    className="slider-glow w-full h-1 bg-gray-300 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-500 ease-out"
                    style={{
                        background: disabled 
                            ? undefined 
                            : `linear-gradient(to right, #EA3894 ${percentage}%, rgb(75 85 99) ${percentage}%)`
                    }}
                />
            </div>
        </div>
    );
};
