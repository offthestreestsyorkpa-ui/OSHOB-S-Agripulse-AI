export type ViewState = 'dashboard' | 'farmer_registration' | 'scanner' | 'marketplace' | 'credit' | 'ussd' | 'field_agent' | 'regional_commons';

export interface CropDisease {
  id: string;
  name: string;
  confidence: number;
  organicTreatment: string;
  chemicalTreatment: string;
  yieldImpact: string;
  cropIdentified?: string;
  severity?: 'Healthy' | 'Mild' | 'Moderate' | 'Severe';
  symptomsObserved?: string[];
  preventionTip?: string;
  analysisMode?: 'gemini-4-hydrogen' | 'offline-edge';
}

export interface MarketPrice {
  marketName: string;
  pricePerBag: number;
  distanceKm: number;
}

export interface Transaction {
  id: string;
  date: string;
  amount: number;
  type: 'sale' | 'loan_repayment' | 'input_purchase';
  status: 'completed' | 'pending';
}

export interface FarmerProfile {
  id: string;
  name: string;
  reliabilityScore: number; // 0 to 100
  totalTransactions: number;
  activeLoan: number;
}

export interface DailyForecast {
  day: string;
  date: string;
  condition: string;
  tempMax: number;
  tempMin: number;
  rainfallMm: number;
  rainProbability: number;
  icon: 'sun' | 'cloud' | 'rain' | 'thunder' | 'drizzle';
}

export interface MonthlyRainfall {
  month: string;
  rainfallMm: number;
  historicalAvgMm: number;
  isPlantingWindow: boolean;
  status: 'dry' | 'planting' | 'peak' | 'tapering' | 'break';
  label: string;
}

export interface CropSchedule {
  crop: string;
  variety: string;
  plantingWindow: string;
  harvestWindow: string;
  status: 'optimal' | 'active' | 'preparation' | 'harvest' | 'cessation';
  statusLabel: string;
  agronomicTip: string;
}

export type FarmingClusterId = 
  | 'all_nigeria'
  | 'north_west'
  | 'north_central'
  | 'north_east'
  | 'south_west'
  | 'south_south'
  | 'south_east';

export interface FarmingCluster {
  id: FarmingClusterId;
  name: string;
  shortName: string;
  zone: string;
  states: string[];
  primaryHub: string;
  primaryCrops: string[];
  rainfallRegime: string;
  annualRainfallMm: number;
  coordinates: { lat: number; lon: number };
  activeFarmers: number;
  cooperativesCount: number;
  yieldProcessedTons: number;
  preventedLossTons: number;
  avgReliabilityScore: number;
  soilCharacteristics: string;
  description: string;
}

export interface ClusterWeatherProfile {
  id: FarmingClusterId | string;
  name: string;
  state: string;
  zone: string;
  coordinates: { lat: number; lon: number };
  rainfallRegime: string;
  annualAverageMm: number;
  current: {
    temp: number;
    feelsLike: number;
    humidity: number;
    windSpeedKmH: number;
    soilMoisturePercent: number;
    condition: string;
    todayRainfallMm: number;
    rainProbability: number;
    lastUpdated: string;
  };
  forecast: DailyForecast[];
  monthlyRainfall: MonthlyRainfall[];
  schedules: CropSchedule[];
  currentSeasonalAlert: string;
  plantingAdvice: string;
}

export type UserRole = 'field_agent' | 'coop_manager' | 'credit_officer' | 'admin';

export type SyncActionType = 
  | 'REGISTER_FARMER'
  | 'LOG_YIELD'
  | 'RECORD_SOIL_SAMPLE'
  | 'DISBURSE_INPUT_VOUCHER'
  | 'PATHOLOGY_FIELD_ALERT'
  | 'BOOK_COOP_ASSET'
  | 'POST_WARD_ALERT'
  | 'SUBMIT_LOAN'
  | 'CONFIRM_PICKUP';

export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

export interface PendingSyncAction {
  id: string;
  type: SyncActionType;
  title: string;
  summary: string;
  payload: Record<string, any>;
  timestamp: number;
  status: SyncStatus;
  retryCount: number;
  errorMessage?: string;
  syncedAt?: number;
}

export interface DailyMarketQuote {
  marketId: string;
  marketName: string;
  shortName: string;
  state: string;
  currentPrice: number;
  yesterdayPrice: number;
  change24hNaira: number;
  change24hPercent: number;
  high24h: number;
  low24h: number;
  supplyVolume: 'Abundant' | 'Moderate' | 'Constrained' | 'Glut';
  weeklyTrend: { day: string; price: number }[];
  corridorNote: string;
  distanceKmFromClusters: Record<string, number>;
}

export interface CommodityMarketTrend {
  produceId: string;
  produceName: string;
  category: 'Tuber & Starch' | 'Cereal Grain' | 'Pulse & Legume' | 'Horticulture';
  unitLabel: string;
  defaultFarmgateBenchmark: number;
  nationalAvgPrice: number;
  national24hChange: number;
  topArbitrageMarket: string;
  topArbitrageSpreadNaira: number;
  marketQuotes: DailyMarketQuote[];
  lastUpdated: string;
  marketSentiment: string;
  driverAnalysis: string;
}

export interface MarketCitationSource {
  title: string;
  url: string;
}

export interface RealtimeMarketPricesResponse {
  timestamp: string;
  source: string;
  isLiveFeed: boolean;
  isSearchVerified?: boolean;
  verifiedAt?: string;
  fuelPriceIndexNairaPerLitre: number;
  dieselPriceNairaPerLitre?: number;
  pmsPriceNairaPerLitre?: number;
  haulageBenchmarkNote?: string;
  verifiedSources?: MarketCitationSource[];
  commodities: Record<string, CommodityMarketTrend>;
}

export interface CloudBookingRecord {
  id: string;
  ownerId: string;
  assetId: string;
  assetName: string;
  clusterId: string;
  farmerName: string;
  ward: string;
  slotLabel: string;
  plotCount: number;
  unitsBooked: number;
  totalNaira: number;
  perFarmerNaira: number;
  status: 'Requested' | 'Confirmed' | 'Completed' | 'Cancelled';
  source: 'web' | 'ussd';
  approvedByUid?: string;
  notes?: string;
  createdAtLabel: string;
}

export interface CloudLoanRecord {
  id: string;
  ownerId: string;
  farmerId: string;
  farmerName: string;
  cluster: string;
  reliabilityScore: number;
  principalNaira: number;
  tenorMonths: number;
  interestRate: string;
  totalInterestNaira: number;
  monthlyInstallmentNaira: number;
  totalRepaymentNaira: number;
  ussdVoucherCode: string;
  status: 'Pending Review' | 'Approved' | 'Disbursed' | 'Repaid' | 'Declined';
  reviewedByUid?: string;
  officerNote?: string;
  createdAtLabel: string;
}

export type SharedAssetCategory = 'Mechanization' | 'Cold Chain' | 'Processing';

export interface SharedAsset {
  id: string;
  clusterId: string;
  name: string;
  category: SharedAssetCategory;
  depotTown: string;
  cooperativeOwner: string;
  rateNaira: number;
  rateUnit: 'hectare' | 'day' | 'ton';
  coopDiscountPercent: number;
  capacityLabel: string;
  availableSlots: string[];
  maintenanceNote: string;
}

export interface AssetBooking {
  id: string;
  assetId: string;
  assetName: string;
  clusterId: string;
  farmerName: string;
  ward: string;
  slotLabel: string;
  plotCount: number;
  unitsBooked: number;
  totalNaira: number;
  perFarmerNaira: number;
  createdAt: string;
}

export interface ClusterSoilBaseline {
  clusterId: string;
  soilOrder: string;
  phMin: number;
  phMax: number;
  organicMatterPercent: number;
  nitrogenStatus: 'Low' | 'Moderate' | 'Adequate';
  phosphorusStatus: 'Low' | 'Moderate' | 'Adequate';
  potassiumStatus: 'Low' | 'Moderate' | 'Adequate';
  leachingRisk: 'High' | 'Moderate' | 'Low';
  regionalGuidance: string;
}

export interface CropNutrientGuide {
  cropId: string;
  cropName: string;
  basalProduct: string;
  basalBagsPerHa: number;
  basalTiming: string;
  topDressProduct: string;
  topDressBagsPerHa: number;
  topDressTiming: string;
  organicCompostTonsPerHa: number;
  bagPriceEstimateNaira: number;
  expectedYieldGainPercent: number;
  applicationWarning: string;
}

export interface RegionalAlert {
  id: string;
  clusterId: string;
  category: 'Pest & Disease' | 'Weather & Flood' | 'Market & Corridor' | 'Livestock Grazing';
  severity: 'Advisory' | 'Watch' | 'Urgent';
  title: string;
  wardLga: string;
  detail: string;
  actionStep: string;
  reportedBy: string;
  reportedAt: string;
  confirmations: number;
  isUserSubmitted?: boolean;
}

export interface CertifiedDepot {
  id: string;
  clusterId: string;
  name: string;
  townState: string;
  focus: string;
  verifiedStock: string[];
  referencePriceNote: string;
  extensionDeskHours: string;
}

export interface PlotLedgerEntry {
  id: string;
  clusterId: string;
  plotLabel: string;
  cropName: string;
  hectares: number;
  totalSpendNaira: number;
  expectedBags: number;
  breakEvenPerBag: number;
  recordedAt: string;
}

export type InvestmentCategory = 'Processing' | 'Cold Chain & Storage' | 'Mechanization Fleet' | 'Certified Inputs';

export interface RegionalInvestmentPlay {
  id: string;
  clusterId: string;
  title: string;
  category: InvestmentCategory;
  targetProduce: string;
  baseCapexNaira: number;
  workingCapitalNaira: number;
  annualNetProfitAtBaseNaira: number;
  paybackMonths: number;
  brandMarginDefaultPercent: number;
  farmerYieldBoostSummary: string;
  brandRevenueModel: string;
  equipmentAndAssetsNeeded: string[];
  riskMitigation: string;
}

export interface SavedInvestmentPlan {
  id: string;
  playId: string;
  title: string;
  clusterId: string;
  scaleUnits: number;
  totalCapitalNaira: number;
  projectedAnnualProfitNaira: number;
  brandProfitNaira: number;
  farmerUpliftNaira: number;
  roiPercent: number;
  savedAt: string;
}



