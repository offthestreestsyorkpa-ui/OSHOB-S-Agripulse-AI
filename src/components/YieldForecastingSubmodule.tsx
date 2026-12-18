import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  TrendingUp, Calendar, ArrowUpRight, ArrowDownRight, ShieldCheck, 
  Sprout, Store, DollarSign, Clock, AlertTriangle, Sparkles, CheckCircle2, 
  Warehouse, Scale, Info, Sliders, ChevronRight
} from 'lucide-react';
import {
  ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, 
  CartesianGrid, Tooltip, Legend, ReferenceArea, ReferenceLine
} from 'recharts';
import { useCluster } from '../context/ClusterContext';
import { getCropForecastsForCluster, CropYieldForecast } from '../data/yieldForecastingData';

export function YieldForecastingSubmodule() {
  const { selectedClusterId, selectedCluster } = useCluster();
  
  // Retrieve available crops for current cluster
  const availableCrops = useMemo(() => {
    return getCropForecastsForCluster(selectedClusterId);
  }, [selectedClusterId]);

  // Selected crop within cluster
  const [selectedCropId, setSelectedCropId] = useState<string>(() => {
    return availableCrops[0]?.cropId || '';
  });

  // Ensure selected crop is valid when cluster switches
  const activeCrop: CropYieldForecast = useMemo(() => {
    const found = availableCrops.find(c => c.cropId === selectedCropId);
    return found || availableCrops[0];
  }, [availableCrops, selectedCropId]);

  // Simulator state: batch volume in Metric Tons
  const [simulatorVolumeTons, setSimulatorVolumeTons] = useState<number>(50);
  const [selectedScenario, setSelectedScenario] = useState<'optimal' | 'glut' | 'storage'>('optimal');

  // Calculation for simulator
  const simResults = useMemo(() => {
    const optimalGross = simulatorVolumeTons * activeCrop.optimalWindow.pricePerTonAtWindow;
    const glutGross = simulatorVolumeTons * activeCrop.glutWindow.pricePerTonAtGlut;
    const storageGross = simulatorVolumeTons * activeCrop.postHarvestArbitrage.targetPricePerTon;
    const storageCosts = simulatorVolumeTons * activeCrop.postHarvestArbitrage.storageCostEstPerTon;
    const storageNet = storageGross - storageCosts;

    const bagCount = simulatorVolumeTons * 10; // 10 x 100kg bags per Ton
    
    return {
      optimal: {
        gross: optimalGross,
        net: optimalGross,
        pricePerBag: activeCrop.optimalWindow.pricePerBag,
        deltaVsGlut: optimalGross - glutGross,
        deltaPercent: activeCrop.optimalWindow.premiumVsGlutPercent,
        risk: 'Low Risk (High Early Demand)',
      },
      glut: {
        gross: glutGross,
        net: glutGross,
        pricePerBag: activeCrop.glutWindow.pricePerBagAtGlut,
        deltaVsGlut: 0,
        deltaPercent: -activeCrop.glutWindow.glutDropPercent,
        risk: 'High Market Glut / Price Suppression',
      },
      storage: {
        gross: storageGross,
        net: storageNet,
        pricePerBag: Math.round(activeCrop.postHarvestArbitrage.targetPricePerTon / 10),
        deltaVsGlut: storageNet - glutGross,
        deltaPercent: Math.round(((storageNet - glutGross) / glutGross) * 100),
        storageCosts,
        risk: 'Moderate (Requires Hermetic Discipline)',
      }
    };
  }, [simulatorVolumeTons, activeCrop]);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-100 dark:border-slate-800 shadow-sm space-y-8 transition-colors">
      {/* Submodule Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider mb-1.5">
            <Sparkles className="w-4 h-4" />
            <span>AI Predictive Yield & Price Arbitrage Intelligence</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Yield Forecasting & Harvest Window Optimization
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Historical yield trends & multi-channel commodity forecasting for <strong className="text-slate-700 dark:text-slate-200">{selectedCluster.name}</strong> to lock peak co-op pricing before regional gluts.
          </p>
        </div>

        {/* Crop Selection Pills */}
        <div className="flex flex-wrap items-center gap-2 bg-slate-50 dark:bg-slate-800/70 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 self-start lg:self-auto">
          {availableCrops.map((crop) => (
            <button
              key={crop.cropId}
              onClick={() => setSelectedCropId(crop.cropId)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                activeCrop.cropId === crop.cropId
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sprout className="w-3.5 h-3.5" />
              <span>{crop.cropName}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Key Harvest Negotiation Indicators Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Recommended Optimal Harvest Window */}
        <div className="bg-emerald-50/70 dark:bg-emerald-950/40 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Optimal Harvest Window
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200">
                Recommended
              </span>
            </div>
            <p className="text-xl font-black text-emerald-900 dark:text-emerald-100 mt-1">
              {activeCrop.optimalWindow.startDate} – {activeCrop.optimalWindow.endDate}
            </p>
            <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5 font-medium">
              {activeCrop.optimalWindow.timingLabel}
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between text-[11px]">
            <span className="text-emerald-600 dark:text-emerald-400">Pre-Glut Premium</span>
            <span className="font-black text-emerald-700 dark:text-emerald-300">+{activeCrop.optimalWindow.premiumVsGlutPercent}%</span>
          </div>
        </div>

        {/* 2. Peak Farm-Gate Target Price */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-emerald-500" /> Target Price at Window
              </span>
              <span className="text-[10px] text-slate-400">Per {activeCrop.unit}</span>
            </div>
            <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">
              ₦{activeCrop.optimalWindow.pricePerBag.toLocaleString()}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ₦{activeCrop.optimalWindow.pricePerTonAtWindow.toLocaleString()} / Metric Ton
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Glut Floor Rate:</span>
            <span className="font-semibold text-rose-600 dark:text-rose-400">₦{activeCrop.glutWindow.pricePerBagAtGlut.toLocaleString()}</span>
          </div>
        </div>

        {/* 3. Glut Contraction Period */}
        <div className="bg-rose-50/60 dark:bg-rose-950/30 p-4 rounded-2xl border border-rose-200 dark:border-rose-900/50 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-rose-700 dark:text-rose-400 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Market Glut Danger Zone
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200">
                Avoid Bulk Dumping
              </span>
            </div>
            <p className="text-lg font-black text-rose-900 dark:text-rose-100 mt-1">
              {activeCrop.glutWindow.startDate} – {activeCrop.glutWindow.endDate}
            </p>
            <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">
              Anticipated price drop: <strong className="font-bold">-{activeCrop.glutWindow.glutDropPercent}%</strong>
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-rose-200/80 dark:border-rose-900/50 flex items-center justify-between text-[11px]">
            <span className="text-rose-600 dark:text-rose-400">Mass Market Inflow:</span>
            <span className="font-semibold text-rose-700 dark:text-rose-300">Peak Regional Supply</span>
          </div>
        </div>

        {/* 4. Co-op Arbitrage Advantage */}
        <div className="bg-indigo-50/70 dark:bg-indigo-950/40 p-4 rounded-2xl border border-indigo-200 dark:border-indigo-800/60 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-indigo-700 dark:text-indigo-400 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" /> Co-op Value Captured
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200">
                100T Batch
              </span>
            </div>
            <p className="text-2xl font-black text-indigo-900 dark:text-indigo-100 mt-1">
              +₦{(activeCrop.optimalWindow.arbitrageGainNaira / 1000000).toFixed(1)}M
            </p>
            <p className="text-xs text-indigo-700 dark:text-indigo-300 mt-0.5">
              Net gain vs selling into peak market glut
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-indigo-200/80 dark:border-indigo-800/60 flex items-center justify-between text-[11px]">
            <span className="text-indigo-600 dark:text-indigo-400">Storage Alternative:</span>
            <span className="font-bold text-indigo-700 dark:text-indigo-300">+{Math.round((activeCrop.postHarvestArbitrage.netArbitrageGainPerTon / activeCrop.glutWindow.pricePerTonAtGlut) * 100)}% in {activeCrop.postHarvestArbitrage.targetSaleMonth.split(' ')[0]}</span>
          </div>
        </div>
      </div>

      {/* Main Interactive Dual Chart: Historical vs Forecasted Yield & Pricing Curves */}
      <div className="bg-slate-50 dark:bg-slate-850 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Yield Forecast vs. Commodity Price Trajectory ({activeCrop.cropName})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Notice how commodity prices sharply inverse during peak supply months. The shaded green band marks the early window where price negotiations peak.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <span className="w-3 h-3 rounded-full bg-emerald-500"></span> Projected Yield (Tons)
            </span>
            <span className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
              <span className="w-3 h-1 bg-indigo-500 rounded-sm"></span> Price (₦/Ton)
            </span>
          </div>
        </div>

        {/* Chart Viewport */}
        <div className="w-full h-80 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={activeCrop.monthlyTrends} margin={{ top: 20, right: 20, left: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="yieldForecastGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.02}/>
                </linearGradient>
                <linearGradient id="yieldHistGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.25}/>
                  <stop offset="95%" stopColor="#94a3b8" stopOpacity={0.02}/>
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
              
              <XAxis 
                dataKey="month" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 12, fill: '#94a3b8' }} 
                dy={10} 
              />
              
              {/* Left Y Axis: Yield in Tons */}
              <YAxis 
                yAxisId="yieldAxis"
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(val) => `${(val / 1000).toFixed(0)}k T`}
              />

              {/* Right Y Axis: Price in ₦/Ton */}
              <YAxis 
                yAxisId="priceAxis"
                orientation="right"
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 11, fill: '#818cf8' }}
                tickFormatter={(val) => `₦${(val / 1000).toFixed(0)}k`}
              />

              <Tooltip
                contentStyle={{
                  borderRadius: '16px',
                  border: 'none',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                  backgroundColor: '#0f172a',
                  color: '#f8fafc',
                  padding: '12px 16px',
                }}
                formatter={(val: number, name: string) => {
                  if (name === 'Projected Price (₦/Ton)') return [`₦${val.toLocaleString()}`, name];
                  return [`${val.toLocaleString()} Tons`, name];
                }}
                labelFormatter={(label) => `Month: ${label}`}
              />

              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '16px' }} />

              {/* Historical Baseline Area */}
              <Area 
                yAxisId="yieldAxis"
                type="monotone" 
                dataKey="historicalYieldTons" 
                name="Historical Baseline (Tons)" 
                stroke="#64748b" 
                strokeWidth={1.5}
                strokeDasharray="4 4"
                fill="url(#yieldHistGrad)" 
              />

              {/* Forecasted Yield Area */}
              <Area 
                yAxisId="yieldAxis"
                type="monotone" 
                dataKey="projectedYieldTons" 
                name="Projected Yield (Tons)" 
                stroke="#10b981" 
                strokeWidth={3} 
                fill="url(#yieldForecastGrad)" 
              />

              {/* Price Line */}
              <Line 
                yAxisId="priceAxis"
                type="monotone" 
                dataKey="projectedPricePerTon" 
                name="Projected Price (₦/Ton)" 
                stroke="#6366f1" 
                strokeWidth={3} 
                dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                activeDot={{ r: 7 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800">
          <span>* Projected tonnage calibrated from satellite NDVI vegetation density, seed registration records & NiMet rainfall models.</span>
          <span className="font-semibold text-emerald-600 dark:text-emerald-400">Confidence Interval: 94.2%</span>
        </div>
      </div>

      {/* Strategic Playbook & Negotiation Tactics for Field Agents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Card: Co-op Negotiation Tactics & Anchor Off-takers */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Scale className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Off-Taker Price Negotiation Tactics
            </h3>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              Agent Playbook
            </span>
          </div>

          <div className="space-y-2.5">
            {activeCrop.negotiationTactics.map((tactic, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                <span>{tactic}</span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
              Active Anchor Off-Takers Contracting in this Cluster:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {activeCrop.anchorOfftakers.map((offtaker, idx) => (
                <span key={idx} className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {offtaker}
                </span>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              <strong>Quality Mandate:</strong> {activeCrop.qualityBenchmark}
            </p>
          </div>
        </div>

        {/* Right Card: Interactive Harvest Timing & Profit Simulator */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              Interactive Harvest Timing Simulator
            </h3>
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {simulatorVolumeTons} Metric Tons ({simulatorVolumeTons * 10} Bags)
            </span>
          </div>

          {/* Volume Slider */}
          <div>
            <div className="flex justify-between text-xs text-slate-500 mb-1">
              <span>Batch Volume (Metric Tons)</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{simulatorVolumeTons} Tons</span>
            </div>
            <input
              type="range"
              min={10}
              max={300}
              step={10}
              value={simulatorVolumeTons}
              onChange={(e) => setSimulatorVolumeTons(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
            />
            <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
              <span>10 Tons (Single Truck)</span>
              <span>300 Tons (Cluster Aggregation)</span>
            </div>
          </div>

          {/* Timing Strategy Scenario Selectors */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setSelectedScenario('optimal')}
              className={`p-2.5 rounded-xl text-left border transition-all ${
                selectedScenario === 'optimal'
                  ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-500 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-500'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span className="text-[10px] uppercase font-bold block text-emerald-600 dark:text-emerald-400">Strategy A</span>
              <span className="text-xs font-bold block">Early Window</span>
              <span className="text-[10px] text-slate-500">+{activeCrop.optimalWindow.premiumVsGlutPercent}% Premium</span>
            </button>

            <button
              onClick={() => setSelectedScenario('glut')}
              className={`p-2.5 rounded-xl text-left border transition-all ${
                selectedScenario === 'glut'
                  ? 'bg-rose-50 dark:bg-rose-950/70 border-rose-500 text-rose-900 dark:text-rose-100 ring-1 ring-rose-500'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span className="text-[10px] uppercase font-bold block text-rose-600 dark:text-rose-400">Strategy B</span>
              <span className="text-xs font-bold block">Mass Glut</span>
              <span className="text-[10px] text-slate-500">Baseline Lowest</span>
            </button>

            <button
              onClick={() => setSelectedScenario('storage')}
              className={`p-2.5 rounded-xl text-left border transition-all ${
                selectedScenario === 'storage'
                  ? 'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-500 text-indigo-900 dark:text-indigo-100 ring-1 ring-indigo-500'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span className="text-[10px] uppercase font-bold block text-indigo-600 dark:text-indigo-400">Strategy C</span>
              <span className="text-xs font-bold block">Hermetic Store</span>
              <span className="text-[10px] text-slate-500">Off-Season Surge</span>
            </button>
          </div>

          {/* Scenario Payoff Breakdown */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500 dark:text-slate-400">Target Net Payout:</span>
              <span className="text-base font-black text-slate-900 dark:text-slate-100">
                ₦{simResults[selectedScenario].net.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500 dark:text-slate-400">Realized Rate per {activeCrop.unit}:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                ₦{simResults[selectedScenario].pricePerBag.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500 dark:text-slate-400">Value Delta vs Market Glut:</span>
              <span className={`font-bold ${
                simResults[selectedScenario].deltaVsGlut > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
              }`}>
                {simResults[selectedScenario].deltaVsGlut > 0 
                  ? `+₦${simResults[selectedScenario].deltaVsGlut.toLocaleString()} (+${simResults[selectedScenario].deltaPercent}%)` 
                  : '₦0 (Baseline)'}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 dark:text-slate-400">Risk Assessment:</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {simResults[selectedScenario].risk}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
