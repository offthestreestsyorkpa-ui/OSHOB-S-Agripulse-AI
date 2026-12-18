import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { 
  MapPin, 
  Truck, 
  Calculator, 
  DollarSign, 
  Store, 
  Compass, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  Layers,
  Sparkles,
  Info,
  RotateCcw
} from 'lucide-react';
import { useCluster } from '../context/ClusterContext';
import { NIGERIA_FARMING_CLUSTERS, getClusterById } from '../data/nigeriaClusters';
import { FarmingClusterId, RealtimeMarketPricesResponse, CommodityMarketTrend, DailyMarketQuote } from '../types';
import { fetchRealtimeMarketPrices, getCachedMarketPrices, verifyLiveMarketPrices } from '../services/marketPriceService';
import { RealtimeMarketTicker } from './RealtimeMarketTicker';
import { useCelebration } from './HarvestBurst';
import marketTruckImg from '../assets/images/market_truck_emblem_1797436784693.jpg';

interface Vehicle {
  id: string;
  name: string;
  capacityBags: number;
  fuelRatePerKm: number;
  fuelType: 'pms' | 'diesel';
  agberoTollPerTrip: number;
  description: string;
}

const VEHICLES: Vehicle[] = [
  { id: 'keke', name: 'Cargo Tricycle (Keke)', capacityBags: 10, fuelRatePerKm: 150, fuelType: 'pms', agberoTollPerTrip: 800, description: 'Short intra-state & village feeder haulage' },
  { id: 'danfo', name: 'Pickup Van / Danfo', capacityBags: 30, fuelRatePerKm: 260, fuelType: 'pms', agberoTollPerTrip: 2500, description: 'Intra-state & border market transport' },
  { id: 'dyna', name: '3-Tonne Truck (Dyna)', capacityBags: 100, fuelRatePerKm: 420, fuelType: 'diesel', agberoTollPerTrip: 6000, description: 'Medium interstate corridor haulage' },
  { id: 'heavy', name: '15-Tonne Long-Haul (Man Diesel)', capacityBags: 320, fuelRatePerKm: 750, fuelType: 'diesel', agberoTollPerTrip: 15000, description: 'Inter-regional North-South bulk haulage' },
];

// Map default cluster to typical staple produce
const CLUSTER_DEFAULT_PRODUCE: Record<string, string> = {
  south_west: 'cassava',
  north_west: 'maize',
  north_central: 'yam',
  south_east: 'cassava',
  south_south: 'cassava',
  north_east: 'maize',
};

export function Marketplace() {
  const { selectedClusterId, setClusterId } = useCluster();
  const { celebrate } = useCelebration();
  const [truckImgFailed, setTruckImgFailed] = useState(false);

  const initialOriginKey = selectedClusterId === 'all_nigeria' ? 'south_west' : selectedClusterId;
  const [activeOriginKey, setActiveOriginKey] = useState<string>(initialOriginKey);
  const [selectedProduceId, setSelectedProduceId] = useState<string>(CLUSTER_DEFAULT_PRODUCE[initialOriginKey] || 'cassava');

  // Real-time market API state
  const [marketData, setMarketData] = useState<RealtimeMarketPricesResponse>(() => getCachedMarketPrices());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>('Live Synced');

  // Calculator inputs
  const [bags, setBags] = useState<number>(50);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('danfo');
  const [farmgatePrice, setFarmgatePrice] = useState<number>(20000);

  // Load real-time market quotes from server API
  const loadMarketPrices = async (produceId?: string) => {
    setIsLoading(true);
    try {
      const { data, isFromCache } = await fetchRealtimeMarketPrices(produceId || selectedProduceId);
      setMarketData(data);
      setIsOffline(isFromCache);
      setLastSyncTime(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) + ' WAT');
    } catch (e) {
      console.error('Error fetching market prices:', e);
      setIsOffline(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyLiveRates = async () => {
    setIsVerifying(true);
    setVerifyError(null);
    try {
      const verified = await verifyLiveMarketPrices(selectedProduceId);
      setMarketData(verified);
      setIsOffline(false);
      setLastSyncTime(verified.verifiedAt || 'Search Verified');
      celebrate('Wholesale market & diesel rates verified via live Google Search!');
    } catch (err: any) {
      setVerifyError(err?.message || 'Unable to verify live rates right now.');
    } finally {
      setIsVerifying(false);
    }
  };

  useEffect(() => {
    loadMarketPrices(selectedProduceId);
  }, [selectedProduceId]);

  // Sync origin when global cluster changes
  useEffect(() => {
    if (selectedClusterId !== 'all_nigeria' && selectedClusterId !== activeOriginKey) {
      setActiveOriginKey(selectedClusterId);
      if (CLUSTER_DEFAULT_PRODUCE[selectedClusterId]) {
        setSelectedProduceId(CLUSTER_DEFAULT_PRODUCE[selectedClusterId]);
      }
    }
  }, [selectedClusterId]);

  // Active commodity trend data from real-time API
  const activeCommodity: CommodityMarketTrend | undefined = 
    marketData?.commodities?.[selectedProduceId] || marketData?.commodities?.cassava;

  // Initialize or update farmgate price benchmark when commodity changes
  useEffect(() => {
    if (activeCommodity) {
      setFarmgatePrice(activeCommodity.defaultFarmgateBenchmark);
    }
  }, [activeCommodity?.produceId, activeCommodity?.defaultFarmgateBenchmark]);

  const selectedVehicle = VEHICLES.find(v => v.id === selectedVehicleId) || VEHICLES[1];
  const liveDieselPrice = marketData?.dieselPriceNairaPerLitre || marketData?.fuelPriceIndexNairaPerLitre || 1180;
  const livePmsPrice = marketData?.pmsPriceNairaPerLitre || 960;
  const fuelScalingFactor =
    selectedVehicle.fuelType === 'diesel' ? liveDieselPrice / 1150 : livePmsPrice / 950;
  const effectiveFuelRatePerKm = Math.round(selectedVehicle.fuelRatePerKm * fuelScalingFactor);
  const farmgateRevenue = bags * farmgatePrice;

  // Arbitrage calculations per destination wholesale market
  const marketResults = useMemo(() => {
    if (!activeCommodity) return [];

    return activeCommodity.marketQuotes.map((quote: DailyMarketQuote) => {
      // Get real distance in km from active farming cluster origin
      const distanceKm = quote.distanceKmFromClusters[activeOriginKey] || 120;
      const grossRevenue = quote.currentPrice * bags;
      
      // Trips needed based on vehicle fleet capacity
      const trips = Math.ceil(bags / selectedVehicle.capacityBags);
      
      // Live Diesel AGO / PMS fuel expense for round trip scaled by current pump prices
      const transitCost = Math.round(distanceKm * effectiveFuelRatePerKm * trips * 2);
      
      // State border agbero / union tolls (scales with multi-state distance)
      const stateBordersPassed = Math.max(1, Math.floor(distanceKm / 200));
      const tollCost = selectedVehicle.agberoTollPerTrip * trips * stateBordersPassed;
      const totalLogistics = transitCost + tollCost;
      
      const netProfit = grossRevenue - totalLogistics;
      const arbitrageSpread = netProfit - farmgateRevenue;
      const profitMarginPercent = Number(((arbitrageSpread / Math.max(1, farmgateRevenue)) * 100).toFixed(1));

      return {
        quote,
        marketName: quote.marketName,
        shortName: quote.shortName,
        state: quote.state,
        currentPrice: quote.currentPrice,
        yesterdayPrice: quote.yesterdayPrice,
        change24hNaira: quote.change24hNaira,
        change24hPercent: quote.change24hPercent,
        high24h: quote.high24h,
        low24h: quote.low24h,
        supplyVolume: quote.supplyVolume,
        corridorNote: quote.corridorNote,
        distanceKm,
        trips,
        stateBordersPassed,
        grossRevenue,
        transitCost,
        tollCost,
        totalLogistics,
        netProfit,
        arbitrageSpread,
        profitMarginPercent,
      };
    }).sort((a, b) => b.netProfit - a.netProfit);
  }, [activeCommodity, activeOriginKey, bags, selectedVehicle, effectiveFuelRatePerKm, farmgateRevenue]);

  const bestMarket = marketResults[0];
  const isFarmgateBetter = bestMarket ? farmgateRevenue > bestMarket.netProfit : true;
  const bestOptionName = isFarmgateBetter ? 'Local Farmgate Buyer (Zero Haulage)' : bestMarket.marketName;
  const maxNetProfit = Math.max(farmgateRevenue, bestMarket?.netProfit || 0);

  const handleOriginSelect = (id: string) => {
    setActiveOriginKey(id);
    if (id !== 'all_nigeria') {
      setClusterId(id as FarmingClusterId);
      if (CLUSTER_DEFAULT_PRODUCE[id]) {
        setSelectedProduceId(CLUSTER_DEFAULT_PRODUCE[id]);
      }
    }
  };

  const handleResetFarmgate = () => {
    if (activeCommodity) {
      setFarmgatePrice(activeCommodity.defaultFarmgateBenchmark);
    }
  };

  const activeClusterMeta = getClusterById(activeOriginKey as FarmingClusterId);

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      {/* Balanced 2-Column Marketplace Hero with Produce Truck Illustration */}
      <header className="fun-surface bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 md:p-7 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-sky-700 dark:text-sky-400 flex items-center gap-1.5 mb-1">
              <Compass className="w-3.5 h-3.5" />
              <span>Real-Time Regional Trade · Mile 12, Bodija &amp; Dawanau</span>
            </p>
            <h1 className="font-editorial text-3xl font-semibold tracking-tight text-stone-950 dark:text-slate-100 text-balance">
              Inter-State Haulage Arbitrage Calculator
            </h1>
            <p className="text-stone-600 dark:text-slate-400 text-sm mt-2 max-w-2xl">
              Compare live market prices for Cassava, Maize, and Yams after fuel, tolls, and fleet capacity—or pick a quick load preset below to test a run.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200 dark:border-slate-800">
            <span className="text-xs font-semibold text-stone-500 dark:text-slate-400 mr-1">Quick Load:</span>
            <button
              type="button"
              onClick={() => { setBags(10); setSelectedVehicleId('keke'); celebrate('Keke 10-bag sprint loaded!'); }}
              className="fun-btn px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              10 Bags · Keke Sprint
            </button>
            <button
              type="button"
              onClick={() => { setBags(50); setSelectedVehicleId('danfo'); celebrate('Danfo 50-bag haul loaded!'); }}
              className="fun-btn px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 text-sky-900 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              50 Bags · Danfo Run
            </button>
            <button
              type="button"
              onClick={() => { setBags(150); setSelectedVehicleId('dyna'); celebrate('Dyna 150-bag interstate truck loaded!'); }}
              className="fun-btn px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              150 Bags · Dyna Bulk
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 min-h-[190px] bg-amber-50 dark:bg-slate-800 border-t lg:border-t-0 lg:border-l border-stone-200 dark:border-slate-800">
          {!truckImgFailed ? (
            <img
              src={marketTruckImg}
              alt="Colorful Nigerian agricultural truck carrying crates of produce to market"
              referrerPolicy="no-referrer"
              onError={() => setTruckImgFailed(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-6">
              <Truck className="w-10 h-10 text-emerald-700 dark:text-emerald-400" />
            </div>
          )}
        </div>
      </header>

      {/* Real-time Produce & Market Price Ticker */}
      <RealtimeMarketTicker 
        marketData={marketData}
        selectedProduceId={selectedProduceId}
        onSelectProduce={setSelectedProduceId}
        isLoading={isLoading}
        isVerifying={isVerifying}
        verifyError={verifyError}
        isOffline={isOffline}
        onRefresh={() => loadMarketPrices(selectedProduceId)}
        onVerifyLive={handleVerifyLiveRates}
        lastSyncTime={lastSyncTime}
      />

      {/* Cluster Origin Selector Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Origin Farmgate Cluster (Dispatch Point):
          </span>
          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800/60">
            Selected: {activeClusterMeta?.name || 'South West'} • {activeCommodity?.produceName}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {NIGERIA_FARMING_CLUSTERS.map((c) => (
            <button
              key={c.id}
              onClick={() => handleOriginSelect(c.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 ${
                activeOriginKey === c.id
                  ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{c.shortName} Cluster</span>
            </button>
          ))}
        </div>
      </div>

      {/* Calculator Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Input Parameters Column */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-xs transition-colors">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-6 flex items-center">
              <Calculator className="w-5 h-5 mr-2 text-indigo-600 dark:text-indigo-400" />
              Harvest & Vehicle Parameters
            </h3>
            
            <div className="space-y-5">
              {/* Volume */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Harvest Volume ({activeCommodity?.unitLabel || 'units'})
                </label>
                <div className="relative">
                  <input 
                    type="number" 
                    value={bags}
                    onChange={(e) => setBags(Math.max(1, Number(e.target.value) || 0))}
                    className="w-full pl-4 pr-16 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-slate-900 dark:text-slate-100 font-semibold"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-xs font-medium uppercase">
                    {activeCommodity?.unitLabel || 'units'}
                  </span>
                </div>
              </div>

              {/* Haulage Vehicle Fleet */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Haulage Fleet Vehicle
                </label>
                <div className="space-y-2">
                  {VEHICLES.map(v => (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVehicleId(v.id)}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-all ${
                        selectedVehicleId === v.id 
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 font-semibold' 
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/60'
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="text-slate-900 dark:text-slate-100 font-medium text-xs sm:text-sm">{v.name}</span>
                        <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-100/70 dark:bg-indigo-900/60 px-2 py-0.5 rounded-md">
                          Cap: {v.capacityBags} {activeCommodity?.unitLabel || 'units'}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 block mt-1">
                        {v.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              
              {/* Local Farmgate Offer with Benchmark Reset */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Farmgate Middleman Offer
                  </label>
                  <button
                    onClick={handleResetFarmgate}
                    className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-medium"
                    title="Reset to current market benchmark"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset to ₦{activeCommodity?.defaultFarmgateBenchmark.toLocaleString()}
                  </button>
                </div>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium">₦</span>
                  <input 
                    type="number" 
                    value={farmgatePrice}
                    onChange={(e) => setFarmgatePrice(Number(e.target.value) || 0)}
                    className="w-full pl-8 pr-16 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm text-slate-900 dark:text-slate-100 font-semibold"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-medium">
                    /{activeCommodity?.unitLabel || 'unit'}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  On-site cash offer from local aggregators with zero transport overhead.
                </span>
              </div>
            </div>
          </div>

          {/* Recommended Action Summary Card */}
          <div className={`${isFarmgateBetter ? 'bg-amber-600 shadow-amber-600/20' : 'bg-emerald-600 shadow-emerald-600/20'} rounded-3xl p-6 text-white shadow-xl transition-all duration-300`}>
            <div className="flex items-center gap-1.5 text-white/80 text-xs font-semibold uppercase tracking-wider mb-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>AgriPulse Arbitrage Recommendation</span>
            </div>
            <h3 className="text-xl font-bold mb-3">{bestOptionName}</h3>
            
            <div className="space-y-2.5 pt-2 border-t border-white/20">
              <div className="flex justify-between text-sm">
                <span className="text-white/80">Projected Net Earnings</span>
                <span className="font-bold text-xl">₦{maxNetProfit.toLocaleString()}</span>
              </div>

              {!isFarmgateBetter && bestMarket && (
                <>
                  <div className="flex justify-between text-xs text-white/90">
                    <span>Arbitrage Premium vs Farmgate</span>
                    <span className="font-bold text-emerald-100">
                      +₦{bestMarket.arbitrageSpread.toLocaleString()} (+{bestMarket.profitMarginPercent}%)
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-white/90">
                    <span>Haulage Fleet Requirement</span>
                    <span className="font-semibold">{bestMarket.trips} trip(s) with {selectedVehicle.name}</span>
                  </div>
                  <div className="flex justify-between text-xs text-white/90">
                    <span>Gross Wholesale Spot Value</span>
                    <span className="font-semibold">₦{bestMarket.grossRevenue.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-xs text-white/90">
                    <span>Total Fuel & Toll Logistics</span>
                    <span className="font-semibold">-₦{bestMarket.totalLogistics.toLocaleString()}</span>
                  </div>
                </>
              )}

              {isFarmgateBetter && (
                <p className="text-xs text-amber-100 pt-1">
                  Haulage logistics and diesel tolls exceed destination market premiums for this volume. 
                  Selling on-site directly to local buyers yields the highest net cashout.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Results & Destination Market Comparison */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center">
                <MapPin className="w-5 h-5 mr-2 text-emerald-600 dark:text-emerald-400" />
                Live Arbitrage Ranking from {activeClusterMeta?.name || 'Selected Cluster'}
              </h3>
              <p className="text-xs text-slate-400">
                Ranked by net take-home profit after round-trip PMS fuel and state border agbero tolls
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
              <Activity className="w-3.5 h-3.5" />
              <span>Real-Time Spot Quotes</span>
            </div>
          </div>
          
          <div className="space-y-4">
            {/* Local Farmgate Baseline Card */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-5 rounded-2xl border transition-all ${
                isFarmgateBetter 
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 shadow-sm relative overflow-hidden' 
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 border-dashed opacity-80'
              }`}
            >
              {isFarmgateBetter && (
                <div className="absolute top-0 right-0 bg-amber-600 text-white text-[10px] font-bold px-3 py-1 rounded-bl-lg uppercase tracking-wider">
                  Highest Net Return
                </div>
              )}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h4 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center">
                    <Store className="w-5 h-5 mr-2 text-amber-600 dark:text-amber-400" />
                    Local Farmgate Buyer
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Direct on-farm cashout to aggregation middleman. Zero fuel transit, zero agbero union levies, instant liquidation.
                  </p>
                  <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Rate: <strong>₦{farmgatePrice.toLocaleString()}</strong> /{activeCommodity?.unitLabel || 'unit'} × {bags} {activeCommodity?.unitLabel || 'units'}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl sm:min-w-[200px] border border-slate-100 dark:border-slate-700 shadow-xs text-center">
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-1 font-medium">Net Cashout</div>
                  <div className={`font-bold ${isFarmgateBetter ? 'text-amber-600 dark:text-amber-400 text-xl' : 'text-slate-900 dark:text-slate-100 text-lg'}`}>
                    ₦{farmgateRevenue.toLocaleString()}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Destination Regional Wholesale Markets */}
            {marketResults.map((market, idx) => {
              const isBestDestination = idx === 0 && !isFarmgateBetter;
              const isPositiveArbitrage = market.arbitrageSpread > 0;

              return (
                <motion.div 
                  key={market.marketName}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + (idx * 0.04) }}
                  className={`p-5 rounded-2xl border transition-all ${
                    isBestDestination 
                      ? 'bg-white dark:bg-slate-900 border-emerald-400 dark:border-emerald-600 shadow-md relative overflow-hidden ring-2 ring-emerald-500/20' 
                      : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 shadow-xs hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {isBestDestination && (
                    <div className="absolute top-0 right-0 bg-emerald-600 text-white text-[10px] font-bold px-3 py-1 rounded-bl-lg uppercase tracking-wider">
                      Most Profitable Wholesale Destination
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-2.5 flex-1">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                            {market.marketName}
                          </h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {market.state}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{market.corridorNote}</p>
                      </div>

                      {/* Live API Spot Stats */}
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="flex items-center bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-md font-medium border border-emerald-200/60 dark:border-emerald-800/40">
                          <DollarSign className="w-3.5 h-3.5 mr-0.5" />
                          Live Spot: ₦{market.currentPrice.toLocaleString()} /{activeCommodity?.unitLabel || 'unit'}
                        </span>

                        <span className={`flex items-center px-2 py-1 rounded-md font-semibold ${
                          market.change24hNaira >= 0 
                            ? 'bg-emerald-100/60 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400' 
                            : 'bg-rose-100/60 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                        }`}>
                          {market.change24hNaira >= 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                          24h: {market.change24hNaira >= 0 ? '+' : ''}{market.change24hPercent}% (₦{Math.abs(market.change24hNaira).toLocaleString()})
                        </span>

                        <span className="flex items-center bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-md font-medium">
                          <Truck className="w-3.5 h-3.5 mr-1" />
                          {market.distanceKm} km one-way
                        </span>

                        <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                          {market.trips} trip(s) • {market.stateBordersPassed} toll zone(s)
                        </span>
                      </div>

                      {/* Arbitrage Net Spread Banner */}
                      <div className="text-xs pt-1 flex items-center gap-2">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">Arbitrage vs Farmgate:</span>
                        <span className={`font-bold ${isPositiveArbitrage ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'}`}>
                          {isPositiveArbitrage ? '+' : ''}₦{market.arbitrageSpread.toLocaleString()} 
                          ({isPositiveArbitrage ? '+' : ''}{market.profitMarginPercent}%)
                        </span>
                      </div>
                    </div>

                    {/* Breakdown Cost Box */}
                    <div className="bg-slate-50 dark:bg-slate-800/80 p-4 rounded-xl sm:min-w-[220px] border border-slate-100 dark:border-slate-700 shrink-0">
                      <div className="flex justify-between items-center mb-1 text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Gross Spot Value</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">₦{market.grossRevenue.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center mb-1 text-xs">
                        <span className="text-slate-500 dark:text-slate-400">
                          {selectedVehicle.fuelType === 'diesel'
                            ? `Diesel AGO (₦${liveDieselPrice.toLocaleString()}/L)`
                            : `PMS Fuel (₦${livePmsPrice.toLocaleString()}/L)`}
                        </span>
                        <span className="font-medium text-rose-500 dark:text-rose-400">- ₦{market.transitCost.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center mb-2 text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Union / Agbero Levies</span>
                        <span className="font-medium text-rose-500 dark:text-rose-400">- ₦{market.tollCost.toLocaleString()}</span>
                      </div>
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs">Net Profit</span>
                        <span className={`font-bold ${isBestDestination ? 'text-emerald-600 dark:text-emerald-400 text-lg' : 'text-slate-900 dark:text-slate-100 text-base'}`}>
                          ₦{market.netProfit.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
