/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  LayoutDashboard,
  ScanLine,
  Store,
  CreditCard,
  Menu,
  X,
  Smartphone,
  MapPin,
  WifiOff,
  Wheat,
  ArrowUpRight,
  UserPlus,
} from 'lucide-react';
import { DashboardOverview } from './components/DashboardOverview';
import { PathologyScanner } from './components/PathologyScanner';
import { Marketplace } from './components/Marketplace';
import { FinancialCredit } from './components/FinancialCredit';
import { UssdSimulator } from './components/UssdSimulator';
import { FieldAgentMode } from './components/FieldAgentMode';
import { FarmerRegistration } from './components/FarmerRegistration';
import { RegionalCommons } from './components/RegionalCommons';
import { SidebarAuthCard } from './components/SidebarAuthCard';
import { ThemeToggle } from './components/ThemeToggle';
import { PWAInstallButton } from './components/PWAInstallButton';
import { CelebrationProvider } from './components/HarvestBurst';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ThemeProvider } from './context/ThemeContext';
import { ClusterProvider, useCluster } from './context/ClusterContext';
import { AuthProvider } from './context/AuthContext';
import { ViewState } from './types';
import { AnimatePresence, motion } from 'motion/react';

function BrandSunSprout() {
  return (
    <svg width="28" height="28" viewBox="0 0 36 36" fill="none" aria-hidden="true" className="shrink-0">
      <rect width="36" height="36" rx="10" className="fill-emerald-700 dark:fill-emerald-600" />
      <circle cx="25" cy="11" r="4" className="fill-amber-300" />
      <path
        d="M18 28V17M18 21C13 21 10 17 10 12C15 12 18 15 18 21ZM18 18C22 18 26 15 26 10C21 10 18 13 18 18Z"
        stroke="#FAF8F2"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const NAV_ITEMS = [
  {
    id: 'dashboard',
    name: 'Overview',
    icon: LayoutDashboard,
    activeStyle: 'bg-emerald-700 text-white border-emerald-900/20 dark:bg-emerald-600',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'regional_commons',
    name: 'Local Commons',
    icon: Wheat,
    activeStyle: 'bg-amber-500 text-stone-950 border-amber-700/20 dark:bg-amber-500 dark:text-stone-950',
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'farmer_registration',
    name: 'Farmer Registry',
    icon: UserPlus,
    activeStyle: 'bg-violet-700 text-white border-violet-900/20 dark:bg-violet-600',
    iconColor: 'text-violet-600 dark:text-violet-400',
  },
  {
    id: 'scanner',
    name: 'Crop Doctor',
    icon: ScanLine,
    activeStyle: 'bg-teal-700 text-white border-teal-900/20 dark:bg-teal-600',
    iconColor: 'text-teal-600 dark:text-teal-400',
  },
  {
    id: 'marketplace',
    name: 'Marketplace',
    icon: Store,
    activeStyle: 'bg-sky-700 text-white border-sky-900/20 dark:bg-sky-600',
    iconColor: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'credit',
    name: 'Farm Credit',
    icon: CreditCard,
    activeStyle: 'bg-indigo-700 text-white border-indigo-900/20 dark:bg-indigo-600',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'ussd',
    name: 'USSD Phone',
    icon: Smartphone,
    activeStyle: 'bg-orange-600 text-white border-orange-800/20 dark:bg-orange-600',
    iconColor: 'text-orange-600 dark:text-orange-400',
  },
  {
    id: 'field_agent',
    name: 'Field Agent',
    icon: MapPin,
    activeStyle: 'bg-rose-700 text-white border-rose-900/20 dark:bg-rose-600',
    iconColor: 'text-rose-600 dark:text-rose-400',
  },
] as const;

function AppContent() {
  const [currentView, setCurrentView] = useState<ViewState>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [dismissOfflineBanner, setDismissOfflineBanner] = useState(false);
  const { selectedCluster } = useCluster();
  const isOnline = useOnlineStatus();

  const renderView = () => {
    switch (currentView) {
      case 'dashboard':
        return <DashboardOverview setView={setCurrentView} />;
      case 'regional_commons':
        return <RegionalCommons />;
      case 'farmer_registration':
        return <FarmerRegistration setView={setCurrentView} />;
      case 'scanner':
        return <PathologyScanner />;
      case 'marketplace':
        return <Marketplace />;
      case 'credit':
        return <FinancialCredit />;
      case 'ussd':
        return <UssdSimulator />;
      case 'field_agent':
        return <FieldAgentMode setView={setCurrentView} />;
      default:
        return <DashboardOverview setView={setCurrentView} />;
    }
  };

  const handleNavClick = (id: ViewState) => {
    setCurrentView(id);
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-field-paper flex flex-col font-sans text-stone-900 dark:text-slate-100 transition-colors duration-200">
      <div className="harvest-ribbon w-full shrink-0 no-print" />

      <div className="flex-1 flex flex-col md:flex-row">
        {/* Mobile Header */}
        <div className="no-print md:hidden flex items-center justify-between px-4 py-3 bg-[#FAF8F2]/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-stone-200 dark:border-slate-800 sticky top-0 z-50 transition-colors">
          <div className="flex items-center gap-2.5">
            <BrandSunSprout />
            <span className="font-editorial font-bold text-lg tracking-tight text-stone-900 dark:text-white whitespace-nowrap">
              AgriPulse
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-stone-600 dark:text-slate-400 whitespace-nowrap">
              {isOnline ? 'Online' : 'Offline'}
            </span>
            <PWAInstallButton variant="compact" />
            <ThemeToggle variant="compact" />
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 text-stone-600 dark:text-slate-400 hover:bg-stone-200/60 dark:hover:bg-slate-800 rounded-lg transition-colors"
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Sidebar Navigation */}
        <aside
          className={`
            no-print fixed inset-y-0 left-0 z-40 w-68 bg-[#FAF8F2] dark:bg-slate-900 border-r border-stone-200 dark:border-slate-800 transform transition-transform duration-300 ease-in-out flex flex-col
            md:relative md:translate-x-0
            ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
          `}
        >
          <div className="p-6 hidden md:flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <BrandSunSprout />
              <span className="font-editorial font-bold text-2xl tracking-tight text-stone-950 dark:text-white whitespace-nowrap">
                AgriPulse
              </span>
            </div>
            <span className="text-[11px] font-semibold text-stone-500 dark:text-slate-400 whitespace-nowrap">
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </div>

          <nav className="flex-1 px-4 space-y-2 mt-4 md:mt-1">
            {NAV_ITEMS.map((item) => {
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id as ViewState)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm border whitespace-nowrap transition-all ${
                    isActive
                      ? `fun-btn ${item.activeStyle}`
                      : 'text-stone-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/70 border-transparent hover:border-stone-200 dark:hover:border-slate-700'
                  }`}
                >
                  <item.icon className={`w-4.5 h-4.5 shrink-0 ${isActive ? 'text-current' : item.iconColor}`} />
                  <span className="truncate">{item.name}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 mt-auto space-y-3">
            {/* Multi-Role Co-op Staff Login & Role Card */}
            <SidebarAuthCard />

            <PWAInstallButton variant="full" />
            <ThemeToggle variant="switch" />

            {/* Interactive Cluster Passport */}
            <button
              type="button"
              onClick={() => handleNavClick('regional_commons')}
              className="w-full text-left fun-surface bg-white dark:bg-slate-800/90 border border-stone-200 dark:border-slate-700 rounded-2xl p-4 hover:border-emerald-600 dark:hover:border-emerald-500 transition-colors group"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-800 dark:text-emerald-400">
                <span>Active Zone Passport</span>
                <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <p className="font-editorial text-sm font-semibold text-stone-950 dark:text-white truncate mt-1">
                {selectedCluster.shortName}
              </p>
              <p className="text-[11px] text-stone-500 dark:text-slate-400 font-tabular mt-0.5">
                {selectedCluster.cooperativesCount} Co-ops · {selectedCluster.primaryCrops.slice(0, 2).join(', ')}
              </p>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 p-5 md:p-8 lg:p-10 overflow-y-auto w-full transition-colors">
          {!isOnline && !dismissOfflineBanner && (
            <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/40 flex items-center justify-between text-xs text-amber-950 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <WifiOff className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>
                  <strong>Offline Field Mode:</strong> Saved locally in IndexedDB and ready to sync anytime.
                </span>
              </div>
              <button
                onClick={() => setDismissOfflineBanner(true)}
                className="p-1 hover:bg-amber-100 dark:hover:bg-amber-900/60 rounded-md text-amber-800 dark:text-amber-300 ml-2"
                aria-label="Dismiss banner"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="w-full h-full"
            >
              {renderView()}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Overlay for mobile menu */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 bg-stone-950/40 backdrop-blur-xs z-30 md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <ClusterProvider>
            <CelebrationProvider>
              <AppContent />
            </CelebrationProvider>
          </ClusterProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
