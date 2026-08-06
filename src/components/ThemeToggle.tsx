import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sun, Moon, Sparkles } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
  showLabel?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  compact = false,
  className = '',
  showLabel = false
}) => {
  const { isDark, toggleTheme } = useTheme();

  return (
    <motion.button
      type="button"
      onClick={toggleTheme}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.92 }}
      className={`relative group flex items-center gap-2 p-1.5 sm:p-2 rounded-2xl cursor-pointer transition-all duration-300 border ${
        isDark
          ? 'bg-slate-900/90 text-amber-400 border-amber-500/30 hover:border-amber-400/60 shadow-lg shadow-amber-500/10'
          : 'bg-gradient-to-r from-amber-100 to-amber-50 text-amber-900 border-amber-300 hover:border-amber-400 shadow-md shadow-amber-500/15'
      } ${className}`}
      title={isDark ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}
      aria-label="Alternar Tema Claro/Escuro"
    >
      {/* Animated Icon Container */}
      <div className="relative w-6 h-6 flex items-center justify-center overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.div
              key="moon"
              initial={{ rotate: -90, scale: 0.2, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 90, scale: 0.2, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              className="relative flex items-center justify-center text-amber-400"
            >
              <Moon className="w-5 h-5 fill-amber-400/20" />
              <motion.div
                animate={{ scale: [1, 1.2, 1], opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -top-1 -right-1 text-amber-300"
              >
                <Sparkles className="w-2.5 h-2.5" />
              </motion.div>
            </motion.div>
          ) : (
            <motion.div
              key="sun"
              initial={{ rotate: 90, scale: 0.2, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: -90, scale: 0.2, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              className="relative flex items-center justify-center text-amber-600"
            >
              <Sun className="w-5 h-5 fill-amber-500/20" />
              {/* Pulsing Sun Aura */}
              <motion.div
                animate={{ scale: [0.9, 1.25, 0.9], opacity: [0.3, 0.7, 0.3] }}
                transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 rounded-full bg-amber-400/30 blur-xs -z-10"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {showLabel && (
        <span className="text-xs font-bold tracking-tight pr-1">
          {isDark ? 'Modo Escuro' : 'Modo Claro'}
        </span>
      )}
    </motion.button>
  );
};
