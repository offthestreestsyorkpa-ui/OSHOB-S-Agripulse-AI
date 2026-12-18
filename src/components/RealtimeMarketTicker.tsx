import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Store,
  Clock,
  Fuel,
  Sparkles,
  Wifi,
  WifiOff,
  Layers,
  ExternalLink,
  SearchCheck,
  AlertCircle,
} from 'lucide-react';
import { RealtimeMarketPricesResponse, CommodityMarketTrend, DailyMarketQuote } from '../types';

interface RealtimeMarketTickerProps {
  marketData: RealtimeMarketPricesResponse | null;
  selectedProduceId: string;
  onSelectProduce: (produceId: string) => void;
  isLoading: boolean;
  isVerifying?: boolean;
  verifyError?: string | null;
  isOffline: boolean;
  onRefresh: () => void;
  onVerifyLive?: () => void;
  lastSyncTime: string;
}

export function RealtimeMarketTicker({
  marketData,
  selectedProduceId,
  onSelectProduce,
  isLoading,
  isVerifying = false,
  verifyError = null,
  isOffline,
  onRefresh,
  onVerifyLive,
  lastSyncTime,
}: RealtimeMarketTickerProps) {
  if (!marketData || !marketData.commodities) {
    return null;
  }

  const commodities = marketData.commodities;
  const activeCommodity: CommodityMarketTrend | undefined = commodities[selectedProduceId] || commodities.cassava;
  const dieselRate = marketData.dieselPriceNairaPerLitre || marketData.fuelPriceIndexNairaPerLitre || 1180;
  const pmsRate = marketData.pmsPriceNairaPerLitre || 960;

  // The 3 primary target regional wholesale markets specified in user prompt
  const keyMarketIds = ['mile_12', 'bodija', 'dawanau'];
  
  const keyQuotes = activeCommodity?.marketQuotes.filter(q => keyMarketIds.includes(q.marketId)) || [];
  const otherQuotes = activeCommodity?.marketQuotes.filter(q => !keyMarketIds.includes(q.marketId)) || [];

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 p-6 shadow-xs space-y-6 transition-colors">
      {/* Header bar with Live Ticker Status & Refresh Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              {isOffline ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-500" />
                  Offline Cached Benchmarks Active
                </>
              ) : marketData.isSearchVerified ? (
                <>
                  <SearchCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Search-Verified Nigerian Market &amp; Diesel Feed
                </>
              ) : (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Real-Time Wholesale Market Feed Active
                </>
              )}
            </span>
            <span className="hidden sm:inline text-xs text-slate-300 dark:text-slate-700">•</span>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 font-tabular">
              Diesel AGO: ₦{dieselRate.toLocaleString()}/L · PMS: ₦{pmsRate.toLocaleString()}/L
            </span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Daily Produce Spot Prices &amp; Interstate Arbitrage Ticker
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <div className="text-right hidden sm:block mr-1">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1">
              <Clock className="w-3 h-3 text-slate-400" />
              <span>{activeCommodity?.lastUpdated || lastSyncTime}</span>
            </div>
            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-tabular flex items-center justify-end gap-1">
              <Fuel className="w-3 h-3" />
              <span>AGO ₦{dieselRate.toLocaleString()}/L · PMS ₦{pmsRate.toLocaleString()}/L</span>
            </div>
          </div>

          {onVerifyLive && !isOffline && (
            <button
              type="button"
              onClick={onVerifyLive}
              disabled={isVerifying || isLoading}
              className="fun-btn flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold transition-all disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              title="Use Google Search Grounding to fetch today's Nigerian market & diesel pump quotes"
            >
              <SearchCheck className={`w-3.5 h-3.5 ${isVerifying ? 'animate-spin' : ''}`} />
              <span>{isVerifying ? 'Verifying Today...' : 'Verify Live Rates & Diesel'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading || isVerifying}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 rounded-xl text-xs font-semibold transition-all border border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            title="Fetch latest spot quotes"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
            <span>{isLoading ? 'Syncing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {verifyError && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400" />
          <span>{verifyError}</span>
        </div>
      )}

      {/* Produce Selector Tabs: Cassava, Maize, Yam */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Select Target Commodity:
          </label>
          {activeCommodity && (
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              National Spot Avg: <strong className="text-slate-900 dark:text-slate-100 font-semibold">₦{activeCommodity.nationalAvgPrice.toLocaleString()}</strong> /{activeCommodity.unitLabel}
              <span className={`ml-1.5 font-bold ${activeCommodity.national24hChange >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {activeCommodity.national24hChange >= 0 ? '+' : ''}{activeCommodity.national24hChange}%
              </span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {Object.values(commodities).map((item) => {
            const isSelected = selectedProduceId === item.produceId;
            return (
              <button
                key={item.produceId}
                onClick={() => onSelectProduce(item.produceId)}
                className={`p-3.5 rounded-2xl border text-left transition-all relative overflow-hidden ${
                  isSelected
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-500 dark:border-emerald-600 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-100/70 dark:bg-emerald-900/60 px-2 py-0.5 rounded-md">
                      {item.category}
                    </span>
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm mt-1.5">
                      {item.produceName}
                    </h3>
                  </div>
                  <div className={`flex items-center text-xs font-bold ${item.national24hChange >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {item.national24hChange >= 0 ? (
                      <TrendingUp className="w-3.5 h-3.5 mr-0.5 inline" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5 mr-0.5 inline" />
                    )}
                    {item.national24hChange >= 0 ? '+' : ''}{item.national24hChange}%
                  </div>
                </div>

                <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px]">Farmgate Base:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">₦{item.defaultFarmgateBenchmark.toLocaleString()}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary Regional Market Spot Quotes Grid (Mile 12, Bodija, Dawanau) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Store className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Key Regional Market Daily Rates ({activeCommodity?.produceName})</span>
          </div>
          <span className="text-[11px] text-slate-400">Values update real-time via API</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {keyQuotes.map((quote) => (
            <MarketSpotCard key={quote.marketId} quote={quote} unitLabel={activeCommodity?.unitLabel || 'unit'} isPrimary />
          ))}
        </div>

        {/* Secondary hubs expandable/visible */}
        {otherQuotes.length > 0 && (
          <div className="pt-2">
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500 block mb-2">
              Other Regional Terminals ({otherQuotes.map(q => q.shortName).join(', ')}):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {otherQuotes.map((quote) => (
                <MarketSpotCard key={quote.marketId} quote={quote} unitLabel={activeCommodity?.unitLabel || 'unit'} isPrimary={false} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Market Sentiment & Intelligence Note */}
      {activeCommodity && (
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2.5 text-xs">
          <div className="flex items-start gap-3">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Daily Trading Desk &amp; Diesel Haulage Intelligence:
              </span>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                {activeCommodity.driverAnalysis} {activeCommodity.marketSentiment}
              </p>
              {marketData.haulageBenchmarkNote && (
                <p className="text-emerald-800 dark:text-emerald-300 font-medium pt-0.5">
                  {marketData.haulageBenchmarkNote}
                </p>
              )}
            </div>
          </div>

          {marketData.verifiedSources && marketData.verifiedSources.length > 0 && (
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Verified Search Sources:
              </span>
              {marketData.verifiedSources.map((src, idx) => (
                <a
                  key={`${src.url}_${idx}`}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline max-w-[230px]"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface MarketSpotCardProps {
  key?: string;
  quote: DailyMarketQuote;
  unitLabel: string;
  isPrimary: boolean;
}

function MarketSpotCard({ quote, unitLabel, isPrimary }: MarketSpotCardProps) {
  const isPositive = quote.change24hNaira >= 0;
  
  // Calculate relative sparkline heights
  const minPrice = Math.min(...quote.weeklyTrend.map(t => t.price));
  const maxPrice = Math.max(...quote.weeklyTrend.map(t => t.price));
  const priceRange = Math.max(1, maxPrice - minPrice);

  return (
    <div className={`p-4 rounded-2xl border transition-all ${
      isPrimary 
        ? 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200/90 dark:border-slate-700/80 hover:border-emerald-400 dark:hover:border-emerald-600'
        : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800'
    }`}>
      <div className="flex items-start justify-between mb-2">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {quote.state}
          </span>
          <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
            {quote.shortName}
          </h4>
        </div>
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
          quote.supplyVolume === 'Constrained' 
            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400' 
            : quote.supplyVolume === 'Abundant' 
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400' 
              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
        }`}>
          {quote.supplyVolume} Supply
        </span>
      </div>

      <div className="flex items-baseline justify-between mb-3">
        <div className="text-xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
          ₦{quote.currentPrice.toLocaleString()}
          <span className="text-xs font-normal text-slate-400 ml-1">/{unitLabel}</span>
        </div>

        <div className={`text-xs font-bold flex items-center ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
          {isPositive ? <TrendingUp className="w-3.5 h-3.5 mr-0.5" /> : <TrendingDown className="w-3.5 h-3.5 mr-0.5" />}
          <span>{isPositive ? '+' : ''}{quote.change24hPercent}%</span>
        </div>
      </div>

      {/* 7-Day Trend Sparkline Bars */}
      <div className="space-y-1.5 pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
        <div className="flex items-center justify-between text-[10px] text-slate-400">
          <span>7-Day Spot Trend</span>
          <span>Day Range: ₦{quote.low24h.toLocaleString()} - ₦{quote.high24h.toLocaleString()}</span>
        </div>
        
        <div className="flex items-end gap-1.5 h-8 pt-1">
          {quote.weeklyTrend.map((t, idx) => {
            const heightPercent = 25 + Math.round(((t.price - minPrice) / priceRange) * 75);
            const isToday = idx === quote.weeklyTrend.length - 1;
            return (
              <div 
                key={t.day} 
                className="flex-1 flex flex-col items-center gap-0.5 group relative"
              >
                <div 
                  className={`w-full rounded-xs transition-all ${
                    isToday 
                      ? 'bg-emerald-600 dark:bg-emerald-500' 
                      : 'bg-slate-300 dark:bg-slate-700 group-hover:bg-slate-400'
                  }`}
                  style={{ height: `${heightPercent}%` }}
                />
                <span className="text-[9px] text-slate-400 scale-90">{t.day[0]}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
