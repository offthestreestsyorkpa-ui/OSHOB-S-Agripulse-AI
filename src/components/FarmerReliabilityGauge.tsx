import React from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, ArrowUpRight, TrendingUp, History, Sprout, CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react';

interface FarmerReliabilityGaugeProps {
  score: number; // 0 - 100
  transactionScore: number; // 0 - 50
  harvestScore: number; // 0 - 50
  onTimeRepaymentRate: number; // percentage, e.g. 100
  completedHarvestsCount: number; // e.g. 4
  harvestConsistencyPercent: number; // e.g. 96
  loanEligibilityMax: number; // in Naira, e.g. 500000
}

export function FarmerReliabilityGauge({
  score,
  transactionScore,
  harvestScore,
  onTimeRepaymentRate,
  completedHarvestsCount,
  harvestConsistencyPercent,
  loanEligibilityMax,
}: FarmerReliabilityGaugeProps) {
  // SVG Semi-circle gauge calculation
  // Radius = 85, Center = (100, 95)
  // Arc length = PI * 85 ~= 267.035
  const radius = 85;
  const arcLength = Math.PI * radius;
  const normalizedScore = Math.max(0, Math.min(100, score));
  const strokeDashoffset = arcLength * (1 - normalizedScore / 100);

  // Needle angle from -90 deg (left, 0%) to +90 deg (right, 100%)
  const needleAngle = -90 + (normalizedScore / 100) * 180;

  const getTierDetails = (s: number) => {
    if (s >= 90) {
      return {
        tier: 'Tier 1: Prime',
        label: 'Excellent Reliability',
        colorClass: 'text-emerald-600 dark:text-emerald-400',
        badgeClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        verdict: 'Pre-Approved (Instant Disbursement)',
        decisionColor: 'text-emerald-600 dark:text-emerald-400',
        interestRate: '3.5%',
        riskLevel: 'Low Risk',
        icon: CheckCircle2,
      };
    }
    if (s >= 75) {
      return {
        tier: 'Tier 2: Standard',
        label: 'Good Standing',
        colorClass: 'text-blue-600 dark:text-blue-400',
        badgeClass: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
        verdict: 'Standard Micro-Loan Eligible',
        decisionColor: 'text-blue-600 dark:text-blue-400',
        interestRate: '4.8%',
        riskLevel: 'Moderate-Low',
        icon: CheckCircle2,
      };
    }
    if (s >= 60) {
      return {
        tier: 'Tier 3: Conditional',
        label: 'Fair Standing',
        colorClass: 'text-amber-600 dark:text-amber-400',
        badgeClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        verdict: 'Co-Guarantee Required',
        decisionColor: 'text-amber-600 dark:text-amber-400',
        interestRate: '6.2%',
        riskLevel: 'Moderate Risk',
        icon: AlertTriangle,
      };
    }
    return {
      tier: 'Tier 4: High Risk',
      label: 'Insufficient Consistency',
      colorClass: 'text-rose-600 dark:text-rose-400',
      badgeClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      verdict: 'Restricted (Input Voucher Only)',
      decisionColor: 'text-rose-600 dark:text-rose-400',
      interestRate: 'N/A',
      riskLevel: 'High Risk',
      icon: XCircle,
    };
  };

  const tier = getTierDetails(normalizedScore);
  const TierIcon = tier.icon;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm transition-colors">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800/60">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base leading-tight">Farmer Reliability Score</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Aggregating ledger transactions & harvest consistency</p>
          </div>
        </div>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${tier.badgeClass}`}>
          {tier.tier}
        </span>
      </div>

      {/* SVG Radial Gauge */}
      <div className="flex flex-col items-center justify-center pt-2 pb-1 relative">
        <div className="relative w-64 h-36 flex items-center justify-center">
          <svg className="w-64 h-36 overflow-visible" viewBox="0 0 200 115">
            <defs>
              <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f43f5e" />     {/* Rose */}
                <stop offset="35%" stopColor="#f59e0b" />    {/* Amber */}
                <stop offset="70%" stopColor="#3b82f6" />    {/* Blue */}
                <stop offset="100%" stopColor="#10b981" />   {/* Emerald */}
              </linearGradient>
              <filter id="gaugeShadow" x="-10%" y="-10%" width="120%" height="120%">
                <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.15" />
              </filter>
            </defs>

            {/* Background Track Arc */}
            <path
              d="M 15 100 A 85 85 0 0 1 185 100"
              fill="none"
              stroke="currentColor"
              strokeWidth="14"
              strokeLinecap="round"
              className="text-slate-100 dark:text-slate-800"
            />

            {/* Scale Tick Markers */}
            <g className="text-slate-300 dark:text-slate-700 text-[7px] font-semibold select-none">
              <text x="12" y="112" textAnchor="middle">0</text>
              <text x="50" y="38" textAnchor="middle">40</text>
              <text x="100" y="24" textAnchor="middle">70</text>
              <text x="150" y="38" textAnchor="middle">90</text>
              <text x="188" y="112" textAnchor="middle">100</text>
            </g>

            {/* Active Colored Progress Arc */}
            <path
              d="M 15 100 A 85 85 0 0 1 185 100"
              fill="none"
              stroke="url(#gaugeGradient)"
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={arcLength}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-700 ease-out"
              filter="url(#gaugeShadow)"
            />

            {/* Center Pivot Base */}
            <circle cx="100" cy="100" r="7" className="fill-slate-700 dark:fill-slate-200" />
            <circle cx="100" cy="100" r="3.5" className="fill-white dark:fill-slate-900" />

            {/* Needle Pointer */}
            <g
              transform={`rotate(${needleAngle} 100 100)`}
              className="transition-transform duration-700 ease-out"
            >
              <line
                x1="100"
                y1="100"
                x2="100"
                y2="28"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                className="text-slate-800 dark:text-slate-100"
              />
              <circle cx="100" cy="28" r="3.5" className="fill-emerald-500" />
            </g>
          </svg>

          {/* Central Score Typography */}
          <div className="absolute top-16 left-0 right-0 flex flex-col items-center justify-center text-center">
            <div className="flex items-baseline gap-1">
              <span className={`text-4xl font-black tracking-tight ${tier.colorClass}`}>
                {normalizedScore}
              </span>
              <span className="text-sm font-semibold text-slate-400 dark:text-slate-500">/100</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1 mt-0.5">
              <TierIcon className="w-3.5 h-3.5 inline" />
              {tier.label}
            </span>
          </div>
        </div>

        {/* Evaluation Verdict Pill */}
        <div className="w-full mt-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Micro-Loan Verdict:</span>
            <span className={`text-xs font-bold ${tier.decisionColor}`}>{tier.verdict}</span>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">Cap: </span>
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">₦{loanEligibilityMax.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Aggregated Score Breakdown Grid */}
      <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
        {/* Component 1: Transaction History */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <History className="w-3.5 h-3.5 text-indigo-500" />
              <span>Transactions</span>
            </div>
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
              {transactionScore}<span className="text-[10px] text-slate-400">/50 pts</span>
            </span>
          </div>
          {/* Progress bar */}
          <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden mb-2">
            <div
              className="bg-indigo-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${(transactionScore / 50) * 100}%` }}
            />
          </div>
          <div className="space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex justify-between">
              <span>Repayments:</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">{onTimeRepaymentRate}% On-Time</span>
            </div>
            <div className="flex justify-between">
              <span>Ledger Weight:</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">50% Impact</span>
            </div>
          </div>
        </div>

        {/* Component 2: Harvest Consistency */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Sprout className="w-3.5 h-3.5 text-emerald-500" />
              <span>Harvest Consistency</span>
            </div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {harvestScore}<span className="text-[10px] text-slate-400">/50 pts</span>
            </span>
          </div>
          {/* Progress bar */}
          <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden mb-2">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${(harvestScore / 50) * 100}%` }}
            />
          </div>
          <div className="space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex justify-between">
              <span>Fulfillment:</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">{harvestConsistencyPercent}% Quota</span>
            </div>
            <div className="flex justify-between">
              <span>Verified Cycles:</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">{completedHarvestsCount} Seasons</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
