import { FarmingCluster, FarmingClusterId } from '../types';

export const NIGERIA_FARMING_CLUSTERS: FarmingCluster[] = [
  {
    id: 'north_west',
    name: 'North West Grains & Vegetable Belt',
    shortName: 'North West',
    zone: 'Sudan & Sahel Savannah',
    states: ['Kano', 'Kaduna', 'Kebbi', 'Sokoto', 'Katsina', 'Zamfara', 'Jigawa'],
    primaryHub: 'Dawanau International Grains Market, Kano',
    primaryCrops: ['Maize', 'Rice', 'Tomato', 'Onion', 'Sorghum', 'Wheat', 'Ginger', 'Cowpea'],
    rainfallRegime: 'Unimodal (Single August Peak, 650–1,100mm, Rapid Oct Cessation)',
    annualRainfallMm: 980,
    coordinates: { lat: 11.9964, lon: 8.5167 }, // Kano center
    activeFarmers: 6840,
    cooperativesCount: 112,
    yieldProcessedTons: 38200,
    preventedLossTons: 8400,
    avgReliabilityScore: 89,
    soilCharacteristics: 'Sandy loam to ferruginous soils with high organic matter in Fadama basins; ideal for cereal grains and dry-season furrow irrigation.',
    description: 'The grain and vegetable production engine of Nigeria, powered by extensive rainfed cereals and high-yield dry-season Fadama irrigation along the Hadejia-Jama’are and Rima river basins.'
  },
  {
    id: 'north_central',
    name: 'North Central Middle Belt Food Basket',
    shortName: 'North Central',
    zone: 'Southern Guinea Savannah & Jos Plateau',
    states: ['Benue', 'Plateau', 'Niger', 'Nasarawa', 'Kogi', 'Kwara', 'FCT Abuja'],
    primaryHub: 'Zaki Biam International Yam Market, Benue',
    primaryCrops: ['Yam', 'Cassava', 'Paddy Rice', 'Sesame', 'Irish Potato', 'Soybean', 'Maize', 'Cashew'],
    rainfallRegime: 'Extended Unimodal to Sub-humid (April–October, 1,150–1,600mm)',
    annualRainfallMm: 1380,
    coordinates: { lat: 7.7322, lon: 8.5214 }, // Makurdi / Benue center
    activeFarmers: 5920,
    cooperativesCount: 94,
    yieldProcessedTons: 34100,
    preventedLossTons: 7100,
    avgReliabilityScore: 91,
    soilCharacteristics: 'Deep alluvial silty loams along the Niger-Benue river confluence with temperate volcanic soils on the Jos Plateau.',
    description: 'Known as the Food Basket of the Nation. Leads West Africa in commercial white guinea yam and sesame export bulking, alongside temperate potato horticulture on the Jos Plateau.'
  },
  {
    id: 'north_east',
    name: 'North East Savannah & Highland Basin',
    shortName: 'North East',
    zone: 'Sahel Savannah & Mambilla Highlands',
    states: ['Taraba', 'Adamawa', 'Gombe', 'Bauchi', 'Borno', 'Yobe'],
    primaryHub: 'Gombe Commodity Hub & Wukari Yam Exchange',
    primaryCrops: ['Cowpea (Beans)', 'Sorghum', 'Millet', 'Highland Tea/Coffee', 'Cotton', 'Sesame', 'Livestock'],
    rainfallRegime: 'Unimodal Semi-Arid (North: 450–750mm) to Highland Pluvial (Mambilla: 1,850mm)',
    annualRainfallMm: 890,
    coordinates: { lat: 10.2897, lon: 11.1673 }, // Gombe center
    activeFarmers: 3450,
    cooperativesCount: 56,
    yieldProcessedTons: 19400,
    preventedLossTons: 4200,
    avgReliabilityScore: 86,
    soilCharacteristics: 'Drought-tolerant sandy soils in the Chad basin shifting into rich volcanic and montane organic loams on Mambilla Plateau.',
    description: 'A dual-agrozone powerhouse producing staple dryland pulses and sorghum in the plains, and premium export Arabica coffee, highland tea, and dairy on the Mambilla mountain range.'
  },
  {
    id: 'south_west',
    name: 'South West Rainforest & Starch Belt',
    shortName: 'South West',
    zone: 'Lowland Rainforest & Derived Savannah',
    states: ['Oyo', 'Ogun', 'Ondo', 'Osun', 'Ekiti', 'Lagos'],
    primaryHub: 'Bodija (Ibadan) & Mile 12 (Lagos) Wholesale Hubs',
    primaryCrops: ['Cassava (High-Starch)', 'Cocoa', 'Oil Palm', 'Bimodal Maize', 'Cashew', 'Plantain', 'Poultry'],
    rainfallRegime: 'Bimodal Double Peak (June & Sept with August Break, 1,350–1,800mm)',
    annualRainfallMm: 1520,
    coordinates: { lat: 7.1557, lon: 3.3458 }, // Abeokuta / Ogun center
    activeFarmers: 5120,
    cooperativesCount: 88,
    yieldProcessedTons: 29800,
    preventedLossTons: 6800,
    avgReliabilityScore: 88,
    soilCharacteristics: 'Weathered basement complex loams and clay loams rich in iron oxides, excellent for perennial tree crops and deep-rooted cassava tubers.',
    description: 'Nigeria’s industrial cassava starch processing heartland and premier cocoa belt. Benefits from bimodal rainfall allowing two full cropping cycles each calendar year.'
  },
  {
    id: 'south_south',
    name: 'South South Tree Crop & Wetlands Basin',
    shortName: 'South South',
    zone: 'Humid Rainforest & Coastal Wetlands',
    states: ['Edo', 'Delta', 'Cross River', 'Rivers', 'Akwa Ibom', 'Bayelsa'],
    primaryHub: 'New Benin Market & Ikom Cocoa Gateway',
    primaryCrops: ['Oil Palm', 'Natural Rubber', 'Cocoa', 'Cassava', 'Plantain', 'Fisheries & Aquaculture'],
    rainfallRegime: 'Continuous Humid Tropical (March–November, 2,200–3,800mm)',
    annualRainfallMm: 2650,
    coordinates: { lat: 6.3350, lon: 5.6037 }, // Benin City center
    activeFarmers: 3780,
    cooperativesCount: 62,
    yieldProcessedTons: 24500,
    preventedLossTons: 5100,
    avgReliabilityScore: 90,
    soilCharacteristics: 'Highly leached coastal plain sands and rich alluvial hydromorphic soils in freshwater river floodplains.',
    description: 'The epicenter of Nigeria’s oil palm plantations (NIFOR axis), natural rubber latex extraction, and Cross River cocoa agroforestry, backed by abundant year-round precipitation.'
  },
  {
    id: 'south_east',
    name: 'South East Agrarian Basin & Rice Corridor',
    shortName: 'South East',
    zone: 'Tropical Rainforest & Savannah Escarpments',
    states: ['Ebonyi', 'Anambra', 'Enugu', 'Imo', 'Abia'],
    primaryHub: 'Abakaliki Rice Mill Market & Onitsha Main Market',
    primaryCrops: ['Abakaliki Rice', 'Cassava', 'White Yam', 'Oil Palm', 'Cocoyam', 'Cashew'],
    rainfallRegime: 'Bimodal Heavy Precipitation (April–October, 1,700–2,300mm)',
    annualRainfallMm: 1950,
    coordinates: { lat: 6.3249, lon: 8.1137 }, // Abakaliki / Ebonyi center
    activeFarmers: 4340,
    cooperativesCount: 71,
    yieldProcessedTons: 25900,
    preventedLossTons: 5800,
    avgReliabilityScore: 89,
    soilCharacteristics: 'Fertile shale-derived clayey soils in the Ebonyi river basin with high water retention capacity, ideal for lowland paddy rice.',
    description: 'Renowned for the Abakaliki rice milling cluster—one of West Africa’s largest grain processing concentrations—as well as intensive cooperative yam and cassava root systems.'
  }
];

export const NATIONAL_CLUSTER_SUMMARY: FarmingCluster = {
  id: 'all_nigeria',
  name: 'All Nigeria National Agricultural Grid',
  shortName: 'All Nigeria',
  zone: 'National Overview (6 Geopolitical Zones)',
  states: ['All 36 States + FCT Abuja'],
  primaryHub: 'National Food Security & Inter-State Trade Corridors',
  primaryCrops: ['Cassava', 'Yam', 'Grain Maize', 'Paddy Rice', 'Sorghum', 'Tomato', 'Oil Palm', 'Cocoa'],
  rainfallRegime: 'Sub-Saharan Multi-Zone (Unimodal North, Bimodal South, Highland Montane)',
  annualRainfallMm: 1560,
  coordinates: { lat: 9.0765, lon: 7.3986 }, // Abuja center
  activeFarmers: 28450,
  cooperativesCount: 483,
  yieldProcessedTons: 171900,
  preventedLossTons: 37400,
  avgReliabilityScore: 89,
  soilCharacteristics: 'Rich ecological diversity ranging from Sahelian and Sudan sandy loams to alluvial floodplains and tropical volcanic rainforest soils.',
  description: 'Comprehensive nationwide integration connecting smallholders across all 6 agro-ecological zones to national supply chains, cooperative credit, and multimodal AI diagnostics.'
};

export function getClusterById(id: FarmingClusterId | string): FarmingCluster {
  if (id === 'all_nigeria') return NATIONAL_CLUSTER_SUMMARY;
  const found = NIGERIA_FARMING_CLUSTERS.find(c => c.id === id);
  return found || NIGERIA_FARMING_CLUSTERS[0];
}
