import React from 'react';
import { motion } from 'motion/react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  variant?: 'switch' | 'compact';
  className?: string;
}

export function ThemeToggle({ variant = 'switch', className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  if (variant === 'compact') {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
        onClick={toggleTheme}
        className={`p-2 rounded-xl transition-colors duration-200 flex items-center justify-center ${
          isDark
            ? 'bg-slate-800 text-amber-400 hover:bg-slate-700'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
        } ${className}`}
        title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      >
        <motion.div
          key={theme}
          initial={{ rotate: -45, scale: 0.8, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: 45, scale: 0.8, opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {isDark ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
        </motion.div>
      </button>
    );
  }

  return (
    <div className={`flex items-center justify-between p-3 rounded-xl transition-colors ${
      isDark ? 'bg-slate-800/80 border border-slate-700/60' : 'bg-slate-100 border border-slate-200/60'
    } ${className}`}>
      <div className="flex items-center gap-2.5">
        <div className={`p-1.5 rounded-lg ${isDark ? 'bg-slate-700 text-amber-400' : 'bg-white text-amber-500 shadow-xs'}`}>
          {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            {isDark ? 'Dark Theme' : 'Light Theme'}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {isDark ? 'Battery & Night optimized' : 'Standard daylight mode'}
          </p>
        </div>
      </div>

      {/* Switch Track & Thumb */}
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label="Toggle theme"
        onClick={toggleTheme}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 ${
          isDark ? 'bg-emerald-600' : 'bg-slate-300'
        }`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
            isDark ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
