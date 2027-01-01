// src/mobile/components/Dialogs.tsx
// Shared modal dialog primitives (centered card over dimmed backdrop with Framer Motion)

import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message?: string;
  /** Destructive actions render the confirm button in red */
  destructive?: boolean;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  destructive = false,
  confirmLabel,
  onConfirm,
  onCancel,
}) => {
  const { t } = useTranslation();

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-9999 flex items-center justify-center p-4">
          <motion.div
            key="confirm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCancel}
          />
          <motion.div
            key="confirm-card"
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className="relative z-10 bg-white dark:bg-card-dark rounded-3xl p-6 w-full max-w-sm border border-gray-200 dark:border-white/10 shadow-2xl"
          >
            <h2 className="text-lg font-display font-bold text-gray-900 dark:text-white mb-2">{title}</h2>
            {message && <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">{message}</p>}
            <div className={`flex gap-3 ${message ? '' : 'mt-4'}`}>
              <button
                onClick={onCancel}
                className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 font-display font-semibold text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={onConfirm}
                className={`flex-1 py-3 rounded-xl text-white font-display font-bold text-sm transition-all active:scale-95 ${
                  destructive ? 'bg-red-500 shadow-lg shadow-red-500/30' : 'bg-linear-to-r from-primary to-secondary shadow-neon'
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

interface PromptDialogProps {
  isOpen: boolean;
  title: string;
  value: string;
  placeholder?: string;
  confirmLabel: string;
  confirmDisabled?: boolean;
  onChange: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export const PromptDialog: React.FC<PromptDialogProps> = ({
  isOpen,
  title,
  value,
  placeholder,
  confirmLabel,
  confirmDisabled = false,
  onChange,
  onConfirm,
  onCancel,
}) => {
  const { t } = useTranslation();

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-9999 flex items-center justify-center p-4">
          <motion.div
            key="prompt-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCancel}
          />
          <motion.div
            key="prompt-card"
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className="relative z-10 bg-white dark:bg-card-dark rounded-3xl p-6 w-full max-w-sm border border-gray-200 dark:border-white/10 shadow-2xl"
          >
            <h2 className="text-lg font-display font-bold text-gray-900 dark:text-white mb-4">{title}</h2>
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary mb-5 text-sm font-display"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && !confirmDisabled && onConfirm()}
            />
            <div className="flex gap-3">
              <button
                onClick={onCancel}
                className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 font-display font-semibold text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={onConfirm}
                disabled={confirmDisabled}
                className="flex-1 py-3 rounded-xl bg-linear-to-r from-primary to-secondary disabled:opacity-40 text-white font-display font-bold text-sm transition-all shadow-neon active:scale-95"
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
