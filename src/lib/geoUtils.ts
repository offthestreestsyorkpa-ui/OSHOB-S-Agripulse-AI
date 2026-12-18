import { FarmingClusterId } from '../types';

export interface GeoCoordinate {
  latitude: number;
  longitude: number;
  accuracy?: number | null; // meters
  altitude?: number | null; // meters
}

export interface HubLocation {
  id: string;
  name: string;
  type: 'regional_hub' | 'cooperative_depot' | 'processing_mill';
  coordinates: { lat: number; lon: number };
  clusterId: FarmingClusterId;
  capacityTonsPerDay: number;
  accessRoadType: 'Expressway/Asphalt' | 'Paved Agro-Corridor' | 'Graded Feeder';
}

export interface LogisticsTag {
  tier: 'Tier 1' | 'Tier 2' | 'Tier 3';
  tierLabel: string;
  haulageDistanceKm: number;
  nearestHubName: string;
  nearestHubType: string;
  transitEstimateMins: number;
  evacuationFeasibility: 'Direct Dispatch' | 'Consolidated' | 'Transshipment';
  logisticsGrade: string;
  badgeStyle: string;
}

// Known Regional Hubs & Key Aggregation Depots across Nigeria
export const CLUSTER_LOGISTICS_HUBS: Record<string, HubLocation[]> = {
  south_west: [
    {
      id: 'sw-hub-1',
      name: 'Bodija Regional Wholesale Depot (Ibadan)',
      type: 'regional_hub',
      coordinates: { lat: 7.4344, lon: 3.9063 },
      clusterId: 'south_west',
      capacityTonsPerDay: 450,
      accessRoadType: 'Expressway/Asphalt'
    },
    {
      id: 'sw-hub-2',
      name: 'Abeokuta North Starch & Cassava Silo Hub',
      type: 'processing_mill',
      coordinates: { lat: 7.1850, lon: 3.3320 },
      clusterId: 'south_west',
      capacityTonsPerDay: 180,
      accessRoadType: 'Paved Agro-Corridor'
    },
    {
      id: 'sw-hub-3',
      name: 'Ikenne Remo Industrial Agro-Depot',
      type: 'cooperative_depot',
      coordinates: { lat: 6.8718, lon: 3.7122 },
      clusterId: 'south_west',
      capacityTonsPerDay: 120,
      accessRoadType: 'Paved Agro-Corridor'
    },
    {
      id: 'sw-hub-4',
      name: 'Ijebu-Ode Cocoa Grading Station',
      type: 'cooperative_depot',
      coordinates: { lat: 6.8206, lon: 3.9173 },
      clusterId: 'south_west',
      capacityTonsPerDay: 150,
      accessRoadType: 'Graded Feeder'
    }
  ],
  north_west: [
    {
      id: 'nw-hub-1',
      name: 'Dawanau International Grains Terminal (Kano)',
      type: 'regional_hub',
      coordinates: { lat: 12.0450, lon: 8.4410 },
      clusterId: 'north_west',
      capacityTonsPerDay: 1200,
      accessRoadType: 'Expressway/Asphalt'
    },
    {
      id: 'nw-hub-2',
      name: 'Makarfi Grain Silos & Aggregation Center',
      type: 'cooperative_depot',
      coordinates: { lat: 11.3780, lon: 7.8760 },
      clusterId: 'north_west',
      capacityTonsPerDay: 350,
      accessRoadType: 'Paved Agro-Corridor'
    },
    {
      id: 'nw-hub-3',
      name: 'Zaria Tomato & Seed Cold Depots',
      type: 'processing_mill',
      coordinates: { lat: 11.0855, lon: 7.7199 },
      clusterId: 'north_west',
      capacityTonsPerDay: 280,
      accessRoadType: 'Paved Agro-Corridor'
    }
  ],
  north_central: [
    {
      id: 'nc-hub-1',
      name: 'Zaki Biam International Yam Terminal (Benue)',
      type: 'regional_hub',
      coordinates: { lat: 7.5255, lon: 9.6105 },
      clusterId: 'north_central',
      capacityTonsPerDay: 800,
      accessRoadType: 'Paved Agro-Corridor'
    },
    {
      id: 'nc-hub-2',
      name: 'Makurdi Confluence Rice Milling Terminal',
      type: 'processing_mill',
      coordinates: { lat: 7.7322, lon: 8.5214 },
      clusterId: 'north_central',
      capacityTonsPerDay: 320,
      accessRoadType: 'Expressway/Asphalt'
    },
    {
      id: 'nc-hub-3',
      name: 'Keffi Sesame Aggregation Sheds',
      type: 'cooperative_depot',
      coordinates: { lat: 8.8471, lon: 7.8736 },
      clusterId: 'north_central',
      capacityTonsPerDay: 140,
      accessRoadType: 'Graded Feeder'
    }
  ],
  south_east: [
    {
      id: 'se-hub-1',
      name: 'Abakaliki Central Rice Mill Industrial Hub',
      type: 'regional_hub',
      coordinates: { lat: 6.3249, lon: 8.1137 },
      clusterId: 'south_east',
      capacityTonsPerDay: 650,
      accessRoadType: 'Paved Agro-Corridor'
    },
    {
      id: 'se-hub-2',
      name: 'Anambra River Basin Paddy Collection Center',
      type: 'cooperative_depot',
      coordinates: { lat: 6.2730, lon: 6.8390 },
      clusterId: 'south_east',
      capacityTonsPerDay: 220,
      accessRoadType: 'Graded Feeder'
    },
    {
      id: 'se-hub-3',
      name: 'Nsukka Heritage Agro-Market Terminal',
      type: 'cooperative_depot',
      coordinates: { lat: 6.8568, lon: 7.3958 },
      clusterId: 'south_east',
      capacityTonsPerDay: 160,
      accessRoadType: 'Paved Agro-Corridor'
    }
  ],
  south_south: [
    {
      id: 'ss-hub-1',
      name: 'Benin City Central Palm Oil Tank Farm & Depot',
      type: 'regional_hub',
      coordinates: { lat: 6.3350, lon: 5.6037 },
      clusterId: 'south_south',
      capacityTonsPerDay: 500,
      accessRoadType: 'Expressway/Asphalt'
    },
    {
      id: 'ss-hub-2',
      name: 'Delta Plantain & Roots Transit Terminal',
      type: 'cooperative_depot',
      coordinates: { lat: 5.5442, lon: 5.7603 },
      clusterId: 'south_south',
      capacityTonsPerDay: 190,
      accessRoadType: 'Paved Agro-Corridor'
    },
    {
      id: 'ss-hub-3',
      name: 'Cross River Cocoa & Oil Palm Terminal (Ikom)',
      type: 'processing_mill',
      coordinates: { lat: 5.9631, lon: 8.3306 },
      clusterId: 'south_south',
      capacityTonsPerDay: 260,
      accessRoadType: 'Paved Agro-Corridor'
    }
  ],
  north_east: [
    {
      id: 'ne-hub-1',
      name: 'Gombe Commodity Terminal & Pulse Silos',
      type: 'regional_hub',
      coordinates: { lat: 10.2897, lon: 11.1673 },
      clusterId: 'north_east',
      capacityTonsPerDay: 420,
      accessRoadType: 'Expressway/Asphalt'
    },
    {
      id: 'ne-hub-2',
      name: 'Wukari Grain Exchange Depot',
      type: 'cooperative_depot',
      coordinates: { lat: 7.8700, lon: 9.7800 },
      clusterId: 'north_east',
      capacityTonsPerDay: 210,
      accessRoadType: 'Paved Agro-Corridor'
    },
    {
      id: 'ne-hub-3',
      name: 'Mambilla Mountain Agro-Collection Post',
      type: 'cooperative_depot',
      coordinates: { lat: 7.0833, lon: 11.2500 },
      clusterId: 'north_east',
      capacityTonsPerDay: 90,
      accessRoadType: 'Graded Feeder'
    }
  ]
};

/**
 * Calculates great-circle distance between two geographic coordinates using the Haversine formula
 */
export function calculateHaversineDistanceKm(
  lat1: number, 
  lon1: number, 
  lat2: number, 
  lon2: number
): number {
  const R = 6371; // Earth's mean radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
    
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.round(distance * 10) / 10;
}

/**
 * Finds the closest logistics aggregation hub for a given coordinate within a cluster
 */
export function findNearestLogisticsHub(
  lat: number, 
  lon: number, 
  clusterKey: string = 'south_west'
): { hub: HubLocation; distanceKm: number } {
  const key = clusterKey === 'all_nigeria' ? 'south_west' : clusterKey;
  const hubs = CLUSTER_LOGISTICS_HUBS[key] || CLUSTER_LOGISTICS_HUBS.south_west;

  let nearestHub = hubs[0];
  let minDistance = calculateHaversineDistanceKm(lat, lon, nearestHub.coordinates.lat, nearestHub.coordinates.lon);

  for (let i = 1; i < hubs.length; i++) {
    const dist = calculateHaversineDistanceKm(lat, lon, hubs[i].coordinates.lat, hubs[i].coordinates.lon);
    if (dist < minDistance) {
      minDistance = dist;
      nearestHub = hubs[i];
    }
  }

  return {
    hub: nearestHub,
    distanceKm: minDistance
  };
}

/**
 * Derives logistics mapping tier, transit estimate, and route feasibility
 */
export function deriveLogisticsTag(
  lat: number, 
  lon: number, 
  clusterKey: string
): LogisticsTag {
  const { hub, distanceKm } = findNearestLogisticsHub(lat, lon, clusterKey);

  if (distanceKm <= 15) {
    return {
      tier: 'Tier 1',
      tierLabel: 'Tier 1 (<15km)',
      haulageDistanceKm: distanceKm,
      nearestHubName: hub.name,
      nearestHubType: hub.type,
      transitEstimateMins: Math.max(12, Math.round(distanceKm * 2.2)),
      evacuationFeasibility: 'Direct Dispatch',
      logisticsGrade: 'Primary Route',
      badgeStyle: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
    };
  } else if (distanceKm <= 45) {
    return {
      tier: 'Tier 2',
      tierLabel: 'Tier 2 (15–45km)',
      haulageDistanceKm: distanceKm,
      nearestHubName: hub.name,
      nearestHubType: hub.type,
      transitEstimateMins: Math.round(distanceKm * 2.8),
      evacuationFeasibility: 'Consolidated',
      logisticsGrade: 'Secondary Route',
      badgeStyle: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300 dark:border-amber-800'
    };
  } else {
    return {
      tier: 'Tier 3',
      tierLabel: 'Tier 3 (>45km)',
      haulageDistanceKm: distanceKm,
      nearestHubName: hub.name,
      nearestHubType: hub.type,
      transitEstimateMins: Math.round(distanceKm * 3.5),
      evacuationFeasibility: 'Transshipment',
      logisticsGrade: 'Feeder Road',
      badgeStyle: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800'
    };
  }
}

/**
 * Formats coordinates into high-precision standard geographical notation
 */
export function formatCoordinates(lat: number, lon: number, accuracyMeters?: number | null): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  const absLat = Math.abs(lat).toFixed(5);
  const absLon = Math.abs(lon).toFixed(5);
  
  if (accuracyMeters !== undefined && accuracyMeters !== null) {
    return `${absLat}° ${latDir}, ${absLon}° ${lonDir} (±${Math.round(accuracyMeters)}m)`;
  }
  return `${absLat}° ${latDir}, ${absLon}° ${lonDir}`;
}
