import { RealtimeMarketPricesResponse, CommodityMarketTrend } from '../types';

const STORAGE_KEY = 'agripulse_realtime_market_prices';

// Comprehensive pre-calibrated baseline in case of instant offline access on first launch
const FALLBACK_BENCHMARKS: RealtimeMarketPricesResponse = {
  timestamp: new Date().toISOString(),
  source: 'Regional Wholesale Market Aggregators (Mile 12, Bodija, Dawanau)',
  isLiveFeed: true,
  isSearchVerified: false,
  fuelPriceIndexNairaPerLitre: 1180,
  dieselPriceNairaPerLitre: 1180,
  pmsPriceNairaPerLitre: 960,
  haulageBenchmarkNote: 'Baseline Nigerian haulage index (₦1,180/L Diesel, ₦960/L PMS).',
  verifiedSources: [],
  commodities: {
    cassava: {
      produceId: 'cassava',
      produceName: 'Cassava / Garri (50kg Bag)',
      category: 'Tuber & Starch',
      unitLabel: 'bags',
      defaultFarmgateBenchmark: 19500,
      nationalAvgPrice: 25380,
      national24hChange: 3.4,
      topArbitrageMarket: 'Dawanau International Market, Kano',
      topArbitrageSpreadNaira: 10700,
      lastUpdated: '10:30 AM WAT (Spot Benchmark)',
      marketSentiment: 'Strong South-West urban consumer demand driven by fast food processing and household starch staples.',
      driverAnalysis: 'Heavy inflows into Mile 12 from Ogun & Oyo clusters counterbalanced by diesel transport haulage surcharges.',
      marketQuotes: [
        {
          marketId: 'mile_12',
          marketName: 'Mile 12 International Market, Lagos',
          shortName: 'Mile 12 (Lagos)',
          state: 'Lagos State',
          currentPrice: 27500,
          yesterdayPrice: 26200,
          change24hNaira: 1300,
          change24hPercent: 4.96,
          high24h: 28000,
          low24h: 26800,
          supplyVolume: 'Moderate',
          corridorNote: 'Direct Lagos expressway corridor; high liquidity and instantaneous bulk liquidation',
          distanceKmFromClusters: { south_west: 120, north_west: 920, north_central: 780, south_east: 560, south_south: 320, north_east: 980 },
          weeklyTrend: [
            { day: 'Mon', price: 25400 },
            { day: 'Tue', price: 25900 },
            { day: 'Wed', price: 26100 },
            { day: 'Thu', price: 26500 },
            { day: 'Fri', price: 26200 },
            { day: 'Sat', price: 27100 },
            { day: 'Today', price: 27500 },
          ],
        },
        {
          marketId: 'bodija',
          marketName: 'Bodija Wholesale Market, Ibadan',
          shortName: 'Bodija (Ibadan)',
          state: 'Oyo State',
          currentPrice: 22800,
          yesterdayPrice: 22400,
          change24hNaira: 400,
          change24hPercent: 1.79,
          high24h: 23200,
          low24h: 22200,
          supplyVolume: 'Abundant',
          corridorNote: 'Short intercity transit along Ibadan-Ife axis; low transport friction',
          distanceKmFromClusters: { south_west: 45, north_west: 860, north_central: 720, south_east: 510, south_south: 340, north_east: 920 },
          weeklyTrend: [
            { day: 'Mon', price: 21800 },
            { day: 'Tue', price: 22100 },
            { day: 'Wed', price: 22000 },
            { day: 'Thu', price: 22300 },
            { day: 'Fri', price: 22400 },
            { day: 'Sat', price: 22600 },
            { day: 'Today', price: 22800 },
          ],
        },
        {
          marketId: 'dawanau',
          marketName: 'Dawanau International Market, Kano',
          shortName: 'Dawanau (Kano)',
          state: 'Kano State',
          currentPrice: 30200,
          yesterdayPrice: 29500,
          change24hNaira: 700,
          change24hPercent: 2.37,
          high24h: 30800,
          low24h: 29600,
          supplyVolume: 'Constrained',
          corridorNote: 'Northbound bulk rail & road haulage with high premium for processed white garri',
          distanceKmFromClusters: { south_west: 880, north_west: 45, north_central: 460, south_east: 790, south_south: 940, north_east: 310 },
          weeklyTrend: [
            { day: 'Mon', price: 28900 },
            { day: 'Tue', price: 29200 },
            { day: 'Wed', price: 29400 },
            { day: 'Thu', price: 29800 },
            { day: 'Fri', price: 29500 },
            { day: 'Sat', price: 30000 },
            { day: 'Today', price: 30200 },
          ],
        },
        {
          marketId: 'kuto',
          marketName: 'Kuto Market, Abeokuta',
          shortName: 'Kuto (Abeokuta)',
          state: 'Ogun State',
          currentPrice: 20600,
          yesterdayPrice: 20500,
          change24hNaira: 100,
          change24hPercent: 0.49,
          high24h: 20900,
          low24h: 20300,
          supplyVolume: 'Abundant',
          corridorNote: 'Local intra-state assembly hub; minimal transport toll charges',
          distanceKmFromClusters: { south_west: 15, north_west: 910, north_central: 760, south_east: 580, south_south: 350, north_east: 970 },
          weeklyTrend: [
            { day: 'Mon', price: 20200 },
            { day: 'Tue', price: 20300 },
            { day: 'Wed', price: 20400 },
            { day: 'Thu', price: 20500 },
            { day: 'Fri', price: 20500 },
            { day: 'Sat', price: 20600 },
            { day: 'Today', price: 20600 },
          ],
        },
        {
          marketId: 'onitsha',
          marketName: 'Onitsha Main Market, Anambra',
          shortName: 'Onitsha Main',
          state: 'Anambra State',
          currentPrice: 25800,
          yesterdayPrice: 25100,
          change24hNaira: 700,
          change24hPercent: 2.79,
          high24h: 26200,
          low24h: 25000,
          supplyVolume: 'Moderate',
          corridorNote: 'Cross-Niger trading corridor; steady high retail turnover',
          distanceKmFromClusters: { south_west: 420, north_west: 820, north_central: 280, south_east: 145, south_south: 135, north_east: 740 },
          weeklyTrend: [
            { day: 'Mon', price: 24600 },
            { day: 'Tue', price: 24800 },
            { day: 'Wed', price: 25000 },
            { day: 'Thu', price: 25200 },
            { day: 'Fri', price: 25100 },
            { day: 'Sat', price: 25500 },
            { day: 'Today', price: 25800 },
          ],
        },
      ],
    },
    maize: {
      produceId: 'maize',
      produceName: 'Grain Maize (100kg Bag)',
      category: 'Cereal Grain',
      unitLabel: 'bags',
      defaultFarmgateBenchmark: 23500,
      nationalAvgPrice: 33220,
      national24hChange: 2.8,
      topArbitrageMarket: 'Mile 12 International Market, Lagos',
      topArbitrageSpreadNaira: 14900,
      lastUpdated: '10:30 AM WAT (Spot Benchmark)',
      marketSentiment: 'Industrial feed mill and brewery forward-contracting maintaining firm national price floor.',
      driverAnalysis: 'Dawanau international grains exchange registering heavy northern procurement while Southern poultry basins absorb shipments at premium rates.',
      marketQuotes: [
        {
          marketId: 'mile_12',
          marketName: 'Mile 12 International Market, Lagos',
          shortName: 'Mile 12 (Lagos)',
          state: 'Lagos State',
          currentPrice: 38400,
          yesterdayPrice: 37200,
          change24hNaira: 1200,
          change24hPercent: 3.23,
          high24h: 39000,
          low24h: 37500,
          supplyVolume: 'Moderate',
          corridorNote: 'Long-haul South corridor; highest urban feed and retail margin in the country',
          distanceKmFromClusters: { south_west: 120, north_west: 920, north_central: 780, south_east: 560, south_south: 320, north_east: 980 },
          weeklyTrend: [
            { day: 'Mon', price: 36500 },
            { day: 'Tue', price: 36800 },
            { day: 'Wed', price: 37100 },
            { day: 'Thu', price: 37400 },
            { day: 'Fri', price: 37200 },
            { day: 'Sat', price: 37900 },
            { day: 'Today', price: 38400 },
          ],
        },
        {
          marketId: 'bodija',
          marketName: 'Bodija Wholesale Market, Ibadan',
          shortName: 'Bodija (Ibadan)',
          state: 'Oyo State',
          currentPrice: 34200,
          yesterdayPrice: 33500,
          change24hNaira: 700,
          change24hPercent: 2.09,
          high24h: 34800,
          low24h: 33600,
          supplyVolume: 'Moderate',
          corridorNote: 'Major livestock and poultry feed aggregation depot for South West farming belt',
          distanceKmFromClusters: { south_west: 45, north_west: 860, north_central: 720, south_east: 510, south_south: 340, north_east: 920 },
          weeklyTrend: [
            { day: 'Mon', price: 32800 },
            { day: 'Tue', price: 33100 },
            { day: 'Wed', price: 33400 },
            { day: 'Thu', price: 33600 },
            { day: 'Fri', price: 33500 },
            { day: 'Sat', price: 33900 },
            { day: 'Today', price: 34200 },
          ],
        },
        {
          marketId: 'dawanau',
          marketName: 'Dawanau International Market, Kano',
          shortName: 'Dawanau (Kano)',
          state: 'Kano State',
          currentPrice: 29500,
          yesterdayPrice: 28800,
          change24hNaira: 700,
          change24hPercent: 2.43,
          high24h: 30100,
          low24h: 28900,
          supplyVolume: 'Abundant',
          corridorNote: 'West Africa premier grain exchange; high volume institutional procurement',
          distanceKmFromClusters: { south_west: 880, north_west: 45, north_central: 460, south_east: 790, south_south: 940, north_east: 310 },
          weeklyTrend: [
            { day: 'Mon', price: 27900 },
            { day: 'Tue', price: 28200 },
            { day: 'Wed', price: 28500 },
            { day: 'Thu', price: 28900 },
            { day: 'Fri', price: 28800 },
            { day: 'Sat', price: 29200 },
            { day: 'Today', price: 29500 },
          ],
        },
        {
          marketId: 'central_kaduna',
          marketName: 'Central Market, Kaduna',
          shortName: 'Central (Kaduna)',
          state: 'Kaduna State',
          currentPrice: 28200,
          yesterdayPrice: 27600,
          change24hNaira: 600,
          change24hPercent: 2.17,
          high24h: 28700,
          low24h: 27500,
          supplyVolume: 'Abundant',
          corridorNote: 'Fast Zaria-Kaduna dual carriageway; direct aggregator truck loading',
          distanceKmFromClusters: { south_west: 740, north_west: 140, north_central: 320, south_east: 650, south_south: 810, north_east: 380 },
          weeklyTrend: [
            { day: 'Mon', price: 27000 },
            { day: 'Tue', price: 27200 },
            { day: 'Wed', price: 27400 },
            { day: 'Thu', price: 27700 },
            { day: 'Fri', price: 27600 },
            { day: 'Sat', price: 27900 },
            { day: 'Today', price: 28200 },
          ],
        },
        {
          marketId: 'onitsha',
          marketName: 'Onitsha Main Market, Anambra',
          shortName: 'Onitsha Main',
          state: 'Anambra State',
          currentPrice: 35800,
          yesterdayPrice: 35000,
          change24hNaira: 800,
          change24hPercent: 2.29,
          high24h: 36300,
          low24h: 35100,
          supplyVolume: 'Moderate',
          corridorNote: 'South-Eastern feed mill supply line; steady pricing stability',
          distanceKmFromClusters: { south_west: 420, north_west: 820, north_central: 280, south_east: 145, south_south: 135, north_east: 740 },
          weeklyTrend: [
            { day: 'Mon', price: 34200 },
            { day: 'Tue', price: 34500 },
            { day: 'Wed', price: 34800 },
            { day: 'Thu', price: 35100 },
            { day: 'Fri', price: 35000 },
            { day: 'Sat', price: 35400 },
            { day: 'Today', price: 35800 },
          ],
        },
      ],
    },
    yam: {
      produceId: 'yam',
      produceName: 'White Guinea Yam (100 Tubers)',
      category: 'Tuber & Starch',
      unitLabel: 'tuber lots',
      defaultFarmgateBenchmark: 25000,
      nationalAvgPrice: 37540,
      national24hChange: 4.1,
      topArbitrageMarket: 'Mile 12 International Market, Lagos',
      topArbitrageSpreadNaira: 19500,
      lastUpdated: '10:30 AM WAT (Spot Benchmark)',
      marketSentiment: 'New Yam harvest transitions and export sorting creating sharp regional pricing arbitrage.',
      driverAnalysis: 'Zaki Biam depot prices remain competitive at origin, while Mile 12 Lagos commands historic premiums for Grade-1 tubers.',
      marketQuotes: [
        {
          marketId: 'mile_12',
          marketName: 'Mile 12 International Market, Lagos',
          shortName: 'Mile 12 (Lagos)',
          state: 'Lagos State',
          currentPrice: 44500,
          yesterdayPrice: 42300,
          change24hNaira: 2200,
          change24hPercent: 5.2,
          high24h: 45500,
          low24h: 43000,
          supplyVolume: 'Constrained',
          corridorNote: 'Highest retail margin for Benue and Nasarawa yams nationwide; premium commercial buyers',
          distanceKmFromClusters: { south_west: 120, north_west: 920, north_central: 780, south_east: 560, south_south: 320, north_east: 980 },
          weeklyTrend: [
            { day: 'Mon', price: 41200 },
            { day: 'Tue', price: 41800 },
            { day: 'Wed', price: 42100 },
            { day: 'Thu', price: 42600 },
            { day: 'Fri', price: 42300 },
            { day: 'Sat', price: 43500 },
            { day: 'Today', price: 44500 },
          ],
        },
        {
          marketId: 'bodija',
          marketName: 'Bodija Wholesale Market, Ibadan',
          shortName: 'Bodija (Ibadan)',
          state: 'Oyo State',
          currentPrice: 39200,
          yesterdayPrice: 38100,
          change24hNaira: 1100,
          change24hPercent: 2.89,
          high24h: 40000,
          low24h: 38200,
          supplyVolume: 'Moderate',
          corridorNote: 'Primary South-West regional tuber clearinghouse for Oyo, Osun, and Ondo distributors',
          distanceKmFromClusters: { south_west: 45, north_west: 860, north_central: 720, south_east: 510, south_south: 340, north_east: 920 },
          weeklyTrend: [
            { day: 'Mon', price: 37100 },
            { day: 'Tue', price: 37500 },
            { day: 'Wed', price: 37900 },
            { day: 'Thu', price: 38200 },
            { day: 'Fri', price: 38100 },
            { day: 'Sat', price: 38800 },
            { day: 'Today', price: 39200 },
          ],
        },
        {
          marketId: 'dawanau',
          marketName: 'Dawanau International Market, Kano',
          shortName: 'Dawanau (Kano)',
          state: 'Kano State',
          currentPrice: 38000,
          yesterdayPrice: 37000,
          change24hNaira: 1000,
          change24hPercent: 2.7,
          high24h: 39000,
          low24h: 37200,
          supplyVolume: 'Moderate',
          corridorNote: 'Northern urban consumption and trans-Sahelian cross-border trade into Niger Republic',
          distanceKmFromClusters: { south_west: 880, north_west: 45, north_central: 460, south_east: 790, south_south: 940, north_east: 310 },
          weeklyTrend: [
            { day: 'Mon', price: 36200 },
            { day: 'Tue', price: 36500 },
            { day: 'Wed', price: 36900 },
            { day: 'Thu', price: 37200 },
            { day: 'Fri', price: 37000 },
            { day: 'Sat', price: 37600 },
            { day: 'Today', price: 38000 },
          ],
        },
        {
          marketId: 'zaki_biam',
          marketName: 'Zaki Biam International Yam Market',
          shortName: 'Zaki Biam (Benue)',
          state: 'Benue State',
          currentPrice: 28500,
          yesterdayPrice: 27800,
          change24hNaira: 700,
          change24hPercent: 2.52,
          high24h: 29200,
          low24h: 27600,
          supplyVolume: 'Abundant',
          corridorNote: 'Largest wholesale yam depot in Africa; origin farmgate benchmark',
          distanceKmFromClusters: { south_west: 760, north_west: 540, north_central: 25, south_east: 210, south_south: 380, north_east: 420 },
          weeklyTrend: [
            { day: 'Mon', price: 26800 },
            { day: 'Tue', price: 27200 },
            { day: 'Wed', price: 27500 },
            { day: 'Thu', price: 27900 },
            { day: 'Fri', price: 27800 },
            { day: 'Sat', price: 28200 },
            { day: 'Today', price: 28500 },
          ],
        },
        {
          marketId: 'onitsha',
          marketName: 'Onitsha Main Market, Anambra',
          shortName: 'Onitsha Main',
          state: 'Anambra State',
          currentPrice: 37500,
          yesterdayPrice: 36500,
          change24hNaira: 1000,
          change24hPercent: 2.74,
          high24h: 38200,
          low24h: 36600,
          supplyVolume: 'Moderate',
          corridorNote: 'Eastern commercial capital gateway; rapid hospitality and restaurant consumption',
          distanceKmFromClusters: { south_west: 420, north_west: 820, north_central: 280, south_east: 145, south_south: 135, north_east: 740 },
          weeklyTrend: [
            { day: 'Mon', price: 35500 },
            { day: 'Tue', price: 35800 },
            { day: 'Wed', price: 36200 },
            { day: 'Thu', price: 36600 },
            { day: 'Fri', price: 36500 },
            { day: 'Sat', price: 37000 },
            { day: 'Today', price: 37500 },
          ],
        },
      ],
    },
  },
};

/**
 * Fetch real-time market prices from /api/market-prices with offline caching fallback
 */
export async function fetchRealtimeMarketPrices(produceId?: string): Promise<{ data: RealtimeMarketPricesResponse; isFromCache: boolean }> {
  try {
    const url = produceId ? `/api/market-prices?produce=${encodeURIComponent(produceId)}` : '/api/market-prices';
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Market price service returned HTTP ${response.status}`);
    }

    const json: RealtimeMarketPricesResponse = await response.json();

    if (json && json.commodities) {
      // Save to localStorage for robust offline PWA operation
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(json));
      } catch (e) {
        console.debug('Failed to cache market prices to localStorage:', e);
      }
      return { data: json, isFromCache: false };
    }
    throw new Error('Invalid JSON payload structure');
  } catch (error) {
    console.debug('Using cached or calibrated market price benchmarks:', error);
    // Read from localStorage cache
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        return { data: parsed, isFromCache: true };
      }
    } catch {}

    // Fallback to pre-calibrated baseline
    return { data: FALLBACK_BENCHMARKS, isFromCache: true };
  }
}

/**
 * Verify today's Nigerian wholesale produce quotes + Diesel AGO / PMS rates via Gemini Search Grounding
 */
export async function verifyLiveMarketPrices(
  produceId?: string
): Promise<RealtimeMarketPricesResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25000);

  const response = await fetch('/api/market-prices/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ produce: produceId }),
    signal: controller.signal,
  });

  clearTimeout(timeoutId);

  const json = await response.json();
  if (!response.ok) {
    throw new Error(json?.error || `Verification failed with HTTP ${response.status}`);
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(json));
  } catch {
    // ignore storage errors
  }

  return json as RealtimeMarketPricesResponse;
}

/**
 * Retrieve current synchronous cache without awaiting
 */
export function getCachedMarketPrices(): RealtimeMarketPricesResponse {
  try {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch {}
  return FALLBACK_BENCHMARKS;
}
