import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Calculator,
  Calendar,
  CheckCircle2,
  Droplets,
  MapPin,
  Plus,
  Printer,
  ShieldCheck,
  SlidersHorizontal,
  Sprout,
  Store,
  Tractor,
  Trash2,
  Users,
  Warehouse,
} from 'lucide-react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { useCluster } from '../context/ClusterContext';
import { useAuth } from '../context/AuthContext';
import { useCelebration } from './HarvestBurst';
import { NIGERIA_FARMING_CLUSTERS } from '../data/nigeriaClusters';
import {
  CERTIFIED_DEPOTS,
  CLUSTER_SOIL_BASELINES,
  CROP_NUTRIENT_GUIDES,
  INITIAL_REGIONAL_ALERTS,
  REGIONAL_INVESTMENT_PLAYS,
  SHARED_ASSETS,
} from '../data/regionalCommonsData';
import { addSyncAction, updateActionStatus } from '../lib/offlineDb';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { saveBookingToCloud, updateBookingStatusInCloud } from '../lib/cloudSync';
import { PrintableProfitShareData, PrintableReportModal } from './PrintableReportModal';
import {
  AssetBooking,
  CloudBookingRecord,
  FarmingClusterId,
  InvestmentCategory,
  PlotLedgerEntry,
  RegionalAlert,
  SavedInvestmentPlan,
  SharedAssetCategory,
} from '../types';

type CommonsTab = 'investments' | 'machinery' | 'soil' | 'alerts' | 'depots';

const STORAGE_KEYS = {
  bookings: 'agripulse_asset_bookings',
  alerts: 'agripulse_ward_alerts',
  confirmations: 'agripulse_alert_confirmations',
  plotLedger: 'agripulse_plot_ledger',
  savedInvestments: 'agripulse_saved_investments',
} as const;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

function formatCompactNaira(amount: number): string {
  if (amount >= 1_000_000) {
    return `₦${(amount / 1_000_000).toFixed(2)}M`;
  }
  if (amount >= 1_000) {
    return `₦${Math.round(amount / 1_000).toLocaleString('en-NG')}k`;
  }
  return formatNaira(amount);
}

function clusterShortName(clusterId: string): string {
  return NIGERIA_FARMING_CLUSTERS.find((c) => c.id === clusterId)?.shortName ?? 'National';
}

export function RegionalCommons() {
  const { selectedClusterId, selectedCluster, setClusterId } = useCluster();
  const { user, agentProfile, activeRole, authReady } = useAuth();
  const { celebrate } = useCelebration();
  const [activeTab, setActiveTab] = useState<CommonsTab>('investments');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeProfitStatement, setActiveProfitStatement] = useState<PrintableProfitShareData | null>(null);

  // Active soil cluster (defaults to north_west when viewing all_nigeria, or matches selectedClusterId)
  const [soilClusterOverride, setSoilClusterOverride] = useState<Exclude<FarmingClusterId, 'all_nigeria'>>('south_west');
  const effectiveSoilClusterId: Exclude<FarmingClusterId, 'all_nigeria'> =
    selectedClusterId === 'all_nigeria' ? soilClusterOverride : selectedClusterId;

  // --- 01. Investment & Brand Profit Blueprint State ---
  const [invCategory, setInvCategory] = useState<'All' | InvestmentCategory>('All');
  const [selectedPlayId, setSelectedPlayId] = useState<string>(REGIONAL_INVESTMENT_PLAYS[0].id);
  const [scaleUnits, setScaleUnits] = useState<number>(1);
  const [utilizationPercent, setUtilizationPercent] = useState<number>(85);
  const [brandMarginPercent, setBrandMarginPercent] = useState<number>(35);
  const [savedInvestments, setSavedInvestments] = useState<SavedInvestmentPlan[]>(() =>
    readStorage<SavedInvestmentPlan[]>(STORAGE_KEYS.savedInvestments, [])
  );

  // --- 02. Shared Machinery & Cold Chain State ---
  const [assetCategory, setAssetCategory] = useState<'All' | SharedAssetCategory>('All');
  const [selectedAssetId, setSelectedAssetId] = useState<string>(SHARED_ASSETS[0].id);
  const [bookingSlot, setBookingSlot] = useState<string>(SHARED_ASSETS[0].availableSlots[0]);
  const [bookingFarmerName, setBookingFarmerName] = useState<string>('');
  const [bookingWard, setBookingWard] = useState<string>('');
  const [bookingUnits, setBookingUnits] = useState<number>(2);
  const [poolingFarmers, setPoolingFarmers] = useState<number>(3);
  const [bookings, setBookings] = useState<AssetBooking[]>(() =>
    readStorage<AssetBooking[]>(STORAGE_KEYS.bookings, [])
  );
  const [cloudBookings, setCloudBookings] = useState<CloudBookingRecord[]>([]);
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);

  const uid = user?.uid;
  const hasCoopProfile = Boolean(agentProfile?.uid);
  const canManageBookings = activeRole === 'coop_manager' || activeRole === 'admin';

  useEffect(() => {
    if (!authReady || !uid || !hasCoopProfile) {
      setCloudBookings([]);
      return;
    }

    const q = query(collection(db, 'bookings'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const mapped: (CloudBookingRecord & { sortMillis: number })[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const createdMillis =
            d.createdAt && typeof d.createdAt.toMillis === 'function'
              ? d.createdAt.toMillis()
              : Date.now();
          return {
            id: docSnap.id,
            ownerId: String(d.ownerId || ''),
            assetId: String(d.assetId || ''),
            assetName: String(d.assetName || 'Shared Tractor'),
            clusterId: String(d.clusterId || 'south_west'),
            farmerName: String(d.farmerName || 'Co-op Member'),
            ward: String(d.ward || 'Co-op Ward'),
            slotLabel: String(d.slotLabel || 'Morning Slot'),
            plotCount: Number(d.plotCount || 1),
            unitsBooked: Number(d.unitsBooked || 1),
            totalNaira: Number(d.totalNaira || 0),
            perFarmerNaira: Number(d.perFarmerNaira || 0),
            status: (d.status as CloudBookingRecord['status']) || 'Requested',
            source: d.source === 'ussd' ? 'ussd' : 'web',
            approvedByUid: d.approvedByUid ? String(d.approvedByUid) : undefined,
            notes: d.notes ? String(d.notes) : undefined,
            createdAtLabel: new Date(createdMillis).toLocaleDateString('en-NG', {
              day: 'numeric',
              month: 'short',
            }),
            sortMillis: createdMillis,
          };
        });
        mapped.sort((a, b) => b.sortMillis - a.sortMillis);
        setCloudBookings(mapped);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'bookings');
      }
    );

    return () => unsubscribe();
  }, [authReady, uid, hasCoopProfile]);

  // --- 03. Soil & Fertilizer Dosage Workbench State ---
  const [selectedCropId, setSelectedCropId] = useState<string>(CROP_NUTRIENT_GUIDES[0].cropId);
  const [plotAreaInput, setPlotAreaInput] = useState<number>(1.5);
  const [areaUnit, setAreaUnit] = useState<'ha' | 'acres'>('ha');
  const [organicManureApplied, setOrganicManureApplied] = useState<boolean>(false);

  // --- 04. Ward Early-Warning Board State ---
  const [alertCategoryFilter, setAlertCategoryFilter] = useState<'All' | RegionalAlert['category']>('All');
  const [customAlerts, setCustomAlerts] = useState<RegionalAlert[]>(() =>
    readStorage<RegionalAlert[]>(STORAGE_KEYS.alerts, [])
  );
  const [confirmationsMap, setConfirmationsMap] = useState<Record<string, number>>(() =>
    readStorage<Record<string, number>>(STORAGE_KEYS.confirmations, {})
  );
  const [showAlertForm, setShowAlertForm] = useState<boolean>(false);
  const [newAlertTitle, setNewAlertTitle] = useState<string>('');
  const [newAlertWard, setNewAlertWard] = useState<string>('');
  const [newAlertCategory, setNewAlertCategory] = useState<RegionalAlert['category']>('Pest & Disease');
  const [newAlertSeverity, setNewAlertSeverity] = useState<RegionalAlert['severity']>('Watch');
  const [newAlertDetail, setNewAlertDetail] = useState<string>('');
  const [newAlertAction, setNewAlertAction] = useState<string>('');

  // --- 05. Certified Depots & Plot Break-Even Log State ---
  const [ledgerPlotLabel, setLedgerPlotLabel] = useState<string>('');
  const [ledgerCropName, setLedgerCropName] = useState<string>('Cassava (TME 419)');
  const [ledgerHectares, setLedgerHectares] = useState<number>(1.5);
  const [ledgerSeedCost, setLedgerSeedCost] = useState<number>(48000);
  const [ledgerFertCost, setLedgerFertCost] = useState<number>(175000);
  const [ledgerLaborHaulCost, setLedgerLaborHaulCost] = useState<number>(115000);
  const [ledgerExpectedBags, setLedgerExpectedBags] = useState<number>(42);
  const [plotLedger, setPlotLedger] = useState<PlotLedgerEntry[]>(() =>
    readStorage<PlotLedgerEntry[]>(STORAGE_KEYS.plotLedger, [])
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Filtered datasets synced to active cluster
  const visibleInvestmentPlays = useMemo(() => {
    return REGIONAL_INVESTMENT_PLAYS.filter((p) => {
      const matchCluster = selectedClusterId === 'all_nigeria' || p.clusterId === selectedClusterId;
      const matchCat = invCategory === 'All' || p.category === invCategory;
      return matchCluster && matchCat;
    });
  }, [selectedClusterId, invCategory]);

  const activePlay = useMemo(() => {
    return (
      visibleInvestmentPlays.find((p) => p.id === selectedPlayId) ||
      visibleInvestmentPlays[0] ||
      REGIONAL_INVESTMENT_PLAYS[0]
    );
  }, [visibleInvestmentPlays, selectedPlayId]);

  useEffect(() => {
    if (activePlay) {
      setBrandMarginPercent(activePlay.brandMarginDefaultPercent);
    }
  }, [activePlay?.id]);

  const visibleAssets = useMemo(() => {
    return SHARED_ASSETS.filter((a) => {
      const matchCluster = selectedClusterId === 'all_nigeria' || a.clusterId === selectedClusterId;
      const matchCat = assetCategory === 'All' || a.category === assetCategory;
      return matchCluster && matchCat;
    });
  }, [selectedClusterId, assetCategory]);

  const activeAsset = useMemo(() => {
    return visibleAssets.find((a) => a.id === selectedAssetId) || visibleAssets[0] || SHARED_ASSETS[0];
  }, [visibleAssets, selectedAssetId]);

  useEffect(() => {
    if (activeAsset && !activeAsset.availableSlots.includes(bookingSlot)) {
      setBookingSlot(activeAsset.availableSlots[0]);
    }
  }, [activeAsset, bookingSlot]);

  const visibleAlerts = useMemo(() => {
    const combined = [...customAlerts, ...INITIAL_REGIONAL_ALERTS];
    return combined.filter((al) => {
      const matchCluster = selectedClusterId === 'all_nigeria' || al.clusterId === selectedClusterId;
      const matchCat = alertCategoryFilter === 'All' || al.category === alertCategoryFilter;
      return matchCluster && matchCat;
    });
  }, [customAlerts, selectedClusterId, alertCategoryFilter]);

  const visibleDepots = useMemo(() => {
    return CERTIFIED_DEPOTS.filter(
      (d) => selectedClusterId === 'all_nigeria' || d.clusterId === selectedClusterId
    );
  }, [selectedClusterId]);

  // Investment simulator calculations
  const simMetrics = useMemo(() => {
    const utilizationFactor = utilizationPercent / 85;
    const scaleEfficiency = scaleUnits > 1 ? 1 - (scaleUnits - 1) * 0.03 : 1;
    const totalCapex = activePlay.baseCapexNaira * scaleUnits * scaleEfficiency;
    const totalWorkingCap = activePlay.workingCapitalNaira * scaleUnits;
    const totalCapital = totalCapex + totalWorkingCap;

    // Combined value-chain surplus generated (farmer + brand)
    const combinedValuePool = activePlay.annualNetProfitAtBaseNaira * scaleUnits * utilizationFactor * 1.55;
    const brandAnnualProfit = combinedValuePool * (brandMarginPercent / 100);
    const farmerAnnualUplift = combinedValuePool - brandAnnualProfit;

    const roiPercent = totalCapital > 0 ? (brandAnnualProfit / totalCapital) * 100 : 0;
    const paybackMonths = brandAnnualProfit > 0 ? Math.max(6, Math.round((totalCapital / brandAnnualProfit) * 12)) : 36;

    // 24-month cumulative brand net vs initial capital
    const monthlyBrandCash = brandAnnualProfit / 12;
    const recoverySeries = Array.from({ length: 7 }, (_, idx) => {
      const month = idx * 4;
      return {
        monthLabel: `M${month}`,
        cumulativeBrand: monthlyBrandCash * month,
        capitalLine: totalCapital,
      };
    });

    return {
      totalCapex,
      totalWorkingCap,
      totalCapital,
      combinedValuePool,
      brandAnnualProfit,
      farmerAnnualUplift,
      roiPercent,
      paybackMonths,
      recoverySeries,
    };
  }, [activePlay, scaleUnits, utilizationPercent, brandMarginPercent]);

  // Machinery booking calculator
  const bookingCalc = useMemo(() => {
    const gross = activeAsset.rateNaira * bookingUnits;
    const discount = gross * (activeAsset.coopDiscountPercent / 100);
    const netTotal = gross - discount;
    const perFarmer = netTotal / Math.max(1, poolingFarmers);
    return { gross, discount, netTotal, perFarmer };
  }, [activeAsset, bookingUnits, poolingFarmers]);

  // Soil & Fertilizer calculator
  const soilBaseline = CLUSTER_SOIL_BASELINES[effectiveSoilClusterId];
  const activeCropGuide = useMemo(
    () => CROP_NUTRIENT_GUIDES.find((c) => c.cropId === selectedCropId) || CROP_NUTRIENT_GUIDES[0],
    [selectedCropId]
  );

  const fertilizerPrescription = useMemo(() => {
    const hectares = areaUnit === 'ha' ? plotAreaInput : plotAreaInput * 0.4047;
    const manureFactor = organicManureApplied ? 0.85 : 1;
    const basalBags = Number((hectares * activeCropGuide.basalBagsPerHa * manureFactor).toFixed(1));
    const topDressBags = Number((hectares * activeCropGuide.topDressBagsPerHa * manureFactor).toFixed(1));
    const totalBags = Number((basalBags + topDressBags).toFixed(1));
    const compostTons = Number((hectares * activeCropGuide.organicCompostTonsPerHa).toFixed(1));
    const estimatedSpend = Math.round(totalBags * activeCropGuide.bagPriceEstimateNaira);
    return { hectares, basalBags, topDressBags, totalBags, compostTons, estimatedSpend };
  }, [plotAreaInput, areaUnit, organicManureApplied, activeCropGuide]);

  // Ledger quick break-even preview
  const ledgerPreview = useMemo(() => {
    const totalSpend = ledgerSeedCost + ledgerFertCost + ledgerLaborHaulCost;
    const breakEven = ledgerExpectedBags > 0 ? totalSpend / ledgerExpectedBags : 0;
    return { totalSpend, breakEven };
  }, [ledgerSeedCost, ledgerFertCost, ledgerLaborHaulCost, ledgerExpectedBags]);

  // Handlers
  const handleSaveInvestmentPlan = () => {
    const plan: SavedInvestmentPlan = {
      id: `inv_${Date.now()}`,
      playId: activePlay.id,
      title: activePlay.title,
      clusterId: activePlay.clusterId,
      scaleUnits,
      totalCapitalNaira: Math.round(simMetrics.totalCapital),
      projectedAnnualProfitNaira: Math.round(simMetrics.combinedValuePool),
      brandProfitNaira: Math.round(simMetrics.brandAnnualProfit),
      farmerUpliftNaira: Math.round(simMetrics.farmerAnnualUplift),
      roiPercent: Number(simMetrics.roiPercent.toFixed(1)),
      savedAt: new Date().toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }),
    };
    const next = [plan, ...savedInvestments];
    setSavedInvestments(next);
    writeStorage(STORAGE_KEYS.savedInvestments, next);
    celebrate(`Blueprint saved: ${formatCompactNaira(plan.brandProfitNaira)}/yr brand profit!`);
    showToast(`Saved "${activePlay.title}" (${scaleUnits}x) to regional investment ledger.`);
  };

  const handleDeleteInvestmentPlan = (id: string) => {
    const next = savedInvestments.filter((p) => p.id !== id);
    setSavedInvestments(next);
    writeStorage(STORAGE_KEYS.savedInvestments, next);
  };

  const handleExportProfitStatement = () => {
    setActiveProfitStatement({
      statementRef: `PS-${activePlay.clusterId.slice(0, 2).toUpperCase()}-${new Date().getFullYear()}-${String(scaleUnits)}X`,
      issuedAt: new Date().toLocaleDateString('en-NG', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      blueprintTitle: activePlay.title,
      category: activePlay.category,
      clusterLabel: clusterShortName(activePlay.clusterId),
      targetProduce: activePlay.targetProduce,
      scaleUnits,
      utilizationPercent,
      brandMarginPercent,
      totalCapexNaira: simMetrics.totalCapex,
      totalWorkingCapNaira: simMetrics.totalWorkingCap,
      totalCapitalNaira: simMetrics.totalCapital,
      combinedValuePoolNaira: simMetrics.combinedValuePool,
      brandAnnualProfitNaira: simMetrics.brandAnnualProfit,
      farmerAnnualUpliftNaira: simMetrics.farmerAnnualUplift,
      roiPercent: simMetrics.roiPercent,
      paybackMonths: simMetrics.paybackMonths,
      farmerYieldBoostSummary: activePlay.farmerYieldBoostSummary,
      brandRevenueModel: activePlay.brandRevenueModel,
      riskMitigation: activePlay.riskMitigation,
      equipmentList: activePlay.equipmentAndAssetsNeeded,
      preparedBy: agentProfile?.displayName || 'Co-op Venture Lead',
    });
  };

  const handleBookAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const farmer = bookingFarmerName.trim() || 'Co-op Lead Farmer';
    const ward = bookingWard.trim() || activeAsset.depotTown;
    const bookingId = `bk_${Date.now()}`;

    const newBooking: AssetBooking = {
      id: bookingId,
      assetId: activeAsset.id,
      assetName: activeAsset.name,
      clusterId: activeAsset.clusterId,
      farmerName: farmer,
      ward,
      slotLabel: bookingSlot,
      plotCount: poolingFarmers,
      unitsBooked: bookingUnits,
      totalNaira: Math.round(bookingCalc.netTotal),
      perFarmerNaira: Math.round(bookingCalc.perFarmer),
      createdAt: new Date().toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' }),
    };

    const next = [newBooking, ...bookings];
    setBookings(next);
    writeStorage(STORAGE_KEYS.bookings, next);

    const action = await addSyncAction({
      type: 'BOOK_COOP_ASSET',
      title: `Co-op Booking: ${activeAsset.name}`,
      summary: `${bookingUnits} ${activeAsset.rateUnit}(s) split across ${poolingFarmers} farms · ${formatNaira(bookingCalc.perFarmer)}/farm`,
      payload: newBooking,
    });

    const isOnlineNow = typeof navigator === 'undefined' ? true : navigator.onLine;
    let syncedCloud = false;
    if (user && isOnlineNow) {
      try {
        await saveBookingToCloud(
          {
            id: bookingId,
            assetId: activeAsset.id,
            assetName: activeAsset.name,
            clusterId: activeAsset.clusterId,
            farmerName: farmer,
            ward,
            slotLabel: bookingSlot,
            plotCount: poolingFarmers,
            unitsBooked: bookingUnits,
            totalNaira: Math.round(bookingCalc.netTotal),
            perFarmerNaira: Math.round(bookingCalc.perFarmer),
            source: 'web',
          },
          user.uid
        );
        await updateActionStatus(action.id, 'synced');
        syncedCloud = true;
      } catch (err) {
        console.warn('Cloud booking queued offline:', err);
      }
    }

    setBookingFarmerName('');
    setBookingWard('');
    celebrate(`Booked ${activeAsset.name} (${formatNaira(bookingCalc.perFarmer)}/farmer)`);
    showToast(
      syncedCloud
        ? `Reserved ${activeAsset.name} (${bookingSlot}) and synced to shared Co-op Calendar.`
        : `Reserved ${activeAsset.name} (${bookingSlot}) offline in IndexedDB.`
    );
  };

  const handleUpdateCloudBookingStatus = async (
    bookingId: string,
    status: CloudBookingRecord['status']
  ) => {
    if (!user) return;
    setUpdatingBookingId(bookingId);
    try {
      await updateBookingStatusInCloud(
        bookingId,
        status,
        user.uid,
        `${status} by ${agentProfile?.displayName || 'Co-op Manager'}`
      );
      showToast(`Updated booking status to ${status}.`);
    } finally {
      setUpdatingBookingId(null);
    }
  };

  const handleDeleteBooking = (id: string) => {
    const next = bookings.filter((b) => b.id !== id);
    setBookings(next);
    writeStorage(STORAGE_KEYS.bookings, next);
  };

  const handleConfirmAlert = (alertId: string) => {
    const next = {
      ...confirmationsMap,
      [alertId]: (confirmationsMap[alertId] || 0) + 1,
    };
    setConfirmationsMap(next);
    writeStorage(STORAGE_KEYS.confirmations, next);
    showToast('Ward confirmation recorded locally.');
  };

  const handleSubmitAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlertTitle.trim() || !newAlertDetail.trim()) return;

    const targetCluster = selectedClusterId === 'all_nigeria' ? effectiveSoilClusterId : selectedClusterId;
    const created: RegionalAlert = {
      id: `ual_${Date.now()}`,
      clusterId: targetCluster,
      category: newAlertCategory,
      severity: newAlertSeverity,
      title: newAlertTitle.trim(),
      wardLga: newAlertWard.trim() || `${clusterShortName(targetCluster)} Ward`,
      detail: newAlertDetail.trim(),
      actionStep: newAlertAction.trim() || 'Inspect adjacent plots and share notice with ward leader.',
      reportedBy: 'Local Ward Scout (Offline)',
      reportedAt: 'Just now',
      confirmations: 1,
      isUserSubmitted: true,
    };

    const next = [created, ...customAlerts];
    setCustomAlerts(next);
    writeStorage(STORAGE_KEYS.alerts, next);

    await addSyncAction({
      type: 'POST_WARD_ALERT',
      title: `Ward Alert: ${created.title}`,
      summary: `${created.wardLga} · ${created.severity} ${created.category}`,
      payload: created,
    });

    setNewAlertTitle('');
    setNewAlertWard('');
    setNewAlertDetail('');
    setNewAlertAction('');
    setShowAlertForm(false);
    celebrate('Ward alert broadcast queued offline!');
    showToast('Field alert posted locally and queued for ward broadcast.');
  };

  const handleAddLedgerEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: PlotLedgerEntry = {
      id: `pl_${Date.now()}`,
      clusterId: selectedClusterId === 'all_nigeria' ? effectiveSoilClusterId : selectedClusterId,
      plotLabel: ledgerPlotLabel.trim() || `Plot #${plotLedger.length + 1}`,
      cropName: ledgerCropName,
      hectares: ledgerHectares,
      totalSpendNaira: ledgerPreview.totalSpend,
      expectedBags: ledgerExpectedBags,
      breakEvenPerBag: Math.round(ledgerPreview.breakEven),
      recordedAt: new Date().toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }),
    };

    const next = [entry, ...plotLedger];
    setPlotLedger(next);
    writeStorage(STORAGE_KEYS.plotLedger, next);
    setLedgerPlotLabel('');
    celebrate(`Logged break-even: ${formatNaira(entry.breakEvenPerBag)}/bag`);
    showToast(`Logged ${entry.plotLabel} break-even benchmark (${formatNaira(entry.breakEvenPerBag)}/bag).`);
  };

  const handleDeleteLedgerEntry = (id: string) => {
    const next = plotLedger.filter((item) => item.id !== id);
    setPlotLedger(next);
    writeStorage(STORAGE_KEYS.plotLedger, next);
  };

  const tabs: { id: CommonsTab; index: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'investments', index: '01', label: 'Profit Blueprints', icon: ArrowUpRight },
    { id: 'machinery', index: '02', label: 'Shared Machinery', icon: Tractor },
    { id: 'soil', index: '03', label: 'Soil & Fertilizer', icon: Droplets },
    { id: 'alerts', index: '04', label: 'Ward Alerts', icon: AlertTriangle },
    { id: 'depots', index: '05', label: 'Depots & Ledger', icon: Warehouse },
  ];

  const phMid = (soilBaseline.phMin + soilBaseline.phMax) / 2;
  const phPositionPct = Math.min(96, Math.max(4, ((phMid - 4.0) / 4.0) * 100));

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16">
      {/* Editorial Almanac Header */}
      <header className="fun-surface bg-[#FAF9F6] dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 pb-6 border-b border-stone-200 dark:border-slate-800">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-400">
              Regional Cooperative Almanac &amp; Investment Ledger
            </p>
            <h1 className="font-editorial text-3xl md:text-4xl font-semibold tracking-tight text-stone-900 dark:text-slate-100 text-balance">
              Local Farm Commons &amp; Brand Profit Blueprint
            </h1>
            <p className="text-sm text-stone-600 dark:text-slate-400 leading-relaxed">
              Practical cooperative infrastructure for every farmer in the cluster—shared machinery pooling, soil-calibrated fertilizer prescriptions, ward early warnings, and high-margin regional agribusiness investments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-600 dark:text-slate-400 font-medium">
            <span className="inline-flex items-center gap-1.5 text-stone-900 dark:text-slate-100 font-semibold">
              <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              {selectedCluster.shortName}
            </span>
            <span>·</span>
            <span>{selectedCluster.cooperativesCount} Co-ops</span>
            <span>·</span>
            <span>{selectedCluster.primaryHub.split(',')[0]}</span>
          </div>
        </div>

        {/* Region Switcher Strip (syncs globally with ClusterContext) */}
        <div className="pt-5 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-500 mr-2">
            Region:
          </span>
          <button
            type="button"
            onClick={() => setClusterId('all_nigeria')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${
              selectedClusterId === 'all_nigeria'
                ? 'bg-stone-900 text-white border-stone-900 dark:bg-emerald-600 dark:border-emerald-600'
                : 'bg-white dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700 hover:border-stone-400 dark:hover:border-slate-500'
            }`}
          >
            All 6 Zones
          </button>
          {NIGERIA_FARMING_CLUSTERS.map((c) => {
            const active = selectedClusterId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setClusterId(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${
                  active
                    ? 'bg-stone-900 text-white border-stone-900 dark:bg-emerald-600 dark:border-emerald-600'
                    : 'bg-white dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700 hover:border-stone-400 dark:hover:border-slate-500'
                }`}
              >
                {c.shortName}
              </button>
            );
          })}
        </div>

        {/* Architectural Underline Tab Navigation */}
        <nav
          aria-label="Local commons modules"
          className="mt-6 pt-2 border-t border-stone-200 dark:border-slate-800 flex items-center gap-2 md:gap-6 overflow-x-auto"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`group flex items-center gap-2 py-3 border-b-2 text-xs md:text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'border-emerald-700 dark:border-emerald-400 text-stone-950 dark:text-white'
                    : 'border-transparent text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-slate-200'
                }`}
              >
                <span className="font-tabular text-[11px] text-emerald-700 dark:text-emerald-400">
                  {tab.index}
                </span>
                <tab.icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Subtle Action Feedback Line */}
      {toastMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-900 dark:text-emerald-200"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            {toastMessage}
          </span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-emerald-700 dark:text-emerald-300 hover:underline whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 01: REGIONAL INVESTMENT & BRAND PROFIT BLUEPRINT                  */}
      {/* ===================================================================== */}
      {activeTab === 'investments' && (
        <section className="space-y-8">
          {/* Category Strip + Section Headline */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-stone-500 dark:text-slate-400">
                01. Co-op Capital Allocation &amp; Brand Unit Economics
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-stone-900 dark:text-slate-100 mt-1">
                What to Invest In for Shared Farmer &amp; Brand Profit
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'Processing', 'Cold Chain & Storage', 'Mechanization Fleet', 'Certified Inputs'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setInvCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                      invCategory === cat
                        ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-stone-600 dark:text-slate-300 border-stone-200 dark:border-slate-800 hover:border-stone-400'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Ledger List: Regional Investment Plays */}
            <div className="lg:col-span-5 bg-[#FAF9F6] dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl divide-y divide-stone-200 dark:divide-slate-800 overflow-hidden">
              <div className="px-5 py-3.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                <span>Regional Venture Plays ({visibleInvestmentPlays.length})</span>
                <span>Base Payback</span>
              </div>

              {visibleInvestmentPlays.length === 0 ? (
                <div className="p-6 text-sm text-stone-500 dark:text-slate-400">
                  No investment blueprints match this category in {selectedCluster.shortName}. Select &ldquo;All&rdquo; or switch region above.
                </div>
              ) : (
                visibleInvestmentPlays.map((play) => {
                  const isSelected = activePlay.id === play.id;
                  const totalBaseCap = play.baseCapexNaira + play.workingCapitalNaira;
                  return (
                    <button
                      key={play.id}
                      type="button"
                      onClick={() => setSelectedPlayId(play.id)}
                      className={`w-full text-left p-5 transition-colors block ${
                        isSelected
                          ? 'bg-white dark:bg-slate-800/80 ring-1 ring-inset ring-emerald-700/30 dark:ring-emerald-400/40'
                          : 'hover:bg-white/70 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                            {clusterShortName(play.clusterId)} · {play.category} · {play.targetProduce}
                          </div>
                          <h3 className="font-semibold text-sm text-stone-950 dark:text-slate-100 leading-snug">
                            {play.title}
                          </h3>
                        </div>
                        <span className="font-tabular text-xs font-semibold text-emerald-800 dark:text-emerald-400 whitespace-nowrap shrink-0">
                          {play.paybackMonths} mo
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-600 dark:text-slate-300 font-tabular">
                        <span>Capital: {formatCompactNaira(totalBaseCap)}</span>
                        <span>·</span>
                        <span className="text-emerald-800 dark:text-emerald-400 font-medium">
                          Base Surplus: {formatCompactNaira(play.annualNetProfitAtBaseNaira)}/yr
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right Interactive Simulator & Brand Profit Split Workbench */}
            <div className="lg:col-span-7 fun-surface bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 md:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-stone-200 dark:border-slate-800">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                    {clusterShortName(activePlay.clusterId)} · {activePlay.category} · {activePlay.targetProduce}
                  </p>
                  <h3 className="font-editorial text-xl md:text-2xl font-semibold text-stone-950 dark:text-slate-100">
                    {activePlay.title}
                  </h3>
                  <p className="text-xs text-stone-600 dark:text-slate-400 leading-relaxed pt-1">
                    {activePlay.brandRevenueModel}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportProfitStatement}
                    className="fun-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-stone-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-stone-800 dark:text-slate-100 border border-stone-300 dark:border-slate-700 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    Profit-Share PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveInvestmentPlan}
                    className="fun-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Save Blueprint
                  </button>
                </div>
              </div>

              {/* Fun 1-Click Scenario Presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-stone-500 dark:text-slate-400 mr-1">
                  Play Scenario:
                </span>
                <button
                  type="button"
                  onClick={() => { setScaleUnits(1); setUtilizationPercent(75); setBrandMarginPercent(28); }}
                  className="fun-btn px-3 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 dark:bg-slate-800 text-stone-800 dark:text-slate-200 border border-stone-200 dark:border-slate-700 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Starter Co-op (1x)
                </button>
                <button
                  type="button"
                  onClick={() => { setScaleUnits(2); setUtilizationPercent(90); setBrandMarginPercent(35); }}
                  className="fun-btn px-3 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Peak Harvest Rush (2x)
                </button>
                <button
                  type="button"
                  onClick={() => { setScaleUnits(4); setUtilizationPercent(95); setBrandMarginPercent(42); }}
                  className="fun-btn px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Regional Flagship (4x)
                </button>
              </div>

              {/* 4 Architectural Tabular KPI Figures */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-stone-200 dark:border-slate-800">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-slate-400 font-medium">
                    Total Capital
                  </p>
                  <p className="font-tabular text-xl font-bold text-stone-950 dark:text-slate-100 mt-1">
                    {formatCompactNaira(simMetrics.totalCapital)}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400 font-tabular">
                    CAPEX {formatCompactNaira(simMetrics.totalCapex)}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-wider text-emerald-800 dark:text-emerald-400 font-medium">
                    Brand Net / Yr
                  </p>
                  <p className="font-tabular text-xl font-bold text-emerald-800 dark:text-emerald-400 mt-1">
                    {formatCompactNaira(simMetrics.brandAnnualProfit)}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400 font-tabular">
                    {brandMarginPercent}% margin share
                  </p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-wider text-amber-800 dark:text-amber-400 font-medium">
                    Farmer Uplift / Yr
                  </p>
                  <p className="font-tabular text-xl font-bold text-amber-800 dark:text-amber-400 mt-1">
                    {formatCompactNaira(simMetrics.farmerAnnualUplift)}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400 font-tabular">
                    {100 - brandMarginPercent}% shared gain
                  </p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-slate-400 font-medium">
                    Brand ROI · Payback
                  </p>
                  <p className="font-tabular text-xl font-bold text-stone-950 dark:text-slate-100 mt-1">
                    {simMetrics.roiPercent.toFixed(1)}%
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400 font-tabular">
                    ~{simMetrics.paybackMonths} months payback
                  </p>
                </div>
              </div>

              {/* Interactive Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-stone-700 dark:text-slate-300">
                    <span className="flex items-center gap-1">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-stone-400" /> Deployment Scale
                    </span>
                    <span className="font-tabular font-semibold">{scaleUnits}x Hub{scaleUnits > 1 ? 's' : ''}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={scaleUnits}
                    onChange={(e) => setScaleUnits(Number(e.target.value))}
                    className="w-full accent-emerald-700 dark:accent-emerald-500 cursor-pointer"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-stone-700 dark:text-slate-300">
                    <span>Utilization Rate</span>
                    <span className="font-tabular font-semibold">{utilizationPercent}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={100}
                    step={5}
                    value={utilizationPercent}
                    onChange={(e) => setUtilizationPercent(Number(e.target.value))}
                    className="w-full accent-emerald-700 dark:accent-emerald-500 cursor-pointer"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-stone-700 dark:text-slate-300">
                    <span>Brand Margin Split</span>
                    <span className="font-tabular font-semibold">{brandMarginPercent}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={50}
                    step={1}
                    value={brandMarginPercent}
                    onChange={(e) => setBrandMarginPercent(Number(e.target.value))}
                    className="w-full accent-emerald-700 dark:accent-emerald-500 cursor-pointer"
                  />
                </label>
              </div>

              {/* Bespoke Inline SVG: Profit Split & 24-Month Capital Recovery Diagram */}
              <div className="bg-[#FAF9F6] dark:bg-slate-950/60 border border-stone-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-stone-800 dark:text-slate-200">
                    Value Split &amp; 24-Month Brand Capital Recovery Curve
                  </span>
                  <span className="font-tabular text-[11px] text-stone-500 dark:text-slate-400">
                    Total Value Pool: {formatNaira(simMetrics.combinedValuePool)}/yr
                  </span>
                </div>

                {/* Split Bar */}
                <div className="space-y-1.5">
                  <div className="h-3 w-full rounded-full overflow-hidden flex bg-stone-200 dark:bg-slate-800">
                    <div
                      style={{ width: `${brandMarginPercent}%` }}
                      className="bg-emerald-700 dark:bg-emerald-500 transition-all duration-200"
                    />
                    <div
                      style={{ width: `${100 - brandMarginPercent}%` }}
                      className="bg-amber-600 dark:bg-amber-500 transition-all duration-200"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-tabular text-stone-600 dark:text-slate-400">
                    <span className="text-emerald-800 dark:text-emerald-400 font-medium">
                      Brand Net ({brandMarginPercent}%): {formatNaira(simMetrics.brandAnnualProfit)}
                    </span>
                    <span className="text-amber-800 dark:text-amber-400 font-medium">
                      Farmer Uplift ({100 - brandMarginPercent}%): {formatNaira(simMetrics.farmerAnnualUplift)}
                    </span>
                  </div>
                </div>

                {/* 24-Month Recovery SVG */}
                <svg viewBox="0 0 560 110" className="w-full h-28 overflow-visible" role="img" aria-label="24-month brand capital payback chart">
                  {/* Capital Target Line */}
                  {(() => {
                    const maxY = Math.max(
                      simMetrics.totalCapital * 1.15,
                      simMetrics.recoverySeries[simMetrics.recoverySeries.length - 1].cumulativeBrand * 1.05
                    );
                    const capY = 90 - (simMetrics.totalCapital / maxY) * 72;
                    const points = simMetrics.recoverySeries
                      .map((pt, idx) => {
                        const x = 36 + idx * 82;
                        const y = 90 - (pt.cumulativeBrand / maxY) * 72;
                        return `${x},${y}`;
                      })
                      .join(' ');
                    return (
                      <>
                        <line x1="36" y1="90" x2="536" y2="90" stroke="currentColor" className="text-stone-300 dark:text-slate-700" strokeWidth="1" />
                        <line
                          x1="36"
                          y1={capY}
                          x2="536"
                          y2={capY}
                          stroke="currentColor"
                          className="text-amber-600 dark:text-amber-400"
                          strokeDasharray="4 4"
                          strokeWidth="1.5"
                        />
                        <text x="40" y={Math.max(12, capY - 5)} className="fill-amber-700 dark:fill-amber-400 text-[10px] font-tabular">
                          Capital Outlay ({formatCompactNaira(simMetrics.totalCapital)})
                        </text>
                        <polyline
                          fill="none"
                          stroke="currentColor"
                          className="text-emerald-700 dark:text-emerald-400"
                          strokeWidth="2.5"
                          points={points}
                        />
                        {simMetrics.recoverySeries.map((pt, idx) => {
                          const x = 36 + idx * 82;
                          const y = 90 - (pt.cumulativeBrand / maxY) * 72;
                          return (
                            <g key={pt.monthLabel}>
                              <circle cx={x} cy={y} r="3.5" className="fill-emerald-700 dark:fill-emerald-400" />
                              <text x={x} y="105" textAnchor="middle" className="fill-stone-500 dark:fill-slate-400 text-[10px] font-tabular">
                                {pt.monthLabel}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    );
                  })()}
                </svg>
              </div>

              {/* Equipment Required & Risk Mitigation */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                    Core Assets &amp; Hardware Needed
                  </p>
                  <ul className="space-y-1.5 text-xs text-stone-700 dark:text-slate-300">
                    {activePlay.equipmentAndAssetsNeeded.map((eq) => (
                      <li key={eq} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
                        <span>{eq}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                    Farmer Value &amp; Risk Playbook
                  </p>
                  <p className="text-xs text-stone-800 dark:text-slate-200 font-medium leading-relaxed">
                    {activePlay.farmerYieldBoostSummary}.
                  </p>
                  <p className="text-xs text-stone-600 dark:text-slate-400 leading-relaxed">
                    <strong>Risk Guard:</strong> {activePlay.riskMitigation}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Saved Investment Blueprints Ledger */}
          {savedInvestments.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-stone-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-stone-900 dark:text-slate-100">
                  Saved Brand &amp; Co-op Investment Blueprints ({savedInvestments.length})
                </h3>
                <span className="text-xs text-stone-500 dark:text-slate-400">Stored offline on this device</span>
              </div>
              <div className="divide-y divide-stone-200 dark:divide-slate-800">
                {savedInvestments.map((plan) => (
                  <div key={plan.id} className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-stone-500 dark:text-slate-400">
                        {clusterShortName(plan.clusterId)} · {plan.scaleUnits}x Deployment · Saved {plan.savedAt}
                      </p>
                      <p className="text-sm font-semibold text-stone-900 dark:text-slate-100">{plan.title}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs font-tabular">
                      <span>Capital: {formatCompactNaira(plan.totalCapitalNaira)}</span>
                      <span className="text-emerald-800 dark:text-emerald-400 font-semibold">
                        Brand: {formatCompactNaira(plan.brandProfitNaira)}/yr ({plan.roiPercent}% ROI)
                      </span>
                      <span className="text-amber-800 dark:text-amber-400">
                        Farmers: {formatCompactNaira(plan.farmerUpliftNaira)}/yr
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteInvestmentPlan(plan.id)}
                        className="p-1.5 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                        aria-label={`Remove saved plan ${plan.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 02: SHARED MACHINERY & COLD CHAIN CO-OP POOL                      */}
      {/* ===================================================================== */}
      {activeTab === 'machinery' && (
        <section className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-stone-500 dark:text-slate-400">
                02. Shared Mechanization, Processing &amp; Cold Storage
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-stone-900 dark:text-slate-100 mt-1">
                Book &amp; Split Regional Equipment Across Neighboring Plots
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'Mechanization', 'Cold Chain', 'Processing'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAssetCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    assetCategory === cat
                      ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:border-emerald-600'
                      : 'bg-white dark:bg-slate-900 text-stone-600 dark:text-slate-300 border-stone-200 dark:border-slate-800 hover:border-stone-400'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Asset Catalogue */}
            <div className="lg:col-span-7 bg-[#FAF9F6] dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl divide-y divide-stone-200 dark:divide-slate-800 overflow-hidden">
              {visibleAssets.map((asset) => {
                const isSelected = activeAsset.id === asset.id;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => setSelectedAssetId(asset.id)}
                    className={`w-full text-left p-5 transition-colors block ${
                      isSelected
                        ? 'bg-white dark:bg-slate-800/80 ring-1 ring-inset ring-emerald-700/30 dark:ring-emerald-400/40'
                        : 'hover:bg-white/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                          {clusterShortName(asset.clusterId)} · {asset.category} · {asset.depotTown}
                        </p>
                        <h3 className="text-base font-semibold text-stone-950 dark:text-slate-100 mt-0.5">
                          {asset.name}
                        </h3>
                      </div>
                      <div className="text-left sm:text-right font-tabular shrink-0">
                        <p className="text-sm font-bold text-stone-950 dark:text-slate-100">
                          {formatNaira(asset.rateNaira)} / {asset.rateUnit}
                        </p>
                        <p className="text-[11px] text-emerald-800 dark:text-emerald-400 font-medium">
                          -{asset.coopDiscountPercent}% Co-op Pool Rate
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-stone-600 dark:text-slate-400 mt-2 leading-relaxed">
                      {asset.cooperativeOwner} · Capacity {asset.capacityLabel} · {asset.maintenanceNote}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Group Cost Splitter & Booking Ledger Form */}
            <form
              onSubmit={handleBookAsset}
              className="lg:col-span-5 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
            >
              <div className="pb-4 border-b border-stone-200 dark:border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                  CO-OP COST SPLITTER &amp; RESERVATION
                </p>
                <h3 className="font-editorial text-lg font-semibold text-stone-950 dark:text-slate-100 mt-1">
                  {activeAsset.name}
                </h3>
                <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                  {activeAsset.depotTown} · {activeAsset.cooperativeOwner}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Lead Farmer / Group</span>
                  <input
                    type="text"
                    value={bookingFarmerName}
                    onChange={(e) => setBookingFarmerName(e.target.value)}
                    placeholder="e.g. Musa / Kura Women Co-op"
                    className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-stone-900 dark:text-slate-100"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Ward / Village Axis</span>
                  <input
                    type="text"
                    value={bookingWard}
                    onChange={(e) => setBookingWard(e.target.value)}
                    placeholder={activeAsset.depotTown}
                    className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-stone-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-stone-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-stone-400" /> Available Slot Window
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {activeAsset.availableSlots.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setBookingSlot(slot)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                        bookingSlot === slot
                          ? 'bg-stone-900 text-white border-stone-900 dark:bg-emerald-600 dark:border-emerald-600'
                          : 'bg-[#FAF9F6] dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700 dark:text-slate-300">
                    Total {activeAsset.rateUnit}(s)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    step={0.5}
                    value={bookingUnits}
                    onChange={(e) => setBookingUnits(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-tabular text-stone-900 dark:text-slate-100"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700 dark:text-slate-300 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-stone-400" /> Farmers Splitting
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={poolingFarmers}
                    onChange={(e) => setPoolingFarmers(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-tabular text-stone-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <div className="bg-[#FAF9F6] dark:bg-slate-950/60 border border-stone-200 dark:border-slate-800 rounded-xl p-4 space-y-2 font-tabular text-xs">
                <div className="flex justify-between text-stone-500 dark:text-slate-400">
                  <span>Standard Charter ({bookingUnits} × {formatNaira(activeAsset.rateNaira)})</span>
                  <span>{formatNaira(bookingCalc.gross)}</span>
                </div>
                <div className="flex justify-between text-emerald-800 dark:text-emerald-400">
                  <span>Co-op Member Discount ({activeAsset.coopDiscountPercent}%)</span>
                  <span>−{formatNaira(bookingCalc.discount)}</span>
                </div>
                <div className="pt-2 border-t border-stone-200 dark:border-slate-800 flex justify-between items-baseline">
                  <span className="font-semibold text-stone-900 dark:text-slate-100">Cost Per Farmer ({poolingFarmers} sharing)</span>
                  <span className="text-lg font-bold text-emerald-800 dark:text-emerald-400">
                    {formatNaira(bookingCalc.perFarmer)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
              >
                Reserve Co-op Slot Offline
              </button>
            </form>
          </div>

          {/* Shared Cooperative Cloud Calendar (Firestore + Offline Queue) */}
          <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-stone-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-stone-900 dark:text-slate-100">
                  Shared Co-op Equipment Calendar ({cloudBookings.length} Cloud · {bookings.length} Local)
                </h3>
                <p className="text-[11px] text-stone-500 dark:text-slate-400">
                  {canManageBookings
                    ? 'Co-op Manager controls active: confirm or mark tractor/cold-chain slots completed.'
                    : 'Field Agents & farmers share this live calendar; Co-op Managers confirm slots.'}
                </p>
              </div>
              <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                {user ? 'Cloud Sync Active' : 'Offline Buffer Mode'}
              </span>
            </div>

            {cloudBookings.length > 0 && (
              <div className="divide-y divide-stone-200 dark:divide-slate-800">
                {cloudBookings.map((bk) => {
                  const isTerminal = bk.status === 'Completed' || bk.status === 'Cancelled';
                  return (
                    <div key={bk.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-stone-950 dark:text-slate-100">
                            {bk.assetName} · {bk.slotLabel}
                          </span>
                          <span className={`font-bold text-[11px] ${
                            bk.status === 'Confirmed' || bk.status === 'Completed'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : bk.status === 'Cancelled'
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}>
                            {bk.status}
                          </span>
                          {bk.source === 'ussd' && (
                            <span className="text-[10px] font-semibold text-orange-700 dark:text-orange-400">
                              via USSD
                            </span>
                          )}
                        </div>
                        <p className="text-stone-500 dark:text-slate-400 font-tabular">
                          {bk.farmerName} · {bk.ward} · {bk.plotCount} farmers · {formatNaira(bk.perFarmerNaira)}/farmer · {bk.createdAtLabel}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {canManageBookings && bk.status === 'Requested' && (
                          <button
                            type="button"
                            disabled={updatingBookingId === bk.id}
                            onClick={() => handleUpdateCloudBookingStatus(bk.id, 'Confirmed')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Confirm Slot
                          </button>
                        )}
                        {canManageBookings && (bk.status === 'Requested' || bk.status === 'Confirmed') && (
                          <button
                            type="button"
                            disabled={updatingBookingId === bk.id}
                            onClick={() => handleUpdateCloudBookingStatus(bk.id, 'Completed')}
                            className="px-2.5 py-1.5 rounded-lg bg-stone-900 dark:bg-slate-700 hover:bg-stone-800 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Complete
                          </button>
                        )}
                        {!isTerminal && (canManageBookings || (bk.ownerId === uid && bk.status === 'Requested')) && (
                          <button
                            type="button"
                            disabled={updatingBookingId === bk.id}
                            onClick={() => handleUpdateCloudBookingStatus(bk.id, 'Cancelled')}
                            className="px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {bookings.filter((b) => !cloudBookings.some((cb) => cb.id === b.id)).length > 0 && (
              <div className="divide-y divide-stone-200 dark:divide-slate-800 border-t border-stone-200 dark:border-slate-800">
                {bookings
                  .filter((b) => !cloudBookings.some((cb) => cb.id === b.id))
                  .map((bk) => (
                    <div key={bk.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-[#FAF9F6]/60 dark:bg-slate-950/30">
                      <div>
                        <p className="font-semibold text-stone-900 dark:text-slate-100">
                          {bk.assetName} · {bk.slotLabel} <span className="text-amber-700 dark:text-amber-400">(Offline Queue)</span>
                        </p>
                        <p className="text-stone-500 dark:text-slate-400">
                          {bk.farmerName} · {bk.ward} · {bk.plotCount} farmers pooling · {bk.createdAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 font-tabular">
                        <span className="font-semibold text-emerald-800 dark:text-emerald-400">
                          {formatNaira(bk.perFarmerNaira)}/farmer
                        </span>
                        <span className="text-stone-500 dark:text-slate-400">Total {formatNaira(bk.totalNaira)}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteBooking(bk.id)}
                          className="p-1 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400"
                          aria-label={`Cancel reservation ${bk.assetName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {cloudBookings.length === 0 && bookings.length === 0 && (
              <div className="px-6 py-5 text-xs text-stone-500 dark:text-slate-400">
                No equipment slots reserved yet. Choose a tractor or cold room above to book across neighboring farms.
              </div>
            )}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 03: SOIL & FERTILIZER DOSAGE WORKBENCH                            */}
      {/* ===================================================================== */}
      {activeTab === 'soil' && (
        <section className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-stone-500 dark:text-slate-400">
                03. Pedological Profile &amp; Precision Input Prescription
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-stone-900 dark:text-slate-100 mt-1">
                {clusterShortName(effectiveSoilClusterId)} Soil &amp; Exact 50kg Bag Dosage
              </h2>
            </div>

            {selectedClusterId === 'all_nigeria' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {NIGERIA_FARMING_CLUSTERS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSoilClusterOverride(c.id as Exclude<FarmingClusterId, 'all_nigeria'>)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ${
                      effectiveSoilClusterId === c.id
                        ? 'bg-stone-900 text-white border-stone-900 dark:bg-emerald-600 dark:border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-stone-600 dark:text-slate-300 border-stone-200 dark:border-slate-800'
                    }`}
                  >
                    {c.shortName}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Regional Soil Horizon & pH/NPK Diagram */}
            <div className="lg:col-span-5 bg-[#FAF9F6] dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="space-y-1 pb-4 border-b border-stone-200 dark:border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                  LOCAL PEDOLOGY BASELINE
                </p>
                <h3 className="text-base font-semibold text-stone-950 dark:text-slate-100">
                  {soilBaseline.soilOrder}
                </h3>
              </div>

              {/* Bespoke Inline SVG pH Gauge */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-stone-700 dark:text-slate-300">Soil Acidity / Alkalinity Band</span>
                  <span className="font-tabular font-semibold text-stone-900 dark:text-slate-100">
                    pH {soilBaseline.phMin.toFixed(1)}–{soilBaseline.phMax.toFixed(1)}
                  </span>
                </div>
                <svg viewBox="0 0 360 44" className="w-full h-11" role="img" aria-label="Soil pH spectrum">
                  <defs>
                    <linearGradient id="soilPhGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#d97706" />
                      <stop offset="45%" stopColor="#059669" />
                      <stop offset="70%" stopColor="#10b981" />
                      <stop offset="100%" stopColor="#2563eb" />
                    </linearGradient>
                  </defs>
                  <rect x="8" y="10" width="344" height="8" rx="4" fill="url(#soilPhGrad)" opacity="0.85" />
                  <circle
                    cx={8 + (phPositionPct / 100) * 344}
                    cy="14"
                    r="6"
                    className="fill-stone-900 dark:fill-white stroke-white dark:stroke-slate-900"
                    strokeWidth="2"
                  />
                  <text x="8" y="34" className="fill-stone-500 dark:fill-slate-400 text-[10px] font-tabular">4.0 Acidic</text>
                  <text x="180" y="34" textAnchor="middle" className="fill-emerald-800 dark:fill-emerald-400 text-[10px] font-tabular">6.0 Optimal</text>
                  <text x="352" y="34" textAnchor="end" className="fill-stone-500 dark:fill-slate-400 text-[10px] font-tabular">8.0 Alkaline</text>
                </svg>
              </div>

              {/* NPK & Leaching Ledger */}
              <div className="divide-y divide-stone-200 dark:divide-slate-800 border-t border-b border-stone-200 dark:border-slate-800 text-xs">
                <div className="py-2.5 flex justify-between">
                  <span className="text-stone-600 dark:text-slate-400">Organic Matter</span>
                  <span className="font-tabular font-semibold text-stone-900 dark:text-slate-100">
                    {soilBaseline.organicMatterPercent}%
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-stone-600 dark:text-slate-400">Nitrogen (N) · Phosphorus (P) · Potassium (K)</span>
                  <span className="font-semibold text-stone-900 dark:text-slate-100">
                    {soilBaseline.nitrogenStatus} · {soilBaseline.phosphorusStatus} · {soilBaseline.potassiumStatus}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-stone-600 dark:text-slate-400">Rain Leaching Risk</span>
                  <span className="font-semibold text-amber-800 dark:text-amber-400">{soilBaseline.leachingRisk}</span>
                </div>
              </div>

              <p className="text-xs text-stone-700 dark:text-slate-300 leading-relaxed">
                <strong>Regional Rule:</strong> {soilBaseline.regionalGuidance}
              </p>
            </div>

            {/* Right: Interactive Plot Dosage Calculator */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-stone-200 dark:border-slate-800">
                <label className="block space-y-1 sm:col-span-1">
                  <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Target Crop</span>
                  <select
                    value={selectedCropId}
                    onChange={(e) => setSelectedCropId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-stone-900 dark:text-slate-100"
                  >
                    {CROP_NUTRIENT_GUIDES.map((c) => (
                      <option key={c.cropId} value={c.cropId}>
                        {c.cropName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Plot Area</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0.25}
                      max={100}
                      step={0.25}
                      value={plotAreaInput}
                      onChange={(e) => setPlotAreaInput(Math.max(0.25, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-tabular text-stone-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => setAreaUnit(areaUnit === 'ha' ? 'acres' : 'ha')}
                      className="px-2.5 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      {areaUnit === 'ha' ? 'Hectares' : 'Acres'}
                    </button>
                  </div>
                </label>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setOrganicManureApplied(!organicManureApplied)}
                    className={`w-full py-2 px-3 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                      organicManureApplied
                        ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600'
                        : 'bg-[#FAF9F6] dark:bg-slate-800 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700'
                    }`}
                  >
                    {organicManureApplied ? 'Compost / Manure Applied (−15% Bag)' : '+ Using Compost / Manure?'}
                  </button>
                </div>
              </div>

              {/* Prescription Numbers */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-slate-400">Basal Bags (50kg)</p>
                  <p className="font-tabular text-2xl font-bold text-stone-950 dark:text-slate-100 mt-1">
                    {fertilizerPrescription.basalBags}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400">{activeCropGuide.basalProduct}</p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-slate-400">Top-Dress (50kg)</p>
                  <p className="font-tabular text-2xl font-bold text-stone-950 dark:text-slate-100 mt-1">
                    {fertilizerPrescription.topDressBags}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400">{activeCropGuide.topDressProduct}</p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-slate-400">Compost Target</p>
                  <p className="font-tabular text-2xl font-bold text-emerald-800 dark:text-emerald-400 mt-1">
                    {fertilizerPrescription.compostTons} T
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400">
                    +{activeCropGuide.expectedYieldGainPercent}% est. yield lift
                  </p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-slate-400">Est. Input Budget</p>
                  <p className="font-tabular text-2xl font-bold text-stone-950 dark:text-slate-100 mt-1">
                    {formatCompactNaira(fertilizerPrescription.estimatedSpend)}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400 font-tabular">
                    {fertilizerPrescription.hectares.toFixed(2)} ha calibrated
                  </p>
                </div>
              </div>

              <div className="bg-[#FAF9F6] dark:bg-slate-950/60 border border-stone-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5 text-xs">
                <p className="text-stone-800 dark:text-slate-200">
                  <strong>1. Basal Timing:</strong> {activeCropGuide.basalTiming}
                </p>
                <p className="text-stone-800 dark:text-slate-200">
                  <strong>2. Top-Dress Timing:</strong> {activeCropGuide.topDressTiming}
                </p>
                <p className="text-amber-900 dark:text-amber-300 pt-1 border-t border-stone-200 dark:border-slate-800">
                  <strong>Field Safeguard:</strong> {activeCropGuide.applicationWarning}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 04: WARD EARLY-WARNING BOARD                                      */}
      {/* ===================================================================== */}
      {activeTab === 'alerts' && (
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-stone-500 dark:text-slate-400">
                04. Ward Pest, Flood &amp; Corridor Early-Warning Board
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-stone-900 dark:text-slate-100 mt-1">
                Neighboring Farm Alerts &amp; Extension Advisories
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setShowAlertForm(!showAlertForm)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 self-start md:self-auto"
            >
              <Plus className="w-4 h-4" />
              {showAlertForm ? 'Close Alert Form' : 'Post Local Field Alert'}
            </button>
          </div>

          {/* Filter Row */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Pest & Disease', 'Weather & Flood', 'Market & Corridor', 'Livestock Grazing'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAlertCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    alertCategoryFilter === cat
                      ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:border-emerald-600'
                      : 'bg-white dark:bg-slate-900 text-stone-600 dark:text-slate-300 border-stone-200 dark:border-slate-800'
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>

          {/* Offline Post Alert Drawer */}
          {showAlertForm && (
            <form
              onSubmit={handleSubmitAlert}
              className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <h3 className="text-sm font-semibold text-stone-900 dark:text-slate-100">
                Broadcast Offline Ward Alert ({selectedCluster.shortName})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Alert Headline</span>
                  <input
                    type="text"
                    required
                    value={newAlertTitle}
                    onChange={(e) => setNewAlertTitle(e.target.value)}
                    placeholder="e.g. Armyworm sighted on northern maize ridges"
                    className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Ward / LGA</span>
                  <input
                    type="text"
                    value={newAlertWard}
                    onChange={(e) => setNewAlertWard(e.target.value)}
                    placeholder="e.g. Ikenne Ward 3"
                    className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Category · Severity</span>
                  <div className="flex gap-1.5">
                    <select
                      value={newAlertCategory}
                      onChange={(e) => setNewAlertCategory(e.target.value as RegionalAlert['category'])}
                      className="w-full px-2 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    >
                      <option>Pest & Disease</option>
                      <option>Weather & Flood</option>
                      <option>Market & Corridor</option>
                      <option>Livestock Grazing</option>
                    </select>
                    <select
                      value={newAlertSeverity}
                      onChange={(e) => setNewAlertSeverity(e.target.value as RegionalAlert['severity'])}
                      className="px-2 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    >
                      <option>Urgent</option>
                      <option>Watch</option>
                      <option>Advisory</option>
                    </select>
                  </div>
                </label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Observation Detail</span>
                  <input
                    type="text"
                    required
                    value={newAlertDetail}
                    onChange={(e) => setNewAlertDetail(e.target.value)}
                    placeholder="Describe crop stage, affected area, or road bottleneck"
                    className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Recommended Action</span>
                  <input
                    type="text"
                    value={newAlertAction}
                    onChange={(e) => setNewAlertAction(e.target.value)}
                    placeholder="Immediate protective measure for nearby farmers"
                    className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                >
                  Save &amp; Queue Alert Offline
                </button>
              </div>
            </form>
          )}

          {/* Editorial Alert Feed */}
          <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl divide-y divide-stone-200 dark:divide-slate-800 overflow-hidden">
            {visibleAlerts.map((al) => {
              const totalConfirmations = al.confirmations + (confirmationsMap[al.id] || 0);
              const severityText =
                al.severity === 'Urgent'
                  ? 'text-rose-700 dark:text-rose-400'
                  : al.severity === 'Watch'
                  ? 'text-amber-800 dark:text-amber-400'
                  : 'text-emerald-800 dark:text-emerald-400';

              return (
                <article key={al.id} className="p-6 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={`font-semibold uppercase tracking-wider ${severityText}`}>
                        {al.severity}
                      </span>
                      <span className="text-stone-400">·</span>
                      <span className="font-medium text-stone-700 dark:text-slate-300">{al.category}</span>
                      <span className="text-stone-400">·</span>
                      <span className="text-stone-500 dark:text-slate-400">
                        {clusterShortName(al.clusterId)} ({al.wardLga})
                      </span>
                    </div>
                    <span className="text-stone-500 dark:text-slate-400 font-tabular">
                      {al.reportedBy} · {al.reportedAt}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-stone-950 dark:text-slate-100">{al.title}</h3>
                  <p className="text-xs text-stone-600 dark:text-slate-400 leading-relaxed">{al.detail}</p>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-stone-800 dark:text-slate-200">
                      <strong className="text-emerald-800 dark:text-emerald-400">Ward Action:</strong> {al.actionStep}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleConfirmAlert(al.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-slate-700 hover:border-emerald-600 text-xs font-medium text-stone-700 dark:text-slate-300 whitespace-nowrap shrink-0 self-start sm:self-auto"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      Confirm in Ward (<span className="font-tabular">{totalConfirmations}</span>)
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 05: CERTIFIED INPUT DEPOTS & PLOT BREAK-EVEN LOG                  */}
      {/* ===================================================================== */}
      {activeTab === 'depots' && (
        <section className="space-y-8">
          <div>
            <p className="text-xs font-semibold text-stone-500 dark:text-slate-400">
              05. Verified Agro-Dealer Directory &amp; Plot Break-Even Ledger
            </p>
            <h2 className="font-editorial text-2xl font-semibold text-stone-900 dark:text-slate-100 mt-1">
              Genuine Input Depots &amp; Farm Cost-Per-Bag Tracker
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Certified Depots Directory */}
            <div className="lg:col-span-6 bg-[#FAF9F6] dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl divide-y divide-stone-200 dark:divide-slate-800 overflow-hidden">
              <div className="px-5 py-3.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5" /> Certified Regional Depots ({visibleDepots.length})
                </span>
                <span>Anti-Counterfeit Verified</span>
              </div>

              {visibleDepots.map((dep) => (
                <div key={dep.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-emerald-800 dark:text-emerald-400">
                      {clusterShortName(dep.clusterId)} · {dep.townState}
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-slate-400">{dep.extensionDeskHours}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-stone-950 dark:text-slate-100">{dep.name}</h3>
                  <p className="text-xs text-stone-600 dark:text-slate-400">
                    <strong>Focus:</strong> {dep.focus} · <strong>Stock:</strong> {dep.verifiedStock.join(', ')}
                  </p>
                  <p className="text-xs font-tabular font-medium text-stone-800 dark:text-slate-200">
                    {dep.referencePriceNote}
                  </p>
                </div>
              ))}
            </div>

            {/* Plot Break-Even Calculator & Offline Log */}
            <div className="lg:col-span-6 space-y-6">
              <form
                onSubmit={handleAddLedgerEntry}
                className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
              >
                <div className="flex items-center justify-between pb-4 border-b border-stone-200 dark:border-slate-800">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-400 flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5" /> PLOT BREAK-EVEN CALCULATOR
                    </p>
                    <h3 className="font-editorial text-lg font-semibold text-stone-950 dark:text-slate-100 mt-0.5">
                      Know Your Minimum Selling Price Before Harvest
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Plot Name</span>
                    <input
                      type="text"
                      value={ledgerPlotLabel}
                      onChange={(e) => setLedgerPlotLabel(e.target.value)}
                      placeholder="e.g. Riverbank Plot A"
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Crop</span>
                    <input
                      type="text"
                      value={ledgerCropName}
                      onChange={(e) => setLedgerCropName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Hectares</span>
                    <input
                      type="number"
                      min={0.25}
                      step={0.25}
                      value={ledgerHectares}
                      onChange={(e) => setLedgerHectares(Math.max(0.25, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-tabular"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Seed / Stems (₦)</span>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={ledgerSeedCost}
                      onChange={(e) => setLedgerSeedCost(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-tabular"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Fertilizer (₦)</span>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={ledgerFertCost}
                      onChange={(e) => setLedgerFertCost(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-tabular"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Labor &amp; Haul (₦)</span>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={ledgerLaborHaulCost}
                      onChange={(e) => setLedgerLaborHaulCost(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-tabular"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-stone-700 dark:text-slate-300">Expected Bags</span>
                    <input
                      type="number"
                      min={1}
                      value={ledgerExpectedBags}
                      onChange={(e) => setLedgerExpectedBags(Math.max(1, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-tabular"
                    />
                  </label>
                </div>

                <div className="bg-[#FAF9F6] dark:bg-slate-950/60 border border-stone-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-tabular">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-stone-500 dark:text-slate-400">
                      Total Plot Spend: {formatNaira(ledgerPreview.totalSpend)}
                    </p>
                    <p className="text-lg font-bold text-emerald-800 dark:text-emerald-400">
                      Break-Even: {formatNaira(ledgerPreview.breakEven)} / bag
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Log to Plot Book
                  </button>
                </div>
              </form>

              {plotLedger.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl divide-y divide-stone-200 dark:divide-slate-800 overflow-hidden">
                  <div className="px-5 py-3 text-xs font-semibold text-stone-800 dark:text-slate-200 flex items-center justify-between">
                    <span>Saved Plot Cost Records ({plotLedger.length})</span>
                    <span className="text-[11px] font-normal text-stone-500 dark:text-slate-400">Offline Book</span>
                  </div>
                  {plotLedger.map((item) => (
                    <div key={item.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-stone-900 dark:text-slate-100">
                          {item.plotLabel} · {item.cropName}
                        </p>
                        <p className="text-stone-500 dark:text-slate-400 font-tabular">
                          {item.hectares} ha · {item.expectedBags} bags · Spend {formatNaira(item.totalSpendNaira)} · {item.recordedAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 font-tabular">
                        <span className="font-bold text-emerald-800 dark:text-emerald-400">
                          {formatNaira(item.breakEvenPerBag)}/bag
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteLedgerEntry(item.id)}
                          className="p-1 text-stone-400 hover:text-rose-600"
                          aria-label={`Delete plot entry ${item.plotLabel}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {activeProfitStatement && (
        <PrintableReportModal
          mode="profit_share"
          profitShare={activeProfitStatement}
          onClose={() => setActiveProfitStatement(null)}
        />
      )}
    </div>
  );
}
