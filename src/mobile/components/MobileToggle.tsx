import React from 'react';

interface MobileToggleProps {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    icon?: string;
}

export const MobileToggle: React.FC<MobileToggleProps> = ({
    label,
    checked,
    onChange,
    icon
}) => {
    return (
        <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
                {icon && (
                    <span className={`material-symbols-outlined text-xl transition-colors ${checked ? 'text-primary' : 'text-secondary'}`}>
                        {icon}
                    </span>
                )}
                <label className="font-display font-bold text-text-light dark:text-text-dark text-sm uppercase tracking-wide">
                    {label}
                </label>
            </div>
            <button
                onClick={() => onChange(!checked)}
                className={`relative inline-flex items-center h-6 rounded-full w-11 transition-all duration-200 focus:outline-none ${
                    checked 
                        ? 'bg-primary/20 shadow-[0_0_10px_rgba(234,56,148,0.4)]' 
                        : 'bg-gray-300 dark:bg-gray-700'
                }`}
            >
                <span className="sr-only">Toggle {label}</span>
                <span
                    className={`${
                        checked ? 'translate-x-6' : 'translate-x-1'
                    } inline-block w-4 h-4 transform rounded-full transition-all duration-200 ${
                        checked 
                            ? 'bg-primary shadow-[0_0_10px_#EA3894]' 
                            : 'bg-white'
                    }`}
                />
            </button>
        </div>
    );
};
