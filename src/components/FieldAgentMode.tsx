import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  UserPlus,
  MapPin,
  Sprout,
  Sparkles,
  ShieldAlert,
  Compass,
  Navigation,
  Radio,
  Truck,
  Route,
  LocateFixed,
  Crosshair,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Layers3,
  ArrowRight,
  Droplets,
  PackageCheck,
  Printer,
} from 'lucide-react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { OfflineSyncStatus } from './OfflineSyncStatus';
import { addSyncAction, getAllSyncActions, subscribeToOfflineDb } from '../lib/offlineDb';
import { useCluster } from '../context/ClusterContext';
import { useAuth } from '../context/AuthContext';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { NIGERIA_FARMING_CLUSTERS, getClusterById } from '../data/nigeriaClusters';
import { CLUSTER_COOPS } from '../data/clusterCoops';
import { PendingSyncAction, ViewState } from '../types';
import {
  CLUSTER_LOGISTICS_HUBS,
  deriveLogisticsTag,
  formatCoordinates,
  LogisticsTag,
  HubLocation,
} from '../lib/geoUtils';
import { PrintableReportModal, PrintableWaybillData } from './PrintableReportModal';

interface GeolocationState {
  status: 'idle' | 'acquiring' | 'acquired' | 'error';
  latitude: number;
  longitude: number;
  accuracy: number | null; // in meters
  altitude: number | null; // in meters
  timestamp: number | null;
  isFallback: boolean;
  errorMessage: string | null;
}

interface GeotaggedFarm {
  id: string;
  farmerName: string;
  cropType: string;
  farmSize: number;
  phone: string;
  cluster: string;
  zoneKey: string;
  lat: number;
  lon: number;
  accuracy: number | null;
  source: string;
  nearestHub: string;
  distanceKm: number;
  tier: string;
  evacuationFeasibility: string;
  recordedAt: string;
}

interface FieldAgentModeProps {
  setView?: (view: ViewState) => void;
}

export function FieldAgentMode({ setView }: FieldAgentModeProps) {
  const { selectedClusterId, setClusterId } = useCluster();
  const { user, agentProfile, authReady } = useAuth();

  const [isOnline, setIsOnline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });

  const activeZoneKey = selectedClusterId === 'all_nigeria' ? 'south_west' : selectedClusterId;
  const zoneMeta = CLUSTER_COOPS[activeZoneKey] || CLUSTER_COOPS.south_west;
  const clusterData = getClusterById(activeZoneKey);

  const [dispatchNotice, setDispatchNotice] = useState<string | null>(null);
  const [selectedMapFarm, setSelectedMapFarm] = useState<GeotaggedFarm | null>(null);
  const [selectedMapHub, setSelectedMapHub] = useState<HubLocation | null>(null);
  const [confirmedPickups, setConfirmedPickups] = useState<Record<string, boolean>>({});
  const [activeWaybill, setActiveWaybill] = useState<PrintableWaybillData | null>(null);

  // Geolocation API State
  const [geoState, setGeoState] = useState<GeolocationState>(() => ({
    status: 'idle',
    latitude: zoneMeta.defaultGps.lat,
    longitude: zoneMeta.defaultGps.lon,
    accuracy: null,
    altitude: null,
    timestamp: null,
    isFallback: true,
    errorMessage: null
  }));

  // Coordinate manual adjustment toggle
  const [isCustomCoordOpen, setIsCustomCoordOpen] = useState(false);
  const [customLat, setCustomLat] = useState(zoneMeta.defaultGps.lat.toString());
  const [customLon, setCustomLon] = useState(zoneMeta.defaultGps.lon.toString());

  // IndexedDB + Cloud Firestore registered farmers list for Logistics Mapping
  const [offlineFarms, setOfflineFarms] = useState<GeotaggedFarm[]>([]);
  const [cloudFarms, setCloudFarms] = useState<GeotaggedFarm[]>([]);

  // Calculate real-time logistics tagging based on active coordinates
  const logisticsTag: LogisticsTag = useMemo(() => {
    return deriveLogisticsTag(geoState.latitude, geoState.longitude, activeZoneKey);
  }, [geoState.latitude, geoState.longitude, activeZoneKey]);

  // Primary Geolocation Acquisition function using Web Geolocation API
  const acquireGeolocation = useCallback((forceHighAccuracy = true) => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGeoState(prev => ({
        ...prev,
        status: 'error',
        isFallback: true,
        errorMessage: 'Geolocation API is unsupported in this browser/environment. Using cluster georeference.'
      }));
      return;
    }

    setGeoState(prev => ({
      ...prev,
      status: 'acquiring',
      errorMessage: null
    }));

    const options: PositionOptions = {
      enableHighAccuracy: forceHighAccuracy,
      timeout: 10000,
      maximumAge: 5000
    };

    navigator.geolocation.getCurrentPosition(
      (pos: GeolocationPosition) => {
        const { latitude, longitude, accuracy, altitude } = pos.coords;
        setGeoState({
          status: 'acquired',
          latitude,
          longitude,
          accuracy,
          altitude: altitude || null,
          timestamp: pos.timestamp,
          isFallback: false,
          errorMessage: null
        });
        setCustomLat(latitude.toFixed(5));
        setCustomLon(longitude.toFixed(5));
      },
      (err: GeolocationPositionError) => {
        let message = 'Unable to acquire satellite GPS fix. Using cluster georeference coordinates.';
        if (err.code === err.PERMISSION_DENIED) {
          message = 'Location permission denied by browser. Using cluster georeference baseline.';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          message = 'GNSS satellite signal unavailable in this ward. Using cluster georeference baseline.';
        } else if (err.code === err.TIMEOUT) {
          message = 'Geolocation lock request timed out. Using cluster georeference baseline.';
        }

        // Graceful fallback to the specific active cluster georeference
        const fallback = zoneMeta.defaultGps;
        setGeoState({
          status: 'error',
          latitude: fallback.lat,
          longitude: fallback.lon,
          accuracy: 25,
          altitude: null,
          timestamp: Date.now(),
          isFallback: true,
          errorMessage: message
        });
        setCustomLat(fallback.lat.toFixed(5));
        setCustomLon(fallback.lon.toFixed(5));
      },
      options
    );
  }, [activeZoneKey, zoneMeta.defaultGps]);

  useEffect(() => {
    acquireGeolocation(true);
  }, [acquireGeolocation]);

  // Monitor real browser online/offline events
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Fetch and subscribe to IndexedDB registered farmers to build live Logistics Mapping
  useEffect(() => {
    let isMounted = true;

    const parseFarms = (actions: PendingSyncAction[]) => {
      const farms: GeotaggedFarm[] = [];

      actions.forEach(action => {
        if (action.type === 'REGISTER_FARMER' && action.payload) {
          const p = action.payload;
          const lat = p.gps?.latitude || p.location?.lat || (p.zoneKey ? (CLUSTER_COOPS[p.zoneKey]?.defaultGps.lat || 7.1557) : 7.1557);
          const lon = p.gps?.longitude || p.location?.lng || (p.zoneKey ? (CLUSTER_COOPS[p.zoneKey]?.defaultGps.lon || 3.3458) : 3.3458);
          const zone = p.zoneKey || activeZoneKey;
          const tag = deriveLogisticsTag(lat, lon, zone);

          farms.push({
            id: action.id,
            farmerName: p.farmerName || 'Registered Farmer',
            cropType: p.cropType || 'Cassava',
            farmSize: Number(p.farmSize || 2.5),
            phone: p.phone || 'N/A',
            cluster: p.cluster || 'Local Co-op',
            zoneKey: zone,
            lat,
            lon,
            accuracy: p.gps?.accuracy || null,
            source: p.gps?.source || 'indexed_db_record',
            nearestHub: p.gps?.nearestHub || tag.nearestHubName,
            distanceKm: p.gps?.distanceToHubKm || tag.haulageDistanceKm,
            tier: p.gps?.logisticsTier || tag.tier,
            evacuationFeasibility: p.gps?.evacuationFeasibility || tag.evacuationFeasibility,
            recordedAt: p.recordedOfflineAt || new Date(action.timestamp).toLocaleDateString()
          });
        }
      });

      // Also ensure baseline sample farms exist for active cluster visualization
      if (farms.length === 0) {
        const defaultRef = zoneMeta.defaultGps;
        farms.push(
          {
            id: 'sample-1',
            farmerName: 'Babatunde Alabi',
            cropType: zoneMeta.crops[0].name,
            farmSize: 3.5,
            phone: '+234 803 123 4567',
            cluster: zoneMeta.coops[0],
            zoneKey: activeZoneKey,
            lat: defaultRef.lat + 0.021,
            lon: defaultRef.lon - 0.018,
            accuracy: 4.2,
            source: 'browser_geolocation_api',
            nearestHub: logisticsTag.nearestHubName,
            distanceKm: 8.4,
            tier: 'Tier 1',
            evacuationFeasibility: 'Direct Dispatch',
            recordedAt: 'Today, 08:30'
          },
          {
            id: 'sample-2',
            farmerName: 'Khadijah Bello',
            cropType: zoneMeta.crops[1]?.name || 'Maize',
            farmSize: 5.0,
            phone: '+234 802 987 6543',
            cluster: zoneMeta.coops[1] || zoneMeta.coops[0],
            zoneKey: activeZoneKey,
            lat: defaultRef.lat - 0.038,
            lon: defaultRef.lon + 0.042,
            accuracy: 3.8,
            source: 'browser_geolocation_api',
            nearestHub: logisticsTag.nearestHubName,
            distanceKm: 22.1,
            tier: 'Tier 2',
            evacuationFeasibility: 'Consolidated',
            recordedAt: 'Yesterday'
          }
        );
      }

      if (isMounted) {
        setOfflineFarms(farms);
      }
    };

    getAllSyncActions().then(parseFarms);
    const unsubscribe = subscribeToOfflineDb(parseFarms);

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [activeZoneKey, zoneMeta, logisticsTag.nearestHubName]);

  // Live Firestore farmers sync shared across Field Agents, Co-op Managers, Credit Officers & Admins
  const uid = user?.uid;
  const hasCoopProfile = Boolean(agentProfile?.uid);
  useEffect(() => {
    if (!authReady || !uid || !hasCoopProfile) {
      setCloudFarms([]);
      return;
    }

    const farmersRef = collection(db, 'farmers');
    const q = query(farmersRef, limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const mapped: GeotaggedFarm[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const zone = String(d.zoneKey || activeZoneKey);
          const fallbackGps = CLUSTER_COOPS[zone]?.defaultGps || zoneMeta.defaultGps;
          const lat = typeof d.latitude === 'number' ? d.latitude : fallbackGps.lat;
          const lon = typeof d.longitude === 'number' ? d.longitude : fallbackGps.lon;
          const tag = deriveLogisticsTag(lat, lon, zone);
          const createdMillis =
            d.createdAt && typeof d.createdAt.toMillis === 'function'
              ? d.createdAt.toMillis()
              : Date.now();

          return {
            id: docSnap.id,
            farmerName: String(d.farmerName || 'Registered Farmer'),
            cropType: String(d.cropType || 'Cassava'),
            farmSize: Number(d.farmSize || 2.5),
            phone: String(d.phone || 'N/A'),
            cluster: String(d.cluster || 'Local Co-op'),
            zoneKey: zone,
            lat,
            lon,
            accuracy: null,
            source: 'cloud_firestore',
            nearestHub: String(d.nearestHub || tag.nearestHubName),
            distanceKm: Number(d.distanceKm || tag.haulageDistanceKm),
            tier: String(d.tier || tag.tier),
            evacuationFeasibility: tag.evacuationFeasibility,
            recordedAt: new Date(createdMillis).toLocaleDateString('en-NG', {
              day: 'numeric',
              month: 'short',
            }),
          };
        });
        setCloudFarms(mapped);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'farmers');
      }
    );

    return () => unsubscribe();
  }, [authReady, uid, hasCoopProfile, activeZoneKey, zoneMeta.defaultGps]);

  const registeredFarms = useMemo(() => {
    const cloudIds = new Set(cloudFarms.map((f) => f.id));
    const nonSampleOffline = offlineFarms.filter(
      (f) =>
        !f.id.startsWith('sample-') &&
        !cloudIds.has(`farmer_${f.id}`) &&
        !cloudIds.has(f.id)
    );
    const merged = [...cloudFarms, ...nonSampleOffline];
    if (merged.length > 0) return merged;
    return offlineFarms;
  }, [cloudFarms, offlineFarms]);

  const toggleOnline = () => {
    setIsOnline(prev => !prev);
  };

  const handleApplyCustomCoords = () => {
    const lat = parseFloat(customLat);
    const lon = parseFloat(customLon);
    if (!isNaN(lat) && !isNaN(lon)) {
      setGeoState(prev => ({
        ...prev,
        latitude: lat,
        longitude: lon,
        accuracy: 10,
        isFallback: false,
        status: 'acquired',
        timestamp: Date.now()
      }));
      setIsCustomCoordOpen(false);
    }
  };

  const handleQuickFieldSample = async (kind: 'LOG_YIELD' | 'RECORD_SOIL_SAMPLE') => {
    const formattedCoord = formatCoordinates(geoState.latitude, geoState.longitude, geoState.accuracy);
    const primaryCrop = zoneMeta.crops[0]?.name || 'Cassava';
    if (kind === 'LOG_YIELD') {
      await addSyncAction({
        type: 'LOG_YIELD',
        title: `Harvest Dispatch Sample (${clusterData.shortName})`,
        summary: `4.8 MT ${primaryCrop} lot cleared at ${formattedCoord} · ${logisticsTag.tier} (${logisticsTag.haulageDistanceKm} km to ${logisticsTag.nearestHubName})`,
        payload: {
          zoneKey: activeZoneKey,
          crop: primaryCrop,
          tonnage: 4.8,
          nearestHub: logisticsTag.nearestHubName,
          gps: { latitude: geoState.latitude, longitude: geoState.longitude, formatted: formattedCoord },
        },
      });
      setDispatchNotice(`Queued 4.8 MT ${primaryCrop} harvest dispatch sample in IndexedDB.`);
    } else {
      await addSyncAction({
        type: 'RECORD_SOIL_SAMPLE',
        title: `Soil Probe Reading (${clusterData.shortName})`,
        summary: `pH 6.2 · N-P-K balanced at ${formattedCoord} · Ready for ${zoneMeta.coops[0]}`,
        payload: {
          zoneKey: activeZoneKey,
          ph: 6.2,
          moisturePct: 31,
          coop: zoneMeta.coops[0],
          gps: { latitude: geoState.latitude, longitude: geoState.longitude, formatted: formattedCoord },
        },
      });
      setDispatchNotice(`Queued ward soil probe telemetry for ${zoneMeta.coops[0]}.`);
    }
    setTimeout(() => setDispatchNotice(null), 4000);
  };

  // Logistics mapping calculations for the active cluster
  const clusterHubs = CLUSTER_LOGISTICS_HUBS[activeZoneKey] || CLUSTER_LOGISTICS_HUBS.south_west;
  const primaryRegionalHub = clusterHubs.find(h => h.type === 'regional_hub') || clusterHubs[0];

  const handleOpenWaybill = (targetFarm?: GeotaggedFarm | null) => {
    const farm = targetFarm || selectedMapFarm || registeredFarms[0];
    if (!farm) return;
    const shortId = farm.id.replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase() || '1042A';
    setActiveWaybill({
      waybillNo: `WB-${shortId}`,
      issuedAt: new Date().toLocaleString('en-NG', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      farmerName: farm.farmerName,
      phone: farm.phone,
      cropType: farm.cropType,
      farmSizeHa: farm.farmSize,
      cooperative: farm.cluster,
      zoneLabel: clusterData.name,
      coordFormatted: formatCoordinates(farm.lat, farm.lon, farm.accuracy),
      nearestHub: farm.nearestHub,
      distanceKm: farm.distanceKm,
      tier: farm.tier,
      evacuationFeasibility: farm.evacuationFeasibility,
      recordedAt: farm.recordedAt,
      agentLabel: agentProfile?.displayName || user?.email || 'Field Extension Agent',
      pickupConfirmed: Boolean(confirmedPickups[farm.id]),
    });
  };

  const handleConfirmPickup = async (targetFarm?: GeotaggedFarm | null) => {
    const farm = targetFarm || selectedMapFarm || registeredFarms[0];
    if (!farm) return;
    setConfirmedPickups((prev) => ({ ...prev, [farm.id]: true }));
    await addSyncAction({
      type: 'CONFIRM_PICKUP',
      title: `Pickup Confirmed: ${farm.farmerName}`,
      summary: `${farm.cropType} (${farm.farmSize} ha) cleared for haulage to ${farm.nearestHub} (${farm.distanceKm} km)`,
      payload: {
        farmerId: farm.id,
        farmerName: farm.farmerName,
        zoneKey: farm.zoneKey || activeZoneKey,
        nearestHub: farm.nearestHub,
        cropType: farm.cropType,
      },
    });
    setDispatchNotice(`Harvest pickup confirmed for ${farm.farmerName} → ${farm.nearestHub}.`);
    setTimeout(() => setDispatchNotice(null), 4000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-rose-700 dark:text-rose-400 font-semibold text-xs uppercase tracking-wider mb-1">
            <Radio className="w-4 h-4" />
            <span>GPS Geotagging &amp; Haulage Dispatch</span>
          </div>
          <h1 className="font-editorial text-3xl font-semibold tracking-tight text-stone-950 dark:text-slate-100">
            Field Agent Mode
          </h1>
          <p className="text-stone-600 dark:text-slate-400 mt-1 text-sm">
            Monitor live GNSS routes, log field harvest samples offline, and dispatch depots across registered farms.
          </p>
        </div>

        {setView && (
          <button
            type="button"
            onClick={() => setView('farmer_registration')}
            className="fun-btn inline-flex items-center gap-2 self-start md:self-auto px-4 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white border border-violet-900/20 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Open Farmer Registry</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </header>

      {/* Primary Offline Sync Status Component */}
      <OfflineSyncStatus 
        isOnline={isOnline}
        onToggleOnline={toggleOnline}
      />

      {/* Cluster Selection Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xs space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Active Zone:</span>
          </div>
          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
            {clusterData.name}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {NIGERIA_FARMING_CLUSTERS.map((cluster) => (
            <button
              key={cluster.id}
              onClick={() => setClusterId(cluster.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 ${
                activeZoneKey === cluster.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <span>{cluster.shortName}</span>
            </button>
          ))}
        </div>
      </div>

      {/* GPS Dispatch Telemetry & Standalone Registration Link */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 fun-surface bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-stone-200 dark:border-slate-800 transition-colors space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="font-editorial font-semibold text-lg text-stone-950 dark:text-slate-100 flex items-center gap-2">
                <Crosshair className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <span>GNSS Dispatch &amp; Field Telemetry</span>
              </h3>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                {registeredFarms.length} registered farm pins synced live to this dispatch radar.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 border ${
                geoState.status === 'acquired' && !geoState.isFallback
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800'
                  : geoState.status === 'acquiring'
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 border-indigo-300 dark:border-indigo-800'
                  : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
              }`}>
                {geoState.status === 'acquiring' ? (
                  <>
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>Locking GPS...</span>
                  </>
                ) : geoState.status === 'acquired' && !geoState.isFallback ? (
                  <>
                    <LocateFixed className="w-3 h-3 text-emerald-600" />
                    <span>GPS Locked (±{Math.round(geoState.accuracy || 4)}m)</span>
                  </>
                ) : (
                  <>
                    <Compass className="w-3 h-3 text-amber-600" />
                    <span>Cluster GPS</span>
                  </>
                )}
              </span>
            </div>
          </div>

          <AnimatePresence>
            {dispatchNotice && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="p-3.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center text-xs font-medium text-emerald-900 dark:text-emerald-300"
              >
                <CheckCircle2 className="w-4 h-4 mr-2.5 text-emerald-600 shrink-0" />
                <span>{dispatchNotice}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Automated Geolocation API Telemetry & Logistics Tagging Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700/80 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  geoState.status === 'acquired' && !geoState.isFallback
                    ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300'
                }`}>
                  <Crosshair className={`w-4 h-4 ${geoState.status === 'acquiring' ? 'animate-spin' : ''}`} />
                </div>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-stone-800 dark:text-slate-200">
                    Active Field Geotag · GPS API
                  </h4>
                  <p className="text-xs text-stone-500 dark:text-slate-400">
                    {geoState.isFallback
                      ? 'Device location unavailable; using cluster reference.'
                      : 'Satellite coordinates acquired via device GPS.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => acquireGeolocation(true)}
                  disabled={geoState.status === 'acquiring'}
                  className="fun-btn px-3 py-1.5 text-xs font-semibold rounded-xl bg-white dark:bg-slate-800 text-stone-700 dark:text-slate-200 border border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${geoState.status === 'acquiring' ? 'animate-spin' : ''}`} />
                  <span>Refresh GPS</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCustomCoordOpen(!isCustomCoordOpen)}
                  className="px-2.5 py-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-slate-200 rounded-xl hover:bg-stone-200/60 dark:hover:bg-slate-700/60 transition-colors cursor-pointer"
                >
                  Edit
                </button>
              </div>
            </div>

            <AnimatePresence>
              {isCustomCoordOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden pt-2 border-t border-stone-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-2"
                >
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-stone-500 dark:text-slate-400 mb-1">
                      Latitude
                    </label>
                    <input
                      type="number"
                      step="0.00001"
                      value={customLat}
                      onChange={e => setCustomLat(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-stone-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-stone-500 dark:text-slate-400 mb-1">
                      Longitude
                    </label>
                    <input
                      type="number"
                      step="0.00001"
                      value={customLon}
                      onChange={e => setCustomLon(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-stone-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleApplyCustomCoords}
                      className="fun-btn w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg text-xs transition-colors cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-stone-200 dark:border-slate-700/80 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400">
                  <span className="flex items-center gap-1 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                    Coordinates
                  </span>
                  <span className="font-tabular text-[10px] text-stone-400">
                    {geoState.isFallback ? 'Cluster Ref' : 'Device GPS'}
                  </span>
                </div>
                <p className="font-tabular text-xs font-semibold text-stone-900 dark:text-slate-100">
                  {formatCoordinates(geoState.latitude, geoState.longitude, geoState.accuracy)}
                </p>
                <div className="text-[10px] text-stone-400 flex items-center gap-2">
                  <span>Elev: {geoState.altitude ? `${Math.round(geoState.altitude)}m` : '182m'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">Auto-tagged</span>
                </div>
              </div>

              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-stone-200 dark:border-slate-700/80 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400">
                  <span className="flex items-center gap-1 font-medium">
                    <Truck className="w-3.5 h-3.5 text-indigo-600" />
                    Nearest Hub
                  </span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${logisticsTag.badgeStyle}`}>
                    {logisticsTag.tier}
                  </span>
                </div>
                <p className="text-xs font-semibold text-stone-900 dark:text-slate-100 truncate" title={logisticsTag.nearestHubName}>
                  {logisticsTag.nearestHubName}
                </p>
                <div className="text-[10px] text-stone-500 dark:text-slate-400 flex items-center justify-between font-tabular">
                  <span>Dist: <strong className="text-stone-800 dark:text-slate-200">{logisticsTag.haulageDistanceKm} km</strong></span>
                  <span>Est: <strong className="text-stone-800 dark:text-slate-200">~{logisticsTag.transitEstimateMins}m</strong></span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">{logisticsTag.evacuationFeasibility}</span>
                </div>
              </div>
            </div>

            {geoState.errorMessage && (
              <div className="flex items-center gap-2 text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800/60">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                <span>{geoState.errorMessage}</span>
              </div>
            )}
          </div>

          {/* Standalone Farmer Registration Handoff + Quick Field Telemetry Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleQuickFieldSample('LOG_YIELD')}
              className="fun-btn p-4 rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800/70 hover:border-emerald-500 text-left flex items-center justify-between gap-3 cursor-pointer"
            >
              <div>
                <p className="text-xs font-bold text-stone-900 dark:text-slate-100 flex items-center gap-1.5">
                  <PackageCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Log Harvest Dispatch</span>
                </p>
                <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5">
                  Save 4.8 MT {zoneMeta.crops[0]?.name} lot at GPS fix
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleQuickFieldSample('RECORD_SOIL_SAMPLE')}
              className="fun-btn p-4 rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800/70 hover:border-sky-500 text-left flex items-center justify-between gap-3 cursor-pointer"
            >
              <div>
                <p className="text-xs font-bold text-stone-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Droplets className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                  <span>Record Soil Probe</span>
                </p>
                <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5">
                  Queue pH &amp; moisture sample offline
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-violet-800 dark:text-violet-300 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4" />
                <span>Dedicated Division · Farmer Registry</span>
              </p>
              <p className="text-xs text-stone-700 dark:text-slate-300">
                Register new smallholder profiles, KYC photos, and USSD languages in the standalone Farmer Registry. Every record syncs straight to this map.
              </p>
            </div>
            {setView && (
              <button
                type="button"
                onClick={() => setView('farmer_registration')}
                className="fun-btn px-4 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              >
                <span>Register Farmer</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Tactical Field Advisory & Logistics Summary Card */}
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-indigo-900 to-slate-900 p-6 rounded-3xl text-white shadow-xl space-y-4">
            <div className="flex items-center space-x-2 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Logistics Feed</span>
            </div>
            <h4 className="text-xl font-bold">Live Georeferencing</h4>
            <p className="text-xs text-indigo-200/80 leading-relaxed">
              Calculates haulage distance and transit routes to {primaryRegionalHub.name.split('(')[0]}.
            </p>
            <div className="pt-2 border-t border-white/10 space-y-2.5 text-xs">
              <div className="flex justify-between text-indigo-200">
                <span>GPS Lock</span>
                <span className="font-semibold text-emerald-400">
                  {geoState.isFallback ? 'Cluster Baseline' : 'Active (±' + Math.round(geoState.accuracy || 3) + 'm)'}
                </span>
              </div>
              <div className="flex justify-between text-indigo-200">
                <span>Nearest Hub</span>
                <span className="font-semibold text-white truncate max-w-[170px]" title={primaryRegionalHub.name}>
                  {primaryRegionalHub.name.split('(')[0]}
                </span>
              </div>
              <div className="flex justify-between text-indigo-200">
                <span>Evacuation</span>
                <span className="font-semibold text-emerald-300">{logisticsTag.evacuationFeasibility}</span>
              </div>
              <div className="flex justify-between text-indigo-200">
                <span>Route Class</span>
                <span className="font-semibold text-indigo-100">{logisticsTag.logisticsGrade}</span>
              </div>
            </div>
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/40 p-5 rounded-2xl border border-amber-200/80 dark:border-amber-800/60 text-xs space-y-2">
            <div className="flex items-center text-amber-900 dark:text-amber-200 font-semibold gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>KYC Verification</span>
            </div>
            <p className="text-amber-800 dark:text-amber-300/90 leading-relaxed">
              GPS tags verify farm boundaries for loan compliance, insurance, and depot delivery.
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Cluster Logistics Mapping & Spatial Dispatch Module */}
      <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
              <Route className="w-4 h-4" />
              <span>Spatial Dispatch Radar</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Logistics & Farm Map
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mapped farms relative to {primaryRegionalHub.name.split('(')[0]} and local depots.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              <span>{registeredFarms.length} Mapped Farms</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-xs font-semibold text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
              {clusterHubs.length} Depots
            </div>
          </div>
        </div>

        {/* Spatial Radar Map Canvas */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-slate-950 rounded-2xl p-6 relative overflow-hidden border border-slate-800 shadow-inner min-h-[380px] flex flex-col justify-between">
            {/* Background Grid Lines & Concentric Isochrones */}
            <div className="absolute inset-0 pointer-events-none opacity-20">
              <div className="w-full h-full" style={{ backgroundImage: 'radial-gradient(#38bdf8 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
            </div>

            {/* Radar Concentric Rings */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-48 h-48 rounded-full border border-dashed border-emerald-500/30 flex items-center justify-center">
                <span className="text-[10px] text-emerald-400/50 absolute top-1 font-mono">15km (Tier 1)</span>
              </div>
              <div className="w-80 h-80 rounded-full border border-dashed border-amber-500/20 flex items-center justify-center">
                <span className="text-[10px] text-amber-400/40 absolute top-2 font-mono">35km (Tier 2)</span>
              </div>
              <div className="w-[460px] h-[460px] rounded-full border border-dashed border-indigo-500/20 flex items-center justify-center">
                <span className="text-[10px] text-indigo-400/30 absolute top-3 font-mono">50km Boundary</span>
              </div>
            </div>

            {/* Map Header Overlay */}
            <div className="relative z-10 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-700/80 px-3 py-1.5 rounded-xl text-slate-200">
                <Compass className="w-4 h-4 text-emerald-400" />
                <span className="font-semibold">{clusterData.shortName} Corridor</span>
              </div>
              <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-700/80 px-3 py-1.5 rounded-xl font-mono text-[11px] text-emerald-400">
                <span>Hub: {formatCoordinates(primaryRegionalHub.coordinates.lat, primaryRegionalHub.coordinates.lon)}</span>
              </div>
            </div>

            {/* Plotted Pins Layer */}
            <div className="relative z-10 my-8 min-h-[220px] flex items-center justify-center">
              {/* Regional Hub Center Pin */}
              <div 
                onClick={() => setSelectedMapHub(primaryRegionalHub)}
                className="absolute transform -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer group"
                style={{ left: '50%', top: '50%' }}
              >
                <div className="relative flex items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-8 w-8 rounded-full bg-indigo-400 opacity-40"></span>
                  <div className="w-10 h-10 rounded-2xl bg-indigo-600 border-2 border-white text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                    <Truck className="w-5 h-5" />
                  </div>
                </div>
                <div className="absolute top-12 left-1/2 -translate-x-1/2 whitespace-nowrap bg-indigo-950/95 text-indigo-200 border border-indigo-700/80 text-[10px] font-bold px-2 py-0.5 rounded-md shadow-md pointer-events-none">
                  {primaryRegionalHub.name.split('(')[0]} (Central Hub)
                </div>
              </div>

              {/* Current Field Agent Live GNSS Location Marker */}
              <div 
                className="absolute transform -translate-x-1/2 -translate-y-1/2 z-25 cursor-pointer"
                style={{ left: '58%', top: '42%' }}
                title="Your Live Agent GNSS Position"
              >
                <div className="relative flex items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-6 w-6 rounded-full bg-emerald-400 opacity-60"></span>
                  <div className="w-7 h-7 rounded-full bg-emerald-500 border-2 border-white text-white flex items-center justify-center shadow-lg">
                    <Navigation className="w-3.5 h-3.5 transform rotate-45" />
                  </div>
                </div>
                <div className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap bg-emerald-950/90 text-emerald-300 border border-emerald-700/80 text-[9px] font-bold px-1.5 py-0.5 rounded shadow">
                  Agent Location
                </div>
              </div>

              {/* Cooperative Depots & Registered Farms */}
              {clusterHubs.filter(h => h.type !== 'regional_hub').map((hub, idx) => {
                const positions = [
                  { left: '32%', top: '35%' },
                  { left: '72%', top: '65%' },
                  { left: '28%', top: '70%' }
                ];
                const pos = positions[idx % positions.length];
                return (
                  <div
                    key={hub.id}
                    onClick={() => setSelectedMapHub(hub)}
                    className="absolute transform -translate-x-1/2 -translate-y-1/2 z-15 cursor-pointer group"
                    style={pos}
                  >
                    <div className="w-6 h-6 rounded-lg bg-slate-750 border border-slate-400 text-slate-300 flex items-center justify-center hover:scale-110 transition-transform">
                      <Layers3 className="w-3.5 h-3.5 text-indigo-400" />
                    </div>
                    <div className="absolute top-7 left-1/2 -translate-x-1/2 whitespace-nowrap bg-slate-900/90 text-slate-300 text-[9px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                      {hub.name.split(' ')[0]} Silo
                    </div>
                  </div>
                );
              })}

              {/* Registered Smallholder Farms Pins */}
              {registeredFarms.map((farm, idx) => {
                // Calculate relative visual offset from cluster center
                const seedPositions = [
                  { left: '42%', top: '38%' },
                  { left: '64%', top: '34%' },
                  { left: '38%', top: '62%' },
                  { left: '70%', top: '55%' },
                  { left: '46%', top: '72%' }
                ];
                const pos = seedPositions[idx % seedPositions.length];
                const isSelected = selectedMapFarm?.id === farm.id;

                return (
                  <div
                    key={farm.id}
                    onClick={() => setSelectedMapFarm(farm)}
                    className={`absolute transform -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer transition-all ${
                      isSelected ? 'scale-125 z-30' : 'hover:scale-110'
                    }`}
                    style={pos}
                  >
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shadow-md ${
                      farm.tier === 'Tier 1'
                        ? 'bg-emerald-500 border-white text-white'
                        : farm.tier === 'Tier 2'
                        ? 'bg-amber-500 border-white text-white'
                        : 'bg-indigo-500 border-white text-white'
                    }`}>
                      <Sprout className="w-3 h-3" />
                    </div>
                    <div className={`absolute top-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] px-1.5 py-0.5 rounded font-semibold transition-opacity ${
                      isSelected 
                        ? 'bg-emerald-600 text-white opacity-100 shadow'
                        : 'bg-slate-900/90 text-slate-200 opacity-80'
                    }`}>
                      {farm.farmerName.split(' ')[0]} ({farm.distanceKm}km)
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Map Legend Footer */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800 text-[11px] text-slate-400">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
                  <span>Central Hub</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  <span>Tier 1 (&lt;15km)</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <span>Tier 2 (15-45km)</span>
                </span>
              </div>

              <div className="font-mono text-emerald-400 text-[10px]">
                Accuracy: ±{Math.round(geoState.accuracy || 4)}m GPS
              </div>
            </div>
          </div>

          {/* Selected Pin Details & Haulage Waybill Inspector */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3 mb-3">
                <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Route className="w-4 h-4 text-emerald-600" />
                  <span>Waybill Tag</span>
                </h4>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                  Ready
                </span>
              </div>

              {selectedMapFarm ? (
                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-bold text-sm text-slate-900 dark:text-slate-100">{selectedMapFarm.farmerName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedMapFarm.farmSize} ha • {selectedMapFarm.cropType}
                      </p>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      selectedMapFarm.tier === 'Tier 1'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : 'bg-amber-50 text-amber-800 border-amber-300'
                    }`}>
                      {selectedMapFarm.tier}
                    </span>
                  </div>

                  <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1.5 font-mono">
                    <div className="flex justify-between text-slate-500">
                      <span>GPS</span>
                      <span className="text-slate-800 dark:text-slate-200">{formatCoordinates(selectedMapFarm.lat, selectedMapFarm.lon, selectedMapFarm.accuracy)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>Nearest Hub</span>
                      <span className="text-slate-800 dark:text-slate-200 truncate max-w-[130px]">{selectedMapFarm.nearestHub}</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>Distance</span>
                      <span className="font-bold text-emerald-600">{selectedMapFarm.distanceKm} km</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>Evacuation</span>
                      <span className="text-indigo-600 dark:text-indigo-400">{selectedMapFarm.evacuationFeasibility}</span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                    <p className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Co-op: {selectedMapFarm.cluster}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Recorded: {selectedMapFarm.recordedAt}</span>
                    </p>
                  </div>
                </div>
              ) : selectedMapHub ? (
                <div className="space-y-3">
                  <div>
                    <p className="font-bold text-sm text-slate-900 dark:text-slate-100">{selectedMapHub.name}</p>
                    <p className="text-xs text-indigo-600 dark:text-indigo-400 capitalize">
                      {selectedMapHub.type.replace('_', ' ')}
                    </p>
                  </div>

                  <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1.5 font-mono">
                    <div className="flex justify-between text-slate-500">
                      <span>GPS</span>
                      <span className="text-slate-800 dark:text-slate-200">{formatCoordinates(selectedMapHub.coordinates.lat, selectedMapHub.coordinates.lon)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>Capacity</span>
                      <span className="font-bold text-emerald-600">{selectedMapHub.capacityTonsPerDay} T/day</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>Road Type</span>
                      <span className="text-slate-800 dark:text-slate-200">{selectedMapHub.accessRoadType}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 space-y-2">
                  <Compass className="w-8 h-8 mx-auto text-slate-400" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Select a farm or hub on the map
                  </p>
                  <p className="text-[11px] text-slate-400">
                    View GPS coordinates, distances, and routes.
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
              <button
                type="button"
                onClick={() => handleOpenWaybill(selectedMapFarm || registeredFarms[0])}
                disabled={!selectedMapFarm && registeredFarms.length === 0}
                className="fun-btn w-full py-2.5 px-3 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Harvest Waybill</span>
              </button>
              <button
                type="button"
                onClick={() => handleConfirmPickup(selectedMapFarm || registeredFarms[0])}
                disabled={!selectedMapFarm && registeredFarms.length === 0}
                className="fun-btn w-full py-2.5 px-3 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <PackageCheck className="w-3.5 h-3.5" />
                <span>
                  {confirmedPickups[(selectedMapFarm || registeredFarms[0])?.id || '']
                    ? 'Pickup Confirmed'
                    : 'Confirm Harvest Pickup'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (registeredFarms[0]) setSelectedMapFarm(registeredFarms[0]);
                }}
                className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>Find Nearest Farm</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {activeWaybill && (
        <PrintableReportModal
          mode="waybill"
          waybill={activeWaybill}
          onClose={() => setActiveWaybill(null)}
        />
      )}
    </div>
  );
}
