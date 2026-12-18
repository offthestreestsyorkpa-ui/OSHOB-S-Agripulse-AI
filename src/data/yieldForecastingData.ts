import { FarmingClusterId } from '../types';

export interface MonthlyYieldForecastPoint {
  month: string;
  historicalYieldTons: number;
  projectedYieldTons: number;
  projectedPricePerTon: number; // in Naira (₦)
  projectedPricePerBag: number; // in Naira (₦)
  isOptimalHarvest?: boolean;
  isGlutPeriod?: boolean;
  offtakerDemandScore: number; // 0 - 100
  marketSentiment: 'Bullish' | 'Optimal Peak' | 'Glut Drop' | 'Stable' | 'Off-Season High';
}

export interface CropYieldForecast {
  cropId: string;
  cropName: string;
  variety: string;
  clusterId: FarmingClusterId | string;
  unit: string; // 'Standard 100kg Bag' or '50kg Bag' or 'Tuber Crate'
  optimalWindow: {
    startDate: string;
    endDate: string;
    timingLabel: string;
    expectedYieldTons: number;
    pricePerTonAtWindow: number;
    pricePerBag: number;
    premiumVsGlutPercent: number;
    arbitrageGainNaira: number; // additional profit per 100-ton co-op batch
  };
  glutWindow: {
    startDate: string;
    endDate: string;
    glutDropPercent: number;
    pricePerTonAtGlut: number;
    pricePerBagAtGlut: number;
  };
  postHarvestArbitrage: {
    recommendedMethod: string;
    targetSaleMonth: string;
    targetPricePerTon: number;
    netArbitrageGainPerTon: number;
    storageCostEstPerTon: number;
  };
  negotiationTactics: string[];
  anchorOfftakers: string[];
  qualityBenchmark: string;
  monthlyTrends: MonthlyYieldForecastPoint[];
}

export const CLUSTER_CROP_FORECASTS: Record<string, CropYieldForecast[]> = {
  // 1. NORTH WEST (Grains & Vegetables)
  north_west: [
    {
      cropId: 'nw_maize',
      cropName: 'Grain Maize',
      variety: 'SAMMAZ 15 / 16 (Drought-Tolerant White Hybrid)',
      clusterId: 'north_west',
      unit: '100kg Bag',
      optimalWindow: {
        startDate: 'Sep 25',
        endDate: 'Oct 15',
        timingLabel: 'Early Harvest Pre-Glut Window',
        expectedYieldTons: 14200,
        pricePerTonAtWindow: 485000,
        pricePerBag: 48500,
        premiumVsGlutPercent: 21.3,
        arbitrageGainNaira: 8500000,
      },
      glutWindow: {
        startDate: 'Nov 05',
        endDate: 'Dec 10',
        glutDropPercent: 18.5,
        pricePerTonAtGlut: 400000,
        pricePerBagAtGlut: 40000,
      },
      postHarvestArbitrage: {
        recommendedMethod: 'Hermetic PICS Multi-Layer Silo Storage',
        targetSaleMonth: 'Late Jan – Feb 2025',
        targetPricePerTon: 560000,
        netArbitrageGainPerTon: 125000,
        storageCostEstPerTon: 18000,
      },
      negotiationTactics: [
        'Quote forward contract pricing with commercial feed millers (Grand Cereals & Animal Care) before regional flood of grain hits Dawanau.',
        'Enforce 12.5% moisture ceiling using portable moisture meters to demand Grade-A industrial purity premium.',
        'Split co-op volume: liquidate 45% during the early window to settle input loans, hold 55% in hermetic bags for Q1 lean-season premium.'
      ],
      anchorOfftakers: ['Nestlé Nigeria Grain Processing', 'Grand Cereals Jos', 'Flour Mills of Nigeria (FMN)', 'Dawanau Export Consortium'],
      qualityBenchmark: 'Max 13.0% Moisture, Aflatoxin < 10 ppb, 99% Purity',
      monthlyTrends: [
        { month: 'Jul', historicalYieldTons: 1200, projectedYieldTons: 1400, projectedPricePerTon: 520000, projectedPricePerBag: 52000, offtakerDemandScore: 92, marketSentiment: 'Off-Season High' },
        { month: 'Aug', historicalYieldTons: 2100, projectedYieldTons: 2350, projectedPricePerTon: 505000, projectedPricePerBag: 50500, offtakerDemandScore: 88, marketSentiment: 'Bullish' },
        { month: 'Sep', historicalYieldTons: 4800, projectedYieldTons: 5400, projectedPricePerTon: 495000, projectedPricePerBag: 49500, isOptimalHarvest: true, offtakerDemandScore: 95, marketSentiment: 'Optimal Peak' },
        { month: 'Oct', historicalYieldTons: 8900, projectedYieldTons: 9800, projectedPricePerTon: 485000, projectedPricePerBag: 48500, isOptimalHarvest: true, offtakerDemandScore: 90, marketSentiment: 'Optimal Peak' },
        { month: 'Nov', historicalYieldTons: 13500, projectedYieldTons: 14200, projectedPricePerTon: 415000, projectedPricePerBag: 41500, isGlutPeriod: true, offtakerDemandScore: 65, marketSentiment: 'Glut Drop' },
        { month: 'Dec', historicalYieldTons: 11200, projectedYieldTons: 11800, projectedPricePerTon: 400000, projectedPricePerBag: 40000, isGlutPeriod: true, offtakerDemandScore: 58, marketSentiment: 'Glut Drop' },
        { month: 'Jan', historicalYieldTons: 6400, projectedYieldTons: 6800, projectedPricePerTon: 470000, projectedPricePerBag: 47000, offtakerDemandScore: 78, marketSentiment: 'Stable' },
        { month: 'Feb', historicalYieldTons: 3800, projectedYieldTons: 4200, projectedPricePerTon: 560000, projectedPricePerBag: 56000, offtakerDemandScore: 94, marketSentiment: 'Off-Season High' },
      ],
    },
    {
      cropId: 'nw_tomato',
      cropName: 'Plum Tomato',
      variety: 'Roma VF / UC82B (Paste & Puree Hybrid)',
      clusterId: 'north_west',
      unit: '60kg Raffia Basket',
      optimalWindow: {
        startDate: 'Nov 15',
        endDate: 'Dec 05',
        timingLabel: 'Pre-Frost Southern Haulage Window',
        expectedYieldTons: 18500,
        pricePerTonAtWindow: 390000,
        pricePerBag: 23400,
        premiumVsGlutPercent: 42.0,
        arbitrageGainNaira: 11500000,
      },
      glutWindow: {
        startDate: 'Jan 15',
        endDate: 'Feb 28',
        glutDropPercent: 38.0,
        pricePerTonAtGlut: 240000,
        pricePerBagAtGlut: 14400,
      },
      postHarvestArbitrage: {
        recommendedMethod: 'Zero-Energy Cool Chamber (ZECC) & Solar Dehydration',
        targetSaleMonth: 'Dec (Mile 12 & Bodija Direct Haulage)',
        targetPricePerTon: 480000,
        netArbitrageGainPerTon: 185000,
        storageCostEstPerTon: 25000,
      },
      negotiationTactics: [
        'Secure pre-committed reefer transit to Mile 12 Lagos to capture the 85% price arbitrage over local Kano farm-gate sales.',
        'Group co-op crates into uniform color grading (Stage 3 Pink for long-haul; Stage 5 Red for immediate industrial processing).',
        'Directly supply Dangote Tomato Processing Factory under the anchor out-grower contract to guarantee minimum floor pricing.'
      ],
      anchorOfftakers: ['Dangote Tomato Processing Factory Kadawa', 'Mile 12 Traders Association', 'Erisco Foods', 'GBfoods Nigeria'],
      qualityBenchmark: 'Min 4.8° Brix, Zero Anthracnose Spotting, Uniform Firmness',
      monthlyTrends: [
        { month: 'Oct', historicalYieldTons: 1800, projectedYieldTons: 2200, projectedPricePerTon: 460000, projectedPricePerBag: 27600, offtakerDemandScore: 89, marketSentiment: 'Off-Season High' },
        { month: 'Nov', historicalYieldTons: 5200, projectedYieldTons: 6100, projectedPricePerTon: 420000, projectedPricePerBag: 25200, isOptimalHarvest: true, offtakerDemandScore: 96, marketSentiment: 'Optimal Peak' },
        { month: 'Dec', historicalYieldTons: 9800, projectedYieldTons: 11400, projectedPricePerTon: 390000, projectedPricePerBag: 23400, isOptimalHarvest: true, offtakerDemandScore: 92, marketSentiment: 'Optimal Peak' },
        { month: 'Jan', historicalYieldTons: 16500, projectedYieldTons: 18500, projectedPricePerTon: 260000, projectedPricePerBag: 15600, isGlutPeriod: true, offtakerDemandScore: 50, marketSentiment: 'Glut Drop' },
        { month: 'Feb', historicalYieldTons: 17200, projectedYieldTons: 19100, projectedPricePerTon: 240000, projectedPricePerBag: 14400, isGlutPeriod: true, offtakerDemandScore: 45, marketSentiment: 'Glut Drop' },
        { month: 'Mar', historicalYieldTons: 8400, projectedYieldTons: 9200, projectedPricePerTon: 340000, projectedPricePerBag: 20400, offtakerDemandScore: 72, marketSentiment: 'Stable' },
      ],
    },
  ],

  // 2. NORTH CENTRAL (Middle Belt Food Basket)
  north_central: [
    {
      cropId: 'nc_yam',
      cropName: 'White Guinea Yam',
      variety: 'Hembakwase & Amula (Export-Grade Tubers)',
      clusterId: 'north_central',
      unit: '100 Tubers (Standard Medium)',
      optimalWindow: {
        startDate: 'Aug 20',
        endDate: 'Sep 25',
        timingLabel: 'New Yam Festival Early-Market Premium',
        expectedYieldTons: 19200,
        pricePerTonAtWindow: 620000,
        pricePerBag: 62000,
        premiumVsGlutPercent: 28.5,
        arbitrageGainNaira: 14000000,
      },
      glutWindow: {
        startDate: 'Nov 15',
        endDate: 'Dec 30',
        glutDropPercent: 24.0,
        pricePerTonAtGlut: 480000,
        pricePerBagAtGlut: 48000,
      },
      postHarvestArbitrage: {
        recommendedMethod: 'Shaded Traditional Yam Barn with Neem Leaf Fumigation',
        targetSaleMonth: 'March – May 2025 (Pre-Planting Scarcity)',
        targetPricePerTon: 750000,
        netArbitrageGainPerTon: 190000,
        storageCostEstPerTon: 35000,
      },
      negotiationTactics: [
        'Leverage Zaki Biam International Yam Market price board to set co-op floor rates before intermediaries arrive.',
        'Grade tubers by size: Grade 1 (>3.5kg) earmarked for UK/US diaspora exporters via Lagos seaport.',
        'Delay marketing of remaining dry-cured tubers until planting season when seed and food yams double in value.'
      ],
      anchorOfftakers: ['Zaki Biam Yam Exporters Association', 'Niji Foods Diaspora Export', 'Mile 12 Bulk Food Hub', 'Abuja Central Market Co-ops'],
      qualityBenchmark: 'Firm Crown, Unbroken Skin, Zero Nematode Galling, Weight >2.5kg',
      monthlyTrends: [
        { month: 'Jul', historicalYieldTons: 1400, projectedYieldTons: 1700, projectedPricePerTon: 680000, projectedPricePerBag: 68000, offtakerDemandScore: 96, marketSentiment: 'Off-Season High' },
        { month: 'Aug', historicalYieldTons: 4800, projectedYieldTons: 5600, projectedPricePerTon: 640000, projectedPricePerBag: 64000, isOptimalHarvest: true, offtakerDemandScore: 98, marketSentiment: 'Optimal Peak' },
        { month: 'Sep', historicalYieldTons: 9200, projectedYieldTons: 10500, projectedPricePerTon: 620000, projectedPricePerBag: 62000, isOptimalHarvest: true, offtakerDemandScore: 94, marketSentiment: 'Optimal Peak' },
        { month: 'Oct', historicalYieldTons: 13500, projectedYieldTons: 14900, projectedPricePerTon: 540000, projectedPricePerBag: 54000, offtakerDemandScore: 78, marketSentiment: 'Stable' },
        { month: 'Nov', historicalYieldTons: 17800, projectedYieldTons: 19200, projectedPricePerTon: 490000, projectedPricePerBag: 49000, isGlutPeriod: true, offtakerDemandScore: 62, marketSentiment: 'Glut Drop' },
        { month: 'Dec', historicalYieldTons: 18400, projectedYieldTons: 19800, projectedPricePerTon: 480000, projectedPricePerBag: 48000, isGlutPeriod: true, offtakerDemandScore: 59, marketSentiment: 'Glut Drop' },
        { month: 'Jan', historicalYieldTons: 12100, projectedYieldTons: 12900, projectedPricePerTon: 550000, projectedPricePerBag: 55000, offtakerDemandScore: 82, marketSentiment: 'Stable' },
        { month: 'Feb', historicalYieldTons: 6200, projectedYieldTons: 6800, projectedPricePerTon: 670000, projectedPricePerBag: 67000, offtakerDemandScore: 95, marketSentiment: 'Off-Season High' },
      ],
    },
  ],

  // 3. SOUTH WEST (Cassava & Industrial Roots)
  south_west: [
    {
      cropId: 'sw_cassava',
      cropName: 'Cassava Tuber (Industrial)',
      variety: 'TME 419 / TMS 01/1368 (High Dry Matter & Starch)',
      clusterId: 'south_west',
      unit: 'Metric Ton (Farm-gate Truckload)',
      optimalWindow: {
        startDate: 'Oct 01',
        endDate: 'Nov 10',
        timingLabel: 'Starch Peak Cessation Window',
        expectedYieldTons: 22400,
        pricePerTonAtWindow: 142000,
        pricePerBag: 14200,
        premiumVsGlutPercent: 24.5,
        arbitrageGainNaira: 5800000,
      },
      glutWindow: {
        startDate: 'Dec 15',
        endDate: 'Jan 31',
        glutDropPercent: 19.0,
        pricePerTonAtGlut: 114000,
        pricePerBagAtGlut: 11400,
      },
      postHarvestArbitrage: {
        recommendedMethod: 'Rapid Flash Drying to High-Quality Cassava Flour (HQCF)',
        targetSaleMonth: 'Dec – Jan Industrial Sourcing',
        targetPricePerTon: 285000,
        netArbitrageGainPerTon: 72000,
        storageCostEstPerTon: 15000,
      },
      negotiationTactics: [
        'Mandate specific gravity starch testing (>28% starch content) at factory weighbridge to claim the ₦12,000/ton quality surcharge.',
        'Coordinate co-op harvest rotas directly aligned with Psaltry & Matna factory delivery time slots to avoid 48-hr tuber enzymatic browning.',
        'Negotiate integrated transport rebates with industrial ethanol distillers who absorb up to 60% haulage costs for bulk cluster contracts.'
      ],
      anchorOfftakers: ['Psaltry International Ado-Awaye', 'Matna Foods Akure', 'Nigeria Starch Mills', 'Allied Atlantic Distilleries (Agalba)'],
      qualityBenchmark: 'Min 28% Starch, Harvest-to-Factory < 36 Hours, Clean Stem Cuts',
      monthlyTrends: [
        { month: 'Jul', historicalYieldTons: 6500, projectedYieldTons: 7100, projectedPricePerTon: 128000, projectedPricePerBag: 12800, offtakerDemandScore: 84, marketSentiment: 'Stable' },
        { month: 'Aug', historicalYieldTons: 7900, projectedYieldTons: 8600, projectedPricePerTon: 132000, projectedPricePerBag: 13200, offtakerDemandScore: 88, marketSentiment: 'Bullish' },
        { month: 'Sep', historicalYieldTons: 11200, projectedYieldTons: 12400, projectedPricePerTon: 138000, projectedPricePerBag: 13800, offtakerDemandScore: 93, marketSentiment: 'Bullish' },
        { month: 'Oct', historicalYieldTons: 15800, projectedYieldTons: 17200, projectedPricePerTon: 144000, projectedPricePerBag: 14400, isOptimalHarvest: true, offtakerDemandScore: 97, marketSentiment: 'Optimal Peak' },
        { month: 'Nov', historicalYieldTons: 19400, projectedYieldTons: 22400, projectedPricePerTon: 142000, projectedPricePerBag: 14200, isOptimalHarvest: true, offtakerDemandScore: 95, marketSentiment: 'Optimal Peak' },
        { month: 'Dec', historicalYieldTons: 18200, projectedYieldTons: 19900, projectedPricePerTon: 122000, projectedPricePerBag: 12200, isGlutPeriod: true, offtakerDemandScore: 68, marketSentiment: 'Glut Drop' },
        { month: 'Jan', historicalYieldTons: 14800, projectedYieldTons: 16100, projectedPricePerTon: 114000, projectedPricePerBag: 11400, isGlutPeriod: true, offtakerDemandScore: 60, marketSentiment: 'Glut Drop' },
        { month: 'Feb', historicalYieldTons: 9500, projectedYieldTons: 10400, projectedPricePerTon: 136000, projectedPricePerBag: 13600, offtakerDemandScore: 87, marketSentiment: 'Stable' },
      ],
    },
  ],

  // 4. SOUTH SOUTH (Oil Palm & Coastal Agriculture)
  south_south: [
    {
      cropId: 'ss_oilpalm',
      cropName: 'Oil Palm (Fresh Fruit Bunches)',
      variety: 'Tenera Hybrid (High Mesocarp Oil Ratio)',
      clusterId: 'south_south',
      unit: 'Metric Ton (FFB)',
      optimalWindow: {
        startDate: 'Mar 15',
        endDate: 'May 10',
        timingLabel: 'Peak Flush Industrial Extraction Window',
        expectedYieldTons: 16800,
        pricePerTonAtWindow: 185000,
        pricePerBag: 18500,
        premiumVsGlutPercent: 22.0,
        arbitrageGainNaira: 6200000,
      },
      glutWindow: {
        startDate: 'Jun 15',
        endDate: 'Jul 31',
        glutDropPercent: 16.0,
        pricePerTonAtGlut: 152000,
        pricePerBagAtGlut: 15200,
      },
      postHarvestArbitrage: {
        recommendedMethod: 'Centralized Co-op Steam Sterilization & Olein Separation',
        targetSaleMonth: 'Nov – Jan (Off-Season Festival Surcharge)',
        targetPricePerTon: 245000,
        netArbitrageGainPerTon: 68000,
        storageCostEstPerTon: 12000,
      },
      negotiationTactics: [
        'Aggregate smallholder fruit clusters within 24 hours of harvest to prevent Free Fatty Acid (FFA) spikes over 5%.',
        'Directly supply Presco or Okomu crude palm oil (CPO) refineries under indexed commodity pricing.',
        'Store red palm oil in stainless food-grade drums for 90-day seasonal resale when production flushes cease.'
      ],
      anchorOfftakers: ['Presco PLC Obaretin', 'Okomu Oil Palm Company', 'PZ Wilmar', 'Onitsha Industrial Cooking Oil Refiners'],
      qualityBenchmark: 'Max 5.0% FFA, Oil-to-Bunch Ratio > 22%, Zero Soil Debris',
      monthlyTrends: [
        { month: 'Jan', historicalYieldTons: 2200, projectedYieldTons: 2500, projectedPricePerTon: 220000, projectedPricePerBag: 22000, offtakerDemandScore: 92, marketSentiment: 'Off-Season High' },
        { month: 'Feb', historicalYieldTons: 3800, projectedYieldTons: 4300, projectedPricePerTon: 205000, projectedPricePerBag: 20500, offtakerDemandScore: 95, marketSentiment: 'Bullish' },
        { month: 'Mar', historicalYieldTons: 7800, projectedYieldTons: 8900, projectedPricePerTon: 195000, projectedPricePerBag: 19500, isOptimalHarvest: true, offtakerDemandScore: 97, marketSentiment: 'Optimal Peak' },
        { month: 'Apr', historicalYieldTons: 11200, projectedYieldTons: 12800, projectedPricePerTon: 185000, projectedPricePerBag: 18500, isOptimalHarvest: true, offtakerDemandScore: 96, marketSentiment: 'Optimal Peak' },
        { month: 'May', historicalYieldTons: 14500, projectedYieldTons: 16800, projectedPricePerTon: 178000, projectedPricePerBag: 17800, isOptimalHarvest: true, offtakerDemandScore: 91, marketSentiment: 'Optimal Peak' },
        { month: 'Jun', historicalYieldTons: 11000, projectedYieldTons: 12400, projectedPricePerTon: 160000, projectedPricePerBag: 16000, isGlutPeriod: true, offtakerDemandScore: 74, marketSentiment: 'Glut Drop' },
        { month: 'Jul', historicalYieldTons: 7500, projectedYieldTons: 8200, projectedPricePerTon: 152000, projectedPricePerBag: 15200, isGlutPeriod: true, offtakerDemandScore: 68, marketSentiment: 'Glut Drop' },
        { month: 'Aug', historicalYieldTons: 4200, projectedYieldTons: 4600, projectedPricePerTon: 180000, projectedPricePerBag: 18000, offtakerDemandScore: 85, marketSentiment: 'Stable' },
      ],
    },
  ],

  // 5. SOUTH EAST (Staple Tubers & Abakaliki Rice)
  south_east: [
    {
      cropId: 'se_rice',
      cropName: 'Paddy Rice (Abakaliki)',
      variety: 'Faro 44 (SiPi 692033 - High-Yield Long Grain)',
      clusterId: 'south_east',
      unit: '100kg Bag',
      optimalWindow: {
        startDate: 'Oct 15',
        endDate: 'Nov 12',
        timingLabel: 'Pre-Festival Milling Premium Window',
        expectedYieldTons: 15200,
        pricePerTonAtWindow: 540000,
        pricePerBag: 54000,
        premiumVsGlutPercent: 23.8,
        arbitrageGainNaira: 9200000,
      },
      glutWindow: {
        startDate: 'Dec 20',
        endDate: 'Jan 25',
        glutDropPercent: 17.5,
        pricePerTonAtGlut: 436000,
        pricePerBagAtGlut: 43600,
      },
      postHarvestArbitrage: {
        recommendedMethod: 'Parboiled Steam-Drying & Hermetic Grain Storage',
        targetSaleMonth: 'Late Nov – Mid Dec (Christmas Peak)',
        targetPricePerTon: 620000,
        netArbitrageGainPerTon: 145000,
        storageCostEstPerTon: 22000,
      },
      negotiationTactics: [
        'Time cooperative de-stoning and parboiling runs for early November to capture the commercial banquet holiday rush.',
        'Market directly to Onitsha Main Market and Ogbete Enugu distributor syndicates to eliminate up to 3 tiers of middleman margins.',
        'Standardize on 50kg branded woven sacks featuring co-op traceability QR codes to claim a ₦2,500/bag premium.'
      ],
      anchorOfftakers: ['Ebonyi State Modern Rice Mill', 'Coscharis Rice Anaku', 'Onitsha Grain Distributors Association', 'Stallion Group'],
      qualityBenchmark: 'Moisture < 13.5%, Head Rice Yield > 65%, Zero Black Specks/Stones',
      monthlyTrends: [
        { month: 'Jul', historicalYieldTons: 1100, projectedYieldTons: 1300, projectedPricePerTon: 580000, projectedPricePerBag: 58000, offtakerDemandScore: 94, marketSentiment: 'Off-Season High' },
        { month: 'Aug', historicalYieldTons: 1800, projectedYieldTons: 2100, projectedPricePerTon: 560000, projectedPricePerBag: 56000, offtakerDemandScore: 92, marketSentiment: 'Bullish' },
        { month: 'Sep', historicalYieldTons: 4200, projectedYieldTons: 4800, projectedPricePerTon: 550000, projectedPricePerBag: 55000, offtakerDemandScore: 95, marketSentiment: 'Bullish' },
        { month: 'Oct', historicalYieldTons: 8900, projectedYieldTons: 10400, projectedPricePerTon: 545000, projectedPricePerBag: 54500, isOptimalHarvest: true, offtakerDemandScore: 98, marketSentiment: 'Optimal Peak' },
        { month: 'Nov', historicalYieldTons: 13200, projectedYieldTons: 15200, projectedPricePerTon: 540000, projectedPricePerBag: 54000, isOptimalHarvest: true, offtakerDemandScore: 96, marketSentiment: 'Optimal Peak' },
        { month: 'Dec', historicalYieldTons: 14500, projectedYieldTons: 16100, projectedPricePerTon: 460000, projectedPricePerBag: 46000, isGlutPeriod: true, offtakerDemandScore: 70, marketSentiment: 'Glut Drop' },
        { month: 'Jan', historicalYieldTons: 11400, projectedYieldTons: 12200, projectedPricePerTon: 436000, projectedPricePerBag: 43600, isGlutPeriod: true, offtakerDemandScore: 62, marketSentiment: 'Glut Drop' },
        { month: 'Feb', historicalYieldTons: 5200, projectedYieldTons: 5800, projectedPricePerTon: 510000, projectedPricePerBag: 51000, offtakerDemandScore: 84, marketSentiment: 'Stable' },
      ],
    },
  ],

  // 6. NORTH EAST (Pulses, Sorghum & Highland Agriculture)
  north_east: [
    {
      cropId: 'ne_beans',
      cropName: 'Cowpea (Brown Honey Beans / Oloyin)',
      variety: 'IT90K-277-2 (Pod Borer Resistant Early Maturing)',
      clusterId: 'north_east',
      unit: '100kg Bag',
      optimalWindow: {
        startDate: 'Oct 05',
        endDate: 'Oct 30',
        timingLabel: 'Post-Rains Weevil-Free Early Window',
        expectedYieldTons: 11800,
        pricePerTonAtWindow: 640000,
        pricePerBag: 64000,
        premiumVsGlutPercent: 26.5,
        arbitrageGainNaira: 12400000,
      },
      glutWindow: {
        startDate: 'Nov 25',
        endDate: 'Jan 10',
        glutDropPercent: 21.0,
        pricePerTonAtGlut: 505000,
        pricePerBagAtGlut: 50500,
      },
      postHarvestArbitrage: {
        recommendedMethod: 'Triple-Bagging Hermetic Technology (Zero Chemical Residue)',
        targetSaleMonth: 'April – June (Ramadan / Lean Season Spike)',
        targetPricePerTon: 810000,
        netArbitrageGainPerTon: 225000,
        storageCostEstPerTon: 28000,
      },
      negotiationTactics: [
        'Certify beans as organically preserved via PICS triple-bagging to secure Southern retail chains seeking chemical-free food pulses.',
        'Consolidate Taraba & Gombe co-op lots into dedicated articulated trucks direct to Bodija Ibadan and Mile 12 Lagos.',
        'Insist on prompt weigh-in at regional exchanges before storage pests reduce batch classification from Grade 1 to Grade 2.'
      ],
      anchorOfftakers: ['Gombe Grain Exchange Bulkers', 'Bodija Food Wholesalers', 'Honeywell Flour Mills', 'UN World Food Programme (WFP) Local Procurement'],
      qualityBenchmark: 'Max 11.5% Moisture, Zero Weevil Exit Holes, Clean Brown Coat',
      monthlyTrends: [
        { month: 'Jul', historicalYieldTons: 600, projectedYieldTons: 700, projectedPricePerTon: 710000, projectedPricePerBag: 71000, offtakerDemandScore: 95, marketSentiment: 'Off-Season High' },
        { month: 'Aug', historicalYieldTons: 1200, projectedYieldTons: 1400, projectedPricePerTon: 690000, projectedPricePerBag: 69000, offtakerDemandScore: 92, marketSentiment: 'Off-Season High' },
        { month: 'Sep', historicalYieldTons: 3100, projectedYieldTons: 3600, projectedPricePerTon: 670000, projectedPricePerBag: 67000, offtakerDemandScore: 96, marketSentiment: 'Bullish' },
        { month: 'Oct', historicalYieldTons: 7400, projectedYieldTons: 8900, projectedPricePerTon: 640000, projectedPricePerBag: 64000, isOptimalHarvest: true, offtakerDemandScore: 98, marketSentiment: 'Optimal Peak' },
        { month: 'Nov', historicalYieldTons: 10800, projectedYieldTons: 11800, projectedPricePerTon: 540000, projectedPricePerBag: 54000, isGlutPeriod: true, offtakerDemandScore: 68, marketSentiment: 'Glut Drop' },
        { month: 'Dec', historicalYieldTons: 9800, projectedYieldTons: 10400, projectedPricePerTon: 505000, projectedPricePerBag: 50500, isGlutPeriod: true, offtakerDemandScore: 60, marketSentiment: 'Glut Drop' },
        { month: 'Jan', historicalYieldTons: 6200, projectedYieldTons: 6600, projectedPricePerTon: 580000, projectedPricePerBag: 58000, offtakerDemandScore: 78, marketSentiment: 'Stable' },
        { month: 'Feb', historicalYieldTons: 3400, projectedYieldTons: 3800, projectedPricePerTon: 720000, projectedPricePerBag: 72000, offtakerDemandScore: 94, marketSentiment: 'Off-Season High' },
      ],
    },
  ],
};

// Fallback / National composite
CLUSTER_CROP_FORECASTS.all_nigeria = [
  ...CLUSTER_CROP_FORECASTS.north_central,
  ...CLUSTER_CROP_FORECASTS.north_west,
];

export function getCropForecastsForCluster(clusterId: FarmingClusterId | string): CropYieldForecast[] {
  let target = clusterId;
  if (target === 'ogun') target = 'south_west';
  if (target === 'kaduna') target = 'north_west';
  return CLUSTER_CROP_FORECASTS[target] || CLUSTER_CROP_FORECASTS.north_central;
}
