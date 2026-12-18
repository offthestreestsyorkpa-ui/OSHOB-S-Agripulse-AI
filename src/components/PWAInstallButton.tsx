import React from 'react';
import { Download, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
  className?: string;
}

export function PWAInstallButton({ variant = 'full', className = '' }: PWAInstallButtonProps) {
  const { canInstall, isInstalled, install } = usePWAInstall();

  if (isInstalled) {
    if (variant === 'compact') return null;
    return (
      <div className={`flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-medium px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 ${className}`}>
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Installed Offline</span>
      </div>
    );
  }

  if (!canInstall) return null;

  if (variant === 'compact') {
    return (
      <button
        onClick={install}
        className={`p-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors flex items-center justify-center ${className}`}
        title="Install AgriPulse for offline field use"
        aria-label="Install AgriPulse App"
      >
        <Download className="w-4 h-4" />
      </button>
    );
  }

  return (
    <button
      onClick={install}
      className={`w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-medium text-xs shadow-sm transition-all ${className}`}
      aria-label="Install AgriPulse for full offline access"
    >
      <Download className="w-4 h-4" />
      <span>Install Offline App</span>
    </button>
  );
}
