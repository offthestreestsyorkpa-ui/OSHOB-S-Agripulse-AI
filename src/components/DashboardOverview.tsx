import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  TrendingUp,
  Users,
  Leaf,
  ShieldCheck,
  ArrowRight,
  MapPin,
  Layers,
  Sprout,
  Store,
  Compass,
  Shuffle,
  Wheat,
  UserPlus,
} from 'lucide-react';
import { ViewState } from '../types';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { WeatherWidget } from './WeatherWidget';
import { YieldForecastingSubmodule } from './YieldForecastingSubmodule';
import { useCluster } from '../context/ClusterContext';
import { useCelebration } from './HarvestBurst';
import { NIGERIA_FARMING_CLUSTERS } from '../data/nigeriaClusters';
import harvestHeroImg from '../assets/images/harvest_hero_illustration_1797436783268.jpg';

interface DashboardOverviewProps {
  setView: (view: ViewState) => void;
}

const CLUSTER_YIELD_TRENDS: Record<string, { month: string; processed: number; preventedLoss: number }[]> = {
  all_nigeria: [
    { month: 'Jan', processed: 18400, preventedLoss: 3800 },
    { month: 'Feb', processed: 21600, preventedLoss: 4500 },
    { month: 'Mar', processed: 25800, preventedLoss: 5600 },
    { month: 'Apr', processed: 29400, preventedLoss: 6400 },
    { month: 'May', processed: 34800, preventedLoss: 7800 },
    { month: 'Jun', processed: 41900, preventedLoss: 9300 },
  ],
  north_west: [
    { month: 'Jan', processed: 4200, preventedLoss: 850 },
    { month: 'Feb', processed: 4900, preventedLoss: 980 },
    { month: 'Mar', processed: 5600, preventedLoss: 1200 },
    { month: 'Apr', processed: 6400, preventedLoss: 1400 },
    { month: 'May', processed: 7800, preventedLoss: 1750 },
    { month: 'Jun', processed: 9300, preventedLoss: 2220 },
  ],
  north_central: [
    { month: 'Jan', processed: 3800, preventedLoss: 760 },
    { month: 'Feb', processed: 4400, preventedLoss: 890 },
    { month: 'Mar', processed: 5100, preventedLoss: 1100 },
    { month: 'Apr', processed: 5900, preventedLoss: 1320 },
    { month: 'May', processed: 7100, preventedLoss: 1580 },
    { month: 'Jun', processed: 8400, preventedLoss: 1850 },
  ],
  south_west: [
    { month: 'Jan', processed: 3400, preventedLoss: 700 },
    { month: 'Feb', processed: 3900, preventedLoss: 810 },
    { month: 'Mar', processed: 4600, preventedLoss: 990 },
    { month: 'Apr', processed: 5200, preventedLoss: 1150 },
    { month: 'May', processed: 6300, preventedLoss: 1400 },
    { month: 'Jun', processed: 7400, preventedLoss: 1750 },
  ],
  south_south: [
    { month: 'Jan', processed: 2800, preventedLoss: 580 },
    { month: 'Feb', processed: 3200, preventedLoss: 690 },
    { month: 'Mar', processed: 3800, preventedLoss: 820 },
    { month: 'Apr', processed: 4400, preventedLoss: 960 },
    { month: 'May', processed: 5100, preventedLoss: 1120 },
    { month: 'Jun', processed: 6200, preventedLoss: 1350 },
  ],
  south_east: [
    { month: 'Jan', processed: 2900, preventedLoss: 600 },
    { month: 'Feb', processed: 3400, preventedLoss: 720 },
    { month: 'Mar', processed: 4000, preventedLoss: 880 },
    { month: 'Apr', processed: 4600, preventedLoss: 1040 },
    { month: 'May', processed: 5400, preventedLoss: 1250 },
    { month: 'Jun', processed: 6600, preventedLoss: 1480 },
  ],
  north_east: [
    { month: 'Jan', processed: 2100, preventedLoss: 420 },
    { month: 'Feb', processed: 2500, preventedLoss: 510 },
    { month: 'Mar', processed: 3000, preventedLoss: 640 },
    { month: 'Apr', processed: 3500, preventedLoss: 750 },
    { month: 'May', processed: 4200, preventedLoss: 910 },
    { month: 'Jun', processed: 5100, preventedLoss: 1100 },
  ],
};

const NATIONAL_MARKET_PRICES = [
  { month: 'Jan', dawanauGrains: 21000, mile12Wholesale: 18500, zakiBiamYam: 24000, abakalikiRice: 32000, bodijaTubers: 16000 },
  { month: 'Feb', dawanauGrains: 22500, mile12Wholesale: 19000, zakiBiamYam: 25500, abakalikiRice: 33500, bodijaTubers: 16500 },
  { month: 'Mar', dawanauGrains: 24000, mile12Wholesale: 21000, zakiBiamYam: 27000, abakalikiRice: 35000, bodijaTubers: 18000 },
  { month: 'Apr', dawanauGrains: 26500, mile12Wholesale: 23500, zakiBiamYam: 29000, abakalikiRice: 37500, bodijaTubers: 19500 },
  { month: 'May', dawanauGrains: 27000, mile12Wholesale: 24000, zakiBiamYam: 31000, abakalikiRice: 39000, bodijaTubers: 20500 },
  { month: 'Jun', dawanauGrains: 28000, mile12Wholesale: 24500, zakiBiamYam: 32500, abakalikiRice: 41000, bodijaTubers: 21000 },
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Morning Harvest Dispatch';
  if (hour < 17) return 'Afternoon Field Studio';
  return 'Evening Co-op Ledger';
}

export function DashboardOverview({ setView }: DashboardOverviewProps) {
  const { selectedClusterId, selectedCluster, setClusterId } = useCluster();
  const { celebrate } = useCelebration();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const currentYieldData = CLUSTER_YIELD_TRENDS[selectedClusterId] || CLUSTER_YIELD_TRENDS.all_nigeria;

  const handleSpinZone = () => {
    const others = NIGERIA_FARMING_CLUSTERS.filter((c) => c.id !== selectedClusterId);
    const pick = others[Math.floor(Math.random() * others.length)] || NIGERIA_FARMING_CLUSTERS[0];
    setClusterId(pick.id);
    celebrate(`Hopped to ${pick.shortName} · ${pick.primaryCrops.slice(0, 2).join(' & ')} Country`);
  };

  const stats = [
    {
      label: 'Active Smallholder Farmers',
      value: selectedCluster.activeFarmers.toLocaleString(),
      note: '+14% YoY',
      icon: Users,
      iconBg: 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400',
    },
    {
      label: 'Yield Processed',
      value: `${(selectedCluster.yieldProcessedTons / 1000).toFixed(1)}k Tons`,
      note: '+26% seasonal volume',
      icon: TrendingUp,
      iconBg: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400',
    },
    {
      label: 'Prevented Field Losses',
      value: `${(selectedCluster.preventedLossTons / 1000).toFixed(1)}k Tons`,
      note: '+18% spoilage saved',
      icon: Leaf,
      iconBg: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400',
    },
    {
      label: 'Co-op Reliability',
      value: `${selectedCluster.avgReliabilityScore}/100`,
      note: 'Prime repayment tier',
      icon: ShieldCheck,
      iconBg: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">
      {/* Sunlit Harvest Studio Hero Header + Illustration */}
      <header className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-400 flex items-center gap-1.5 mb-1">
              <Compass className="w-3.5 h-3.5" />
              <span>{getTimeGreeting()} · {selectedCluster.cooperativesCount} Cooperatives Active</span>
            </p>
            <h1 className="font-editorial text-3xl md:text-4xl font-semibold tracking-tight text-stone-950 dark:text-slate-100 text-balance">
              Nigerian Farming Clusters Studio
            </h1>
          </div>

          <button
            type="button"
            onClick={handleSpinZone}
            className="fun-btn inline-flex items-center gap-2 self-start md:self-auto px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 border border-amber-700/20 text-xs font-bold whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Explore Random Zone</span>
          </button>
        </div>

        {/* Tactile Cluster Selector Strip */}
        <div className="fun-surface p-2 bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-stone-500 dark:text-slate-400 px-2 flex items-center gap-1 whitespace-nowrap">
            <MapPin className="w-3.5 h-3.5" /> Zone:
          </span>

          <button
            type="button"
            onClick={() => setClusterId('all_nigeria')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5 border ${
              selectedClusterId === 'all_nigeria'
                ? 'fun-btn bg-emerald-700 text-white border-emerald-900/20'
                : 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-transparent hover:bg-stone-200/80 dark:hover:bg-slate-700'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            All Nigeria
          </button>

          {NIGERIA_FARMING_CLUSTERS.map((cluster) => (
            <button
              key={cluster.id}
              type="button"
              onClick={() => setClusterId(cluster.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all border ${
                selectedClusterId === cluster.id
                  ? 'fun-btn bg-emerald-700 text-white border-emerald-900/20'
                  : 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-transparent hover:bg-stone-200/80 dark:hover:bg-slate-700'
              }`}
            >
              {cluster.shortName}
            </button>
          ))}
        </div>
      </header>

      {/* Balanced 2-Column Cluster Spotlight + Risograph Hero Art */}
      <motion.div
        key={selectedCluster.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="fun-surface bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
      >
        <div className="lg:col-span-7 p-6 md:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 dark:text-slate-400">
              <span className="font-semibold text-emerald-800 dark:text-emerald-400">{selectedCluster.zone}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedCluster.primaryHub}</span>
            </div>
            <h2 className="font-editorial text-2xl font-semibold text-stone-950 dark:text-slate-100 text-balance">
              {selectedCluster.name}
            </h2>
            <p className="text-sm text-stone-600 dark:text-slate-400 leading-relaxed">
              {selectedCluster.description}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-stone-200 dark:border-slate-800 text-xs">
            <div>
              <span className="text-stone-500 dark:text-slate-400 font-semibold block mb-1">
                Flagship Crops &amp; States
              </span>
              <p className="text-stone-800 dark:text-slate-200 leading-relaxed">
                {selectedCluster.primaryCrops.slice(0, 5).join(' · ')}
              </p>
              <p className="text-stone-500 dark:text-slate-400 mt-1">
                {selectedCluster.states.join(', ')}
              </p>
            </div>

            <div>
              <span className="text-stone-500 dark:text-slate-400 font-semibold block mb-1">
                Rain &amp; Soil Profile
              </span>
              <p className="text-stone-800 dark:text-slate-200 leading-relaxed">
                {selectedCluster.rainfallRegime} (~<span className="font-tabular">{selectedCluster.annualRainfallMm}</span>mm/yr)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setView('regional_commons')}
              className="fun-btn inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 border border-emerald-900/20"
            >
              <Wheat className="w-3.5 h-3.5" />
              <span>Open Zone Commons &amp; Investments</span>
            </button>
            <button
              type="button"
              onClick={() => setView('marketplace')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 whitespace-nowrap shrink-0"
            >
              <span>Check Haulage Spread</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] bg-amber-50 dark:bg-slate-800 border-t lg:border-t-0 lg:border-l border-stone-200 dark:border-slate-800">
          {!heroImgFailed ? (
            <img
              src={harvestHeroImg}
              alt="Nigerian cooperative farmers harvesting cassava and golden maize near a solar cold hub"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-emerald-100 via-amber-50 to-orange-100 dark:from-emerald-950 dark:to-slate-900">
              <Sprout className="w-10 h-10 text-emerald-700 dark:text-emerald-400 mb-2" />
              <p className="font-editorial text-sm font-semibold text-stone-900 dark:text-slate-100">
                {selectedCluster.shortName} Harvest Grid
              </p>
            </div>
          )}
        </div>
      </motion.div>

      {/* Tactile Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => (
          <motion.div
            key={stat.label + selectedCluster.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04 }}
            className="fun-surface bg-white dark:bg-slate-900 p-5 rounded-2xl border border-stone-200 dark:border-slate-800 transition-colors"
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`p-2.5 rounded-xl ${stat.iconBg}`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 font-tabular">
                {stat.note}
              </span>
            </div>
            <p className="text-stone-500 dark:text-slate-400 text-xs font-medium">{stat.label}</p>
            <h3 className="font-editorial font-tabular text-2xl font-bold text-stone-950 dark:text-slate-100 mt-1">
              {stat.value}
            </h3>
          </motion.div>
        ))}
      </div>

      {/* Yield Analytics & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="lg:col-span-2 fun-surface bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 p-6 flex flex-col min-h-[380px] transition-colors"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
            <div>
              <h3 className="font-editorial text-lg font-semibold text-stone-900 dark:text-slate-100 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                Yield Intake vs Prevented Post-Harvest Losses
              </h3>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                Calibrated across {selectedCluster.shortName} harvesting cycles (Metric Tons)
              </p>
            </div>
            <span className="text-xs text-stone-500 dark:text-slate-400 font-medium font-tabular">
              2023–2024 Crop Season
            </span>
          </div>
          <div className="flex-1 w-full min-h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={currentYieldData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorProcessed" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorLoss" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.25} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                    backgroundColor: '#1e293b',
                    color: '#f8fafc',
                  }}
                  cursor={{ stroke: '#64748b', strokeWidth: 1, strokeDasharray: '3 3' }}
                  formatter={(val: number) => [`${val.toLocaleString()} Tons`, undefined]}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Area type="monotone" dataKey="processed" name="Yield Processed (Tons)" stroke="#059669" strokeWidth={3} fillOpacity={1} fill="url(#colorProcessed)" />
                <Area type="monotone" dataKey="preventedLoss" name="Prevented Losses (Tons)" stroke="#f59e0b" strokeWidth={3} fillOpacity={1} fill="url(#colorLoss)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Tactile Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="fun-surface bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 p-6 flex flex-col transition-colors"
        >
          <h3 className="font-editorial text-lg font-semibold text-stone-900 dark:text-slate-100 mb-5 flex items-center gap-2">
            <Sprout className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            Jump Into Action
          </h3>
          <div className="space-y-3 flex-1">
            <button
              onClick={() => setView('regional_commons')}
              className="fun-btn w-full group flex items-center justify-between p-3.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100/80 dark:hover:bg-amber-950/50 transition-all text-left"
            >
              <div>
                <p className="font-semibold text-sm text-stone-950 dark:text-slate-100">Local Commons &amp; Profit</p>
                <p className="text-xs text-stone-600 dark:text-slate-400">Co-op investments, tractor pool &amp; soil doses</p>
              </div>
              <ArrowRight className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
            </button>

            <button
              onClick={() => setView('farmer_registration')}
              className="fun-btn w-full group flex items-center justify-between p-3.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:border-violet-400 transition-all text-left"
            >
              <div>
                <p className="font-semibold text-sm text-stone-950 dark:text-slate-100">Farmer Registry &amp; KYC</p>
                <p className="text-xs text-stone-500 dark:text-slate-400">Onboard growers with GPS tags &amp; USSD language</p>
              </div>
              <UserPlus className="w-4 h-4 text-violet-700 dark:text-violet-400 shrink-0" />
            </button>

            <button
              onClick={() => setView('scanner')}
              className="fun-btn w-full group flex items-center justify-between p-3.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:border-teal-400 transition-all text-left"
            >
              <div>
                <p className="font-semibold text-sm text-stone-950 dark:text-slate-100">Crop Doctor Scanner</p>
                <p className="text-xs text-stone-500 dark:text-slate-400">Instant leaf checkups with 1-click samples</p>
              </div>
              <ArrowRight className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
            </button>

            <button
              onClick={() => setView('marketplace')}
              className="fun-btn w-full group flex items-center justify-between p-3.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:border-sky-400 transition-all text-left"
            >
              <div>
                <p className="font-semibold text-sm text-stone-950 dark:text-slate-100">Haulage Arbitrage</p>
                <p className="text-xs text-stone-500 dark:text-slate-400">Mile 12, Bodija &amp; Dawanau daily prices</p>
              </div>
              <ArrowRight className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
            </button>

            <button
              onClick={() => setView('ussd')}
              className="fun-btn w-full group flex items-center justify-between p-3.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:border-orange-400 transition-all text-left"
            >
              <div>
                <p className="font-semibold text-sm text-stone-950 dark:text-slate-100">Play USSD Phone (*384*77#)</p>
                <p className="text-xs text-stone-500 dark:text-slate-400">English, Pidgin, Yoruba &amp; Hausa keypad</p>
              </div>
              <ArrowRight className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
            </button>

            <button
              onClick={() => setView('credit')}
              className="fun-btn w-full group flex items-center justify-between p-3.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:border-indigo-400 transition-all text-left"
            >
              <div>
                <p className="font-semibold text-sm text-stone-950 dark:text-slate-100">Farmer Reliability &amp; Credit</p>
                <p className="text-xs text-stone-500 dark:text-slate-400">Micro-loan score gauge &amp; input vouchers</p>
              </div>
              <ArrowRight className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0" />
            </button>
          </div>
        </motion.div>
      </div>

      {/* Yield Forecasting & Harvest Window Optimization Sub-Module */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
        <YieldForecastingSubmodule />
      </motion.div>

      {/* Localized Agro-Weather & Planting Schedule Service */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <WeatherWidget />
      </motion.div>

      {/* National Commodity Market Price Corridor */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
        className="fun-surface bg-white dark:bg-slate-900 rounded-2xl border border-stone-200 dark:border-slate-800 p-6 flex flex-col min-h-[380px] transition-colors"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
          <div>
            <h3 className="font-editorial text-lg font-semibold text-stone-900 dark:text-slate-100 flex items-center gap-2">
              <Store className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              National Commodity Price Fluctuations by Flagship Hub (₦/Bag)
            </h3>
            <p className="text-xs text-stone-500 dark:text-slate-400">
              Dawanau (Kano) · Mile 12 (Lagos) · Zaki Biam (Benue) · Abakaliki (Ebonyi)
            </p>
          </div>
          <span className="text-xs text-stone-500 dark:text-slate-400 font-medium">Weekly Market Survey</span>
        </div>

        <div className="flex-1 w-full min-h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={NATIONAL_MARKET_PRICES} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.25} />
              <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} dy={10} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} tickFormatter={(val) => `₦${val / 1000}k`} />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  border: 'none',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                  backgroundColor: '#1e293b',
                  color: '#f8fafc',
                }}
                formatter={(value: number) => [`₦${value.toLocaleString()}`, undefined]}
                cursor={{ stroke: '#64748b', strokeWidth: 1, strokeDasharray: '3 3' }}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', paddingTop: '16px' }} />
              <Line type="monotone" dataKey="abakalikiRice" name="Abakaliki (SE - Rice)" stroke="#9333ea" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="zakiBiamYam" name="Zaki Biam (NC - Yam)" stroke="#d97706" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="dawanauGrains" name="Dawanau (NW - Grains)" stroke="#ec4899" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="mile12Wholesale" name="Mile 12 (SW - Starch/Veg)" stroke="#2563eb" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="bodijaTubers" name="Bodija (SW - Mixed Roots)" stroke="#059669" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </motion.div>
    </div>
  );
}
