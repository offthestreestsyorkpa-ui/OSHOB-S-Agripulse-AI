import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Compass,
  Crosshair,
  FileCheck2,
  LocateFixed,
  MapPin,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Sprout,
  Trash2,
  Truck,
  UserPlus,
  Users,
  Wand2,
} from 'lucide-react';
import { useCluster } from '../context/ClusterContext';
import { NIGERIA_FARMING_CLUSTERS, getClusterById } from '../data/nigeriaClusters';
import { CLUSTER_COOPS } from '../data/clusterCoops';
import {
  collection,
  limit,
  onSnapshot,
  query,
} from 'firebase/firestore';
import {
  addSyncAction,
  deleteSyncAction,
  ensureInitialized,
  getAllSyncActions,
  subscribeToOfflineDb,
  updateActionStatus,
} from '../lib/offlineDb';
import { deriveLogisticsTag, formatCoordinates } from '../lib/geoUtils';
import { PendingSyncAction, ViewState } from '../types';
import { useCelebration } from './HarvestBurst';
import { ROLE_LABELS, useAuth } from '../context/AuthContext';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  deleteFarmerFromCloud,
  getFarmerPrivatePhone,
  saveFarmerToCloud,
} from '../lib/cloudSync';

interface FarmerRegistrationProps {
  setView?: (view: ViewState) => void;
}

interface GeolocationState {
  status: 'idle' | 'acquiring' | 'acquired' | 'error';
  latitude: number;
  longitude: number;
  accuracy: number | null;
  altitude: number | null;
  isFallback: boolean;
}

interface DirectoryFarmer {
  id: string;
  farmerName: string;
  phone: string;
  ward: string;
  category: string;
  language: string;
  cropType: string;
  farmSize: number;
  cluster: string;
  zoneKey: string;
  coordFormatted: string;
  nearestHub: string;
  distanceKm: number;
  tier: string;
  syncStatus: PendingSyncAction['status'];
  photoAttached: boolean;
  recordedAt: string;
}

const SAMPLE_PROFILES_BY_ZONE: Record<string, { name: string; ward: string; phone: string; size: string }[]> = {
  south_west: [
    { name: 'Folake Adeyemi', ward: 'Ikenne Ward 2, Ogun', phone: '+234 803 442 1890', size: '3.2' },
    { name: 'Tunde Ogunleye', ward: 'Akinyele North, Oyo', phone: '+234 805 712 3044', size: '4.5' },
  ],
  north_west: [
    { name: 'Sadiq Abdullahi', ward: 'Makarfi Central, Kaduna', phone: '+234 802 619 8821', size: '5.0' },
    { name: 'Hauwa Ibrahim', ward: 'Kura Irrigation Belt, Kano', phone: '+234 806 390 1124', size: '2.8' },
  ],
  north_central: [
    { name: 'Terver Aondo', ward: 'Zaki Biam Ward 4, Benue', phone: '+234 803 905 7712', size: '4.0' },
    { name: 'Ngozi Okafor', ward: 'Bida Basin, Niger', phone: '+234 809 221 4450', size: '3.5' },
  ],
  south_east: [
    { name: 'Nkechi Nwosu', ward: 'Ikwo Rice Axis, Ebonyi', phone: '+234 803 551 0982', size: '2.4' },
    { name: 'Obinna Okeke', ward: 'Omor Paddy Ward, Anambra', phone: '+234 812 409 3311', size: '3.8' },
  ],
  south_south: [
    { name: 'Osaze Igbinedion', ward: 'Ovia North, Edo', phone: '+234 803 882 1903', size: '6.0' },
    { name: 'Ekaette Bassey', ward: 'Etung Cocoa Belt, Cross River', phone: '+234 807 118 4502', size: '4.2' },
  ],
  north_east: [
    { name: 'Usman Babangida', ward: 'Akko Savannah, Gombe', phone: '+234 803 219 7734', size: '5.5' },
    { name: 'Maryam Danjuma', ward: 'Gembu Highland, Taraba', phone: '+234 814 662 0198', size: '2.2' },
  ],
};

export function FarmerRegistration({ setView }: FarmerRegistrationProps) {
  const { selectedClusterId, setClusterId } = useCluster();
  const { user, agentProfile, activeRole, authReady } = useAuth();
  const { celebrate } = useCelebration();

  const activeZoneKey = selectedClusterId === 'all_nigeria' ? 'south_west' : selectedClusterId;
  const zoneMeta = CLUSTER_COOPS[activeZoneKey] || CLUSTER_COOPS.south_west;
  const clusterMeta = getClusterById(activeZoneKey);

  // Form inputs
  const [farmerName, setFarmerName] = useState('');
  const [phone, setPhone] = useState('');
  const [ward, setWard] = useState('');
  const [farmSize, setFarmSize] = useState('2.5');
  const [cropType, setCropType] = useState(zoneMeta.crops[0].name);
  const [coopHub, setCoopHub] = useState(zoneMeta.coops[0]);
  const [farmerCategory, setFarmerCategory] = useState('Smallholder Farmer');
  const [preferredLanguage, setPreferredLanguage] = useState<'English' | 'Pidgin' | 'Yoruba' | 'Hausa'>('English');
  const [hasPhoto, setHasPhoto] = useState(false);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Directory filters
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllZonesInRoster, setShowAllZonesInRoster] = useState(true);
  const [offlineFarmers, setOfflineFarmers] = useState<DirectoryFarmer[]>([]);
  const [cloudFarmers, setCloudFarmers] = useState<(DirectoryFarmer & { ownerId?: string })[]>([]);
  const [revealedPhones, setRevealedPhones] = useState<Record<string, string>>({});

  // Geolocation state
  const [geoState, setGeoState] = useState<GeolocationState>({
    status: 'idle',
    latitude: zoneMeta.defaultGps.lat,
    longitude: zoneMeta.defaultGps.lon,
    accuracy: 15,
    altitude: null,
    isFallback: true,
  });
  const [isCustomCoordOpen, setIsCustomCoordOpen] = useState(false);
  const [customLat, setCustomLat] = useState(zoneMeta.defaultGps.lat.toString());
  const [customLon, setCustomLon] = useState(zoneMeta.defaultGps.lon.toString());

  const logisticsTag = useMemo(
    () => deriveLogisticsTag(geoState.latitude, geoState.longitude, activeZoneKey),
    [geoState.latitude, geoState.longitude, activeZoneKey]
  );

  const acquireGeolocation = useCallback(() => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGeoState({
        status: 'error',
        latitude: zoneMeta.defaultGps.lat,
        longitude: zoneMeta.defaultGps.lon,
        accuracy: 25,
        altitude: null,
        isFallback: true,
      });
      return;
    }

    setGeoState((prev) => ({ ...prev, status: 'acquiring' }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoState({
          status: 'acquired',
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          altitude: pos.coords.altitude || null,
          isFallback: false,
        });
        setCustomLat(pos.coords.latitude.toFixed(5));
        setCustomLon(pos.coords.longitude.toFixed(5));
      },
      () => {
        setGeoState({
          status: 'error',
          latitude: zoneMeta.defaultGps.lat,
          longitude: zoneMeta.defaultGps.lon,
          accuracy: 25,
          altitude: null,
          isFallback: true,
        });
        setCustomLat(zoneMeta.defaultGps.lat.toFixed(5));
        setCustomLon(zoneMeta.defaultGps.lon.toFixed(5));
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
    );
  }, [zoneMeta.defaultGps]);

  useEffect(() => {
    setCropType(zoneMeta.crops[0].name);
    setCoopHub(zoneMeta.coops[0]);
    acquireGeolocation();
  }, [activeZoneKey, zoneMeta, acquireGeolocation]);

  useEffect(() => {
    let isMounted = true;

    const parseRoster = (actions: PendingSyncAction[]) => {
      const list: DirectoryFarmer[] = [];
      actions.forEach((action) => {
        if (action.type === 'REGISTER_FARMER' && action.payload) {
          const p = action.payload;
          const zKey = p.zoneKey || 'south_west';
          const fallbackGps = CLUSTER_COOPS[zKey]?.defaultGps || CLUSTER_COOPS.south_west.defaultGps;
          const lat = Number(p.gps?.latitude ?? p.location?.lat ?? fallbackGps.lat);
          const lon = Number(p.gps?.longitude ?? p.location?.lng ?? fallbackGps.lon);
          const tag = deriveLogisticsTag(lat, lon, zKey);

          list.push({
            id: action.id,
            farmerName: p.farmerName || 'Registered Farmer',
            phone: p.phone || 'Not provided',
            ward: p.ward || p.location?.cluster || 'Local Ward',
            category: p.farmerCategory || 'Smallholder Farmer',
            language: p.preferredLanguage || 'English',
            cropType: p.cropType || 'Cassava',
            farmSize: Number(p.farmSize || 2.0),
            cluster: p.cluster || 'Local Co-op',
            zoneKey: zKey,
            coordFormatted: p.gps?.formatted || formatCoordinates(lat, lon, p.gps?.accuracy || 12),
            nearestHub: p.gps?.nearestHub || tag.nearestHubName,
            distanceKm: Number(p.gps?.distanceToHubKm ?? tag.haulageDistanceKm),
            tier: p.gps?.logisticsTier || tag.tier,
            syncStatus: action.status,
            photoAttached: Boolean(p.photoAttached),
            recordedAt: new Date(action.timestamp).toLocaleDateString('en-NG', {
              day: 'numeric',
              month: 'short',
            }),
          });
        }
      });

      if (isMounted) {
        setOfflineFarmers(list);
      }
    };

    ensureInitialized().then(() => getAllSyncActions().then(parseRoster));
    const unsubscribe = subscribeToOfflineDb(parseRoster);
    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Live Firestore subscription shared across verified Field Agents, Co-op Managers, Credit Officers & Admins
  const uid = user?.uid;
  const hasCoopProfile = Boolean(agentProfile?.uid);
  useEffect(() => {
    if (!authReady || !uid || !hasCoopProfile) {
      setCloudFarmers([]);
      return;
    }

    const farmersRef = collection(db, 'farmers');
    const q = query(farmersRef, limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const createdMillis =
            d.createdAt && typeof d.createdAt.toMillis === 'function'
              ? d.createdAt.toMillis()
              : Date.now();
          return {
            id: docSnap.id,
            ownerId: String(d.ownerId || ''),
            farmerName: String(d.farmerName || 'Registered Farmer'),
            phone: String(d.phone || 'Masked'),
            ward: String(d.ward || 'Main Ward'),
            category: String(d.category || 'Smallholder Farmer'),
            language: String(d.language || 'English'),
            cropType: String(d.cropType || 'Cassava'),
            farmSize: Number(d.farmSize || 2.0),
            cluster: String(d.cluster || 'Local Co-op'),
            zoneKey: String(d.zoneKey || 'south_west'),
            coordFormatted: String(d.coordFormatted || ''),
            nearestHub: String(d.nearestHub || ''),
            distanceKm: Number(d.distanceKm || 0),
            tier: String(d.tier || 'Tier 1'),
            syncStatus: 'synced' as const,
            photoAttached: Boolean(d.photoAttached),
            recordedAt: new Date(createdMillis).toLocaleDateString('en-NG', {
              day: 'numeric',
              month: 'short',
            }),
          };
        });
        setCloudFarmers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'farmers');
      }
    );

    return () => unsubscribe();
  }, [authReady, uid, hasCoopProfile]);

  const handleRevealPhone = async (farmerId: string) => {
    const privatePhone = await getFarmerPrivatePhone(farmerId);
    setRevealedPhones((prev) => ({
      ...prev,
      [farmerId]: privatePhone || 'Restricted to owner / Credit Officer',
    }));
  };

  const directoryFarmers = useMemo(() => {
    const cloudIds = new Set(cloudFarmers.map((c) => c.id));
    const uniqueOffline = offlineFarmers.filter(
      (o) => !cloudIds.has(`farmer_${o.id}`) && !cloudIds.has(o.id)
    );
    return [...cloudFarmers, ...uniqueOffline];
  }, [cloudFarmers, offlineFarmers]);

  const handleApplyCustomCoords = () => {
    const lat = parseFloat(customLat);
    const lon = parseFloat(customLon);
    if (!isNaN(lat) && !isNaN(lon)) {
      setGeoState((prev) => ({
        ...prev,
        latitude: lat,
        longitude: lon,
        accuracy: 8,
        isFallback: false,
        status: 'acquired',
      }));
      setIsCustomCoordOpen(false);
    }
  };

  const handleFillSampleFarmer = () => {
    const samples = SAMPLE_PROFILES_BY_ZONE[activeZoneKey] || SAMPLE_PROFILES_BY_ZONE.south_west;
    const pick = samples[Math.floor(Math.random() * samples.length)];
    setFarmerName(pick.name);
    setWard(pick.ward);
    setPhone(pick.phone);
    setFarmSize(pick.size);
    setHasPhoto(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!farmerName.trim() || !farmSize) return;

    const formattedCoord = formatCoordinates(geoState.latitude, geoState.longitude, geoState.accuracy);
    const geoPayload = {
      latitude: geoState.latitude,
      longitude: geoState.longitude,
      accuracy: geoState.accuracy,
      altitude: geoState.altitude,
      formatted: formattedCoord,
      source: geoState.isFallback ? 'cluster_fallback' : 'browser_geolocation_api',
      capturedAt: new Date().toISOString(),
      nearestHub: logisticsTag.nearestHubName,
      distanceToHubKm: logisticsTag.haulageDistanceKm,
      logisticsTier: logisticsTag.tier,
      transitEstimateMins: logisticsTag.transitEstimateMins,
      evacuationFeasibility: logisticsTag.evacuationFeasibility,
      logisticsGrade: logisticsTag.logisticsGrade,
    };

    const action = await addSyncAction({
      type: 'REGISTER_FARMER',
      title: `Farmer Onboarding: ${farmerName.trim()}`,
      summary: `${farmerName.trim()} • ${farmSize}ha ${cropType} • ${ward || clusterMeta.shortName} (${logisticsTag.tier})`,
      payload: {
        farmerName: farmerName.trim(),
        phone: phone.trim() || 'N/A',
        ward: ward.trim() || `${clusterMeta.shortName} Ward`,
        farmerCategory,
        preferredLanguage,
        farmSize: Number(farmSize),
        cropType,
        cluster: coopHub,
        zoneKey: activeZoneKey,
        gps: geoPayload,
        photoAttached: hasPhoto,
        recordedOfflineAt: new Date().toISOString(),
        agentId: `FA-NG-${activeZoneKey.substring(0, 2).toUpperCase()}-REG`,
      },
    });

    const isOnlineNow = typeof navigator === 'undefined' ? true : navigator.onLine;
    let syncedToCloud = false;

    if (user && isOnlineNow) {
      try {
        await saveFarmerToCloud(
          {
            id: `farmer_${action.id}`,
            farmerName: farmerName.trim(),
            phone: phone.trim() || 'Not provided',
            ward: ward.trim() || `${clusterMeta.shortName} Ward`,
            category: farmerCategory,
            language: preferredLanguage,
            cropType,
            farmSize: Number(farmSize),
            cluster: coopHub,
            zoneKey: activeZoneKey,
            latitude: geoState.latitude,
            longitude: geoState.longitude,
            coordFormatted: formattedCoord,
            nearestHub: logisticsTag.nearestHubName,
            distanceKm: logisticsTag.haulageDistanceKm,
            tier: logisticsTag.tier,
            evacuationFeasibility: logisticsTag.evacuationFeasibility,
            photoAttached: hasPhoto,
            agentId: `FA-NG-${activeZoneKey.substring(0, 2).toUpperCase()}-REG`,
          },
          user.uid
        );
        await updateActionStatus(action.id, 'synced');
        syncedToCloud = true;
      } catch (err) {
        console.warn('Cloud save queued offline:', err);
      }
    }

    celebrate(`Welcome aboard, ${farmerName.trim()}! Saved to farmer registry.`);
    setFormSuccess(
      syncedToCloud
        ? `Registered "${farmerName.trim()}" (${farmSize} ha ${cropType}) and synced live to Firestore Cloud.`
        : `Registered "${farmerName.trim()}" (${farmSize} ha ${cropType}) locally in IndexedDB and mapped to ${logisticsTag.nearestHubName}.`
    );

    setFarmerName('');
    setPhone('');
    setWard('');
    setHasPhoto(false);
    setTimeout(() => setFormSuccess(null), 5000);
  };

  const handleDeleteFarmer = async (id: string) => {
    if (user && cloudFarmers.some((c) => c.id === id)) {
      await deleteFarmerFromCloud(id);
      const localId = id.startsWith('farmer_') ? id.replace(/^farmer_/, '') : id;
      await deleteSyncAction(localId);
    } else {
      await deleteSyncAction(id);
    }
  };

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directoryFarmers.filter((f) => {
      const matchZone = showAllZonesInRoster || f.zoneKey === activeZoneKey;
      const matchQuery =
        !q ||
        f.farmerName.toLowerCase().includes(q) ||
        f.cropType.toLowerCase().includes(q) ||
        f.ward.toLowerCase().includes(q) ||
        f.cluster.toLowerCase().includes(q);
      return matchZone && matchQuery;
    });
  }, [directoryFarmers, showAllZonesInRoster, activeZoneKey, searchQuery]);

  const totalMappedHectares = useMemo(
    () => directoryFarmers.reduce((sum, f) => sum + (Number.isFinite(f.farmSize) ? f.farmSize : 0), 0),
    [directoryFarmers]
  );

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16">
      {/* Standalone Division Header */}
      <header className="fun-surface bg-[#FAF9F6] dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-stone-200 dark:border-slate-800">
          <div className="space-y-1.5 max-w-3xl">
            <p className="text-xs font-semibold text-violet-700 dark:text-violet-400 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4" />
              <span>Farmer Onboarding &amp; KYC Registry Division</span>
            </p>
            <h1 className="font-editorial text-3xl md:text-4xl font-semibold tracking-tight text-stone-950 dark:text-slate-100 text-balance">
              Farmer Registration &amp; Cooperative Roster
            </h1>
            <p className="text-sm text-stone-600 dark:text-slate-400 leading-relaxed">
              Enroll new smallholders offline with automatic farm GPS coordinates, crop profiles, USSD language preferences, and instant depot distance tagging.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-tabular text-stone-600 dark:text-slate-300">
            <span>
              <strong className="text-stone-950 dark:text-white text-sm">{directoryFarmers.length}</strong> Farmers Logged
            </span>
            <span>·</span>
            <span>
              <strong className="text-emerald-800 dark:text-emerald-400 text-sm">{totalMappedHectares.toFixed(1)} ha</strong> Mapped
            </span>
            {setView && (
              <button
                type="button"
                onClick={() => setView('field_agent')}
                className="fun-btn px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-semibold text-stone-800 dark:text-slate-200 hover:border-violet-500 whitespace-nowrap shrink-0"
              >
                Open Field Dispatch Map →
              </button>
            )}
          </div>
        </div>

        {/* Regional Zone Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-stone-500 dark:text-slate-400 mr-1 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" /> Zone:
          </span>
          {NIGERIA_FARMING_CLUSTERS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setClusterId(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                activeZoneKey === c.id
                  ? 'fun-btn bg-violet-700 text-white border-violet-900/20'
                  : 'bg-white dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700 hover:border-stone-400'
              }`}
            >
              {c.shortName}
            </button>
          ))}
        </div>
      </header>

      {/* Main Split: Left Onboarding Form, Right Live Registered Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Onboarding Form */}
        <div className="lg:col-span-7 fun-surface bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 md:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-200 dark:border-slate-800">
            <div>
              <h2 className="font-editorial text-xl font-semibold text-stone-950 dark:text-slate-100">
                New Farmer Intake Form
              </h2>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                Saves offline to IndexedDB and syncs automatically with Field Agent Dispatch.
              </p>
            </div>
            <button
              type="button"
              onClick={handleFillSampleFarmer}
              className="fun-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Fill Sample Farmer</span>
            </button>
          </div>

          {formSuccess && (
            <div
              role="status"
              className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3 text-xs font-medium text-emerald-900 dark:text-emerald-200"
            >
              <FileCheck2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          {/* Live GPS Geotagging Box */}
          <div className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-slate-950/50 border border-stone-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <Crosshair className={`w-4 h-4 text-violet-700 dark:text-violet-400 ${geoState.status === 'acquiring' ? 'animate-spin' : ''}`} />
                <span className="font-semibold text-stone-900 dark:text-slate-100">
                  Farm GPS Geotag
                </span>
                <span className="text-stone-400">·</span>
                <span className="font-tabular text-stone-600 dark:text-slate-400">
                  {geoState.status === 'acquiring'
                    ? 'Locking coordinates...'
                    : geoState.isFallback
                    ? 'Cluster Baseline'
                    : `Device GPS (±${Math.round(geoState.accuracy || 5)}m)`}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={acquireGeolocation}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-xs font-medium text-stone-700 dark:text-slate-200 hover:border-violet-400 flex items-center gap-1"
                >
                  <RefreshCw className={`w-3 h-3 ${geoState.status === 'acquiring' ? 'animate-spin' : ''}`} />
                  <span>Refresh GPS</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsCustomCoordOpen(!isCustomCoordOpen)}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium text-stone-600 dark:text-slate-400 hover:text-stone-950 dark:hover:text-white"
                >
                  {isCustomCoordOpen ? 'Close' : 'Edit Coords'}
                </button>
              </div>
            </div>

            {isCustomCoordOpen && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-stone-200 dark:border-slate-800">
                <input
                  type="number"
                  step="0.00001"
                  value={customLat}
                  onChange={(e) => setCustomLat(e.target.value)}
                  aria-label="Latitude"
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-tabular"
                />
                <input
                  type="number"
                  step="0.00001"
                  value={customLon}
                  onChange={(e) => setCustomLon(e.target.value)}
                  aria-label="Longitude"
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-tabular"
                />
                <button
                  type="button"
                  onClick={handleApplyCustomCoords}
                  className="px-3 py-1.5 rounded-lg bg-violet-700 text-white text-xs font-semibold"
                >
                  Apply Coords
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-lg p-3">
                <p className="text-[11px] text-stone-500 dark:text-slate-400">Coordinates</p>
                <p className="font-tabular font-semibold text-stone-950 dark:text-slate-100 mt-0.5">
                  {formatCoordinates(geoState.latitude, geoState.longitude, geoState.accuracy)}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-lg p-3">
                <p className="text-[11px] text-stone-500 dark:text-slate-400 flex items-center justify-between">
                  <span>Nearest Hub ({logisticsTag.tier})</span>
                  <span className="font-tabular font-semibold text-emerald-800 dark:text-emerald-400">
                    {logisticsTag.haulageDistanceKm} km
                  </span>
                </p>
                <p className="font-semibold text-stone-950 dark:text-slate-100 truncate mt-0.5" title={logisticsTag.nearestHubName}>
                  {logisticsTag.nearestHubName}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-stone-700 dark:text-slate-300">Full Farmer Name *</span>
                <input
                  type="text"
                  required
                  value={farmerName}
                  onChange={(e) => setFarmerName(e.target.value)}
                  placeholder="e.g. Folake Adeyemi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-stone-950 dark:text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-stone-700 dark:text-slate-300">Phone / WhatsApp</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 803 000 0000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-tabular text-stone-950 dark:text-slate-100"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-stone-700 dark:text-slate-300">Ward / Community</span>
                <input
                  type="text"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  placeholder={`${clusterMeta.shortName} Ward`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-stone-950 dark:text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-stone-700 dark:text-slate-300">Member Role</span>
                <select
                  value={farmerCategory}
                  onChange={(e) => setFarmerCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-stone-950 dark:text-slate-100"
                >
                  <option>Smallholder Farmer</option>
                  <option>Women Co-op Lead</option>
                  <option>Youth Outgrower</option>
                  <option>Seed Multiplier</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-stone-700 dark:text-slate-300">USSD Language</span>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as 'English' | 'Pidgin' | 'Yoruba' | 'Hausa')}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-stone-950 dark:text-slate-100"
                >
                  <option>English</option>
                  <option>Pidgin</option>
                  <option>Yoruba</option>
                  <option>Hausa</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-stone-700 dark:text-slate-300">Farm Size (ha) *</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={farmSize}
                  onChange={(e) => setFarmSize(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-tabular text-stone-950 dark:text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-stone-700 dark:text-slate-300">Primary Crop *</span>
                <select
                  value={cropType}
                  onChange={(e) => setCropType(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-stone-950 dark:text-slate-100"
                >
                  {zoneMeta.crops.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.variety})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-stone-700 dark:text-slate-300">Co-op Hub</span>
                <select
                  value={coopHub}
                  onChange={(e) => setCoopHub(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-stone-950 dark:text-slate-100"
                >
                  {zoneMeta.coops.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="py-2.5 px-4 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 flex items-center justify-between text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                <span className="flex items-center gap-2">
                  <LocateFixed className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>GPS &amp; Hub Armed</span>
                </span>
                <span className="font-tabular">{logisticsTag.tier} · ~{logisticsTag.transitEstimateMins}m</span>
              </div>

              <button
                type="button"
                onClick={() => setHasPhoto((prev) => !prev)}
                className={`py-2.5 px-4 rounded-xl border flex items-center justify-between text-xs font-semibold transition-colors ${
                  hasPhoto
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-300'
                    : 'bg-stone-50 dark:bg-slate-800 border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-300'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Camera className="w-4 h-4" />
                  <span>{hasPhoto ? 'ID & Farm Photo Verified' : 'Attach KYC Photo Check'}</span>
                </span>
                {hasPhoto && <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />}
              </button>
            </div>

            <button
              type="submit"
              className="fun-btn w-full py-3.5 px-5 rounded-xl bg-violet-700 hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500 text-white text-sm font-bold flex items-center justify-center gap-2 border border-violet-950/20"
            >
              <PlusCircle className="w-4.5 h-4.5" />
              <span>Register Farmer to Offline Registry</span>
            </button>
          </form>
        </div>

        {/* Right: Live Farmer Directory & KYC Roster */}
        <div className="lg:col-span-5 fun-surface bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-stone-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial text-lg font-semibold text-stone-950 dark:text-slate-100 flex items-center gap-2">
                <Users className="w-4.5 h-4.5 text-violet-700 dark:text-violet-400" />
                <span>Registered Farmers ({filteredDirectory.length})</span>
              </h2>

              <button
                type="button"
                onClick={() => setShowAllZonesInRoster(!showAllZonesInRoster)}
                className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-slate-700 text-xs font-medium text-stone-700 dark:text-slate-300 hover:border-violet-500 whitespace-nowrap shrink-0"
              >
                {showAllZonesInRoster ? 'All Zones' : `${clusterMeta.shortName} Only`}
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search farmer, crop, ward, or co-op..."
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 text-xs text-stone-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="divide-y divide-stone-200 dark:divide-slate-800 max-h-[620px] overflow-y-auto">
            {filteredDirectory.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Sprout className="w-7 h-7 mx-auto text-stone-400" />
                <p className="text-sm font-medium text-stone-800 dark:text-slate-200">
                  No registered farmers match this filter.
                </p>
                <p className="text-xs text-stone-500 dark:text-slate-400">
                  Register a farmer on the left or switch to All Zones.
                </p>
              </div>
            ) : (
              filteredDirectory.map((f) => (
                <div key={f.id} className="p-4 space-y-1.5 hover:bg-[#FAF9F6] dark:hover:bg-slate-800/40 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-stone-950 dark:text-slate-100">
                        {f.farmerName}
                      </h3>
                      <p className="text-xs text-stone-600 dark:text-slate-400">
                        {f.cropType} · <span className="font-tabular">{f.farmSize} ha</span> · {f.ward}
                      </p>
                      <p className="text-[11px] font-tabular text-stone-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                        <span>{revealedPhones[f.id] || f.phone}</span>
                        {f.syncStatus === 'synced' &&
                          !revealedPhones[f.id] &&
                          (activeRole === 'credit_officer' || activeRole === 'admin' || (f as { ownerId?: string }).ownerId === uid) && (
                            <button
                              type="button"
                              onClick={() => handleRevealPhone(f.id)}
                              className="text-violet-700 dark:text-violet-400 hover:underline font-sans font-semibold cursor-pointer"
                            >
                              View Contact
                            </button>
                          )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[11px] font-semibold ${
                          f.syncStatus === 'synced'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-800 dark:text-amber-400'
                        }`}
                      >
                        {f.syncStatus === 'synced' ? `Shared (${ROLE_LABELS[activeRole].split(' ')[0]})` : 'Queued Offline'}
                      </span>
                      {(f.syncStatus !== 'synced' || activeRole === 'admin' || (f as { ownerId?: string }).ownerId === uid) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteFarmer(f.id)}
                          className="p-1 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400"
                          aria-label={`Remove ${f.farmerName} from registry`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-stone-500 dark:text-slate-400 font-tabular">
                    <span>{f.cluster}</span>
                    <span>·</span>
                    <span>{f.tier} ({f.distanceKm} km)</span>
                    <span>·</span>
                    <span>{f.language}</span>
                    {f.photoAttached && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-sans font-medium">
                          <ShieldCheck className="w-3 h-3" /> KYC Photo
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] font-tabular text-stone-400 dark:text-slate-500 flex items-center gap-1.5">
                    <Truck className="w-3 h-3 shrink-0" />
                    <span className="truncate">{f.coordFormatted} · {f.nearestHub}</span>
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
