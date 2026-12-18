import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  CloudBookingRecord,
  CloudLoanRecord,
  PendingSyncAction,
} from '../types';
import { OperationType, db, handleFirestoreError } from './firebase';

const VALID_CLUSTER_ZONES = new Set([
  'north_west',
  'north_central',
  'north_east',
  'south_west',
  'south_south',
  'south_east',
]);

const VALID_CATEGORIES = new Set([
  'Smallholder Farmer',
  'Women Co-op Lead',
  'Youth Outgrower',
  'Seed Multiplier',
  'Smallholder',
  'Lead Farmer',
]);

const VALID_LANGUAGES = new Set(['English', 'Pidgin', 'Yoruba', 'Hausa']);

const VALID_SEVERITIES = new Set(['Healthy', 'Mild', 'Moderate', 'Severe']);

export function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  return cleaned || `doc_${Date.now()}`;
}

function clampString(val: unknown, maxLen: number, fallback: string): string {
  const str = typeof val === 'string' ? val.trim() : String(val ?? '').trim();
  if (!str) return fallback;
  return str.slice(0, maxLen);
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function maskPhoneNumber(rawPhone: string): string {
  const cleaned = rawPhone.trim();
  if (!cleaned || cleaned === 'N/A' || cleaned === 'Not provided') {
    return 'Masked on Co-op Ledger';
  }
  const digits = cleaned.replace(/\s+/g, '');
  if (digits.length <= 6) return '*** ***';
  const head = digits.slice(0, Math.min(6, digits.length - 4));
  const tail = digits.slice(-4);
  return `${head} *** ${tail}`;
}

export interface CloudFarmerInput {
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
  latitude: number;
  longitude: number;
  coordFormatted: string;
  nearestHub: string;
  distanceKm: number;
  tier: string;
  evacuationFeasibility?: string;
  photoAttached: boolean;
  agentId: string;
}

export async function saveFarmerToCloud(
  farmer: CloudFarmerInput,
  ownerId: string
): Promise<string> {
  const docId = sanitizeDocId(farmer.id);
  const path = `farmers/${docId}`;
  const cleanOwnerId = sanitizeDocId(ownerId);

  const zoneKey = VALID_CLUSTER_ZONES.has(farmer.zoneKey)
    ? farmer.zoneKey
    : 'south_west';
  const category = VALID_CATEGORIES.has(farmer.category)
    ? farmer.category
    : 'Smallholder Farmer';
  const language = VALID_LANGUAGES.has(farmer.language)
    ? farmer.language
    : 'English';

  const rawPhone = clampString(farmer.phone, 32, 'Not provided');
  const maskedPhone = maskPhoneNumber(rawPhone);

  const docData: Record<string, unknown> = {
    ownerId: cleanOwnerId,
    farmerName: clampString(farmer.farmerName, 120, 'Registered Grower'),
    phone: maskedPhone,
    ward: clampString(farmer.ward, 100, 'Main Ward'),
    category,
    language,
    cropType: clampString(farmer.cropType, 80, 'Cassava'),
    farmSize: clampNumber(farmer.farmSize, 0.1, 5000, 1.5),
    cluster: clampString(farmer.cluster, 120, 'Local Co-op'),
    zoneKey,
    latitude: clampNumber(farmer.latitude, -90, 90, 7.1557),
    longitude: clampNumber(farmer.longitude, -180, 180, 3.3458),
    coordFormatted: clampString(farmer.coordFormatted, 80, '7.15570° N, 3.34580° E'),
    nearestHub: clampString(farmer.nearestHub, 120, 'Regional Agro Hub'),
    distanceKm: clampNumber(farmer.distanceKm, 0, 2000, 12),
    tier: clampString(farmer.tier, 24, 'Tier 1'),
    evacuationFeasibility: clampString(
      farmer.evacuationFeasibility,
      80,
      'Direct Dispatch'
    ),
    photoAttached: Boolean(farmer.photoAttached),
    agentId: clampString(farmer.agentId, 40, 'FA-NG-001'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'farmers', docId), docData);
    await setDoc(doc(db, 'farmers', docId, 'private', 'contact'), {
      ownerId: cleanOwnerId,
      phone: rawPhone,
      updatedAt: serverTimestamp(),
    });
    return docId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function getFarmerPrivatePhone(farmerId: string): Promise<string | null> {
  const docId = sanitizeDocId(farmerId);
  try {
    const snap = await getDoc(doc(db, 'farmers', docId, 'private', 'contact'));
    if (!snap.exists()) return null;
    const phone = snap.data()?.phone;
    return typeof phone === 'string' ? phone : null;
  } catch {
    return null;
  }
}

export async function deleteFarmerFromCloud(farmerId: string): Promise<void> {
  const docId = sanitizeDocId(farmerId);
  const path = `farmers/${docId}`;
  try {
    try {
      await deleteDoc(doc(db, 'farmers', docId, 'private', 'contact'));
    } catch {
      // private subdoc may not exist on legacy docs
    }
    await deleteDoc(doc(db, 'farmers', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface CloudBookingInput {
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
  source?: 'web' | 'ussd';
  notes?: string;
}

export async function saveBookingToCloud(
  booking: CloudBookingInput,
  ownerId: string
): Promise<string> {
  const docId = sanitizeDocId(booking.id);
  const path = `bookings/${docId}`;
  const cleanOwnerId = sanitizeDocId(ownerId);
  const clusterId = VALID_CLUSTER_ZONES.has(booking.clusterId)
    ? booking.clusterId
    : 'south_west';

  const payload: Record<string, unknown> = {
    ownerId: cleanOwnerId,
    assetId: clampString(booking.assetId, 80, 'asset-tractor'),
    assetName: clampString(booking.assetName, 140, 'Shared Cooperative Tractor'),
    clusterId,
    farmerName: clampString(booking.farmerName, 120, 'Co-op Lead Farmer'),
    ward: clampString(booking.ward, 100, 'Main Ward'),
    slotLabel: clampString(booking.slotLabel, 80, 'Next Morning Window'),
    plotCount: clampNumber(booking.plotCount, 1, 500, 1),
    unitsBooked: clampNumber(booking.unitsBooked, 1, 500, 1),
    totalNaira: clampNumber(booking.totalNaira, 0, 100000000, 25000),
    perFarmerNaira: clampNumber(booking.perFarmerNaira, 0, 100000000, 12500),
    status: 'Requested',
    source: booking.source === 'ussd' ? 'ussd' : 'web',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (booking.notes) {
    payload.notes = clampString(booking.notes, 240, '');
  }

  try {
    await setDoc(doc(db, 'bookings', docId), payload);
    return docId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateBookingStatusInCloud(
  bookingId: string,
  status: CloudBookingRecord['status'],
  actorUid: string,
  notes?: string
): Promise<void> {
  const docId = sanitizeDocId(bookingId);
  const path = `bookings/${docId}`;
  const updateData: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (status === 'Confirmed' || status === 'Completed' || status === 'Cancelled') {
    updateData.approvedByUid = sanitizeDocId(actorUid);
  }
  if (notes) {
    updateData.notes = clampString(notes, 240, '');
  }

  try {
    await updateDoc(doc(db, 'bookings', docId), updateData);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export interface CloudLoanInput {
  id: string;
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
  officerNote?: string;
}

export async function saveLoanToCloud(
  loan: CloudLoanInput,
  ownerId: string
): Promise<string> {
  const docId = sanitizeDocId(loan.id);
  const path = `loans/${docId}`;
  const cleanOwnerId = sanitizeDocId(ownerId);

  const payload: Record<string, unknown> = {
    ownerId: cleanOwnerId,
    farmerId: clampString(loan.farmerId, 64, 'F-1000'),
    farmerName: clampString(loan.farmerName, 120, 'Cooperative Farmer'),
    cluster: clampString(loan.cluster, 140, 'Regional Cluster'),
    reliabilityScore: clampNumber(loan.reliabilityScore, 0, 100, 75),
    principalNaira: clampNumber(loan.principalNaira, 1000, 25000000, 50000),
    tenorMonths: clampNumber(loan.tenorMonths, 1, 36, 6),
    interestRate: clampString(loan.interestRate, 24, '4.5%'),
    totalInterestNaira: clampNumber(loan.totalInterestNaira, 0, 25000000, 2500),
    monthlyInstallmentNaira: clampNumber(loan.monthlyInstallmentNaira, 100, 25000000, 8750),
    totalRepaymentNaira: clampNumber(loan.totalRepaymentNaira, 1000, 50000000, 52500),
    ussdVoucherCode: clampString(loan.ussdVoucherCode, 64, '*384*55#'),
    status: 'Pending Review',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (loan.officerNote) {
    payload.officerNote = clampString(loan.officerNote, 240, '');
  }

  try {
    await setDoc(doc(db, 'loans', docId), payload);
    return docId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateLoanStatusInCloud(
  loanId: string,
  status: CloudLoanRecord['status'],
  officerUid: string,
  officerNote?: string
): Promise<void> {
  const docId = sanitizeDocId(loanId);
  const path = `loans/${docId}`;
  const updateData: Record<string, unknown> = {
    status,
    reviewedByUid: sanitizeDocId(officerUid),
    updatedAt: serverTimestamp(),
  };
  if (officerNote) {
    updateData.officerNote = clampString(officerNote, 240, '');
  }

  try {
    await updateDoc(doc(db, 'loans', docId), updateData);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncActionToCloud(
  action: PendingSyncAction,
  ownerId: string
): Promise<void> {
  const cleanOwnerId = sanitizeDocId(ownerId);

  if (action.type === 'REGISTER_FARMER' && action.payload) {
    const p = action.payload;
    await saveFarmerToCloud(
      {
        id: `farmer_${action.id}`,
        farmerName: p.farmerName || 'Registered Farmer',
        phone: p.phone || 'Not provided',
        ward: p.ward || p.location?.cluster || 'Main Ward',
        category: p.category || p.farmerCategory || 'Smallholder Farmer',
        language: p.language || p.preferredLanguage || 'English',
        cropType: p.cropType || 'Cassava',
        farmSize: Number(p.farmSize || 2.0),
        cluster: p.cluster || 'Local Co-op',
        zoneKey: p.zoneKey || 'south_west',
        latitude: Number(p.gps?.latitude ?? p.location?.lat ?? 7.1557),
        longitude: Number(p.gps?.longitude ?? p.location?.lng ?? 3.3458),
        coordFormatted:
          p.gps?.formatted || '7.15570° N, 3.34580° E (Synced)',
        nearestHub: p.gps?.nearestHub || 'Regional Depot',
        distanceKm: Number(p.gps?.distanceToHubKm ?? 12),
        tier: p.gps?.logisticsTier || 'Tier 1',
        evacuationFeasibility:
          p.gps?.evacuationFeasibility || 'Direct Dispatch',
        photoAttached: Boolean(p.photoAttached),
        agentId: p.agentId || 'FA-NG-001',
      },
      cleanOwnerId
    );
  } else if (action.type === 'BOOK_COOP_ASSET' && action.payload) {
    const p = action.payload;
    await saveBookingToCloud(
      {
        id: p.id || `bk_${action.id}`,
        assetId: p.assetId || 'tractor-pool',
        assetName: p.assetName || action.title,
        clusterId: p.clusterId || 'south_west',
        farmerName: p.farmerName || 'Co-op Lead Farmer',
        ward: p.ward || 'Co-op Ward',
        slotLabel: p.slotLabel || 'Next Window',
        plotCount: Number(p.plotCount || 1),
        unitsBooked: Number(p.unitsBooked || 1),
        totalNaira: Number(p.totalNaira || 25000),
        perFarmerNaira: Number(p.perFarmerNaira || 12500),
        source: p.source === 'ussd' ? 'ussd' : 'web',
      },
      cleanOwnerId
    );
  } else if (
    (action.type === 'SUBMIT_LOAN' || action.type === 'DISBURSE_INPUT_VOUCHER') &&
    action.payload?.principalNaira
  ) {
    const p = action.payload;
    await saveLoanToCloud(
      {
        id: p.id || `loan_${action.id}`,
        farmerId: p.farmerId || 'F-1029',
        farmerName: p.farmerName || 'Co-op Member',
        cluster: p.cluster || 'Regional Belt',
        reliabilityScore: Number(p.reliabilityScore || 75),
        principalNaira: Number(p.principalNaira),
        tenorMonths: Number(p.tenorMonths || 6),
        interestRate: String(p.interestRate || '3.5%'),
        totalInterestNaira: Number(p.totalInterestNaira || 0),
        monthlyInstallmentNaira: Number(p.monthlyInstallmentNaira || 10000),
        totalRepaymentNaira: Number(p.totalRepaymentNaira || p.principalNaira),
        ussdVoucherCode: String(p.ussdVoucherCode || '*384*55#'),
      },
      cleanOwnerId
    );
  }

  const logId = sanitizeDocId(`log_${action.id}`);
  const logPath = `fieldLogs/${logId}`;
  const zoneKey = clampString(
    action.payload?.zoneKey || action.payload?.clusterId || action.payload?.zone || 'south_west',
    40,
    'south_west'
  );

  try {
    await setDoc(doc(db, 'fieldLogs', logId), {
      ownerId: cleanOwnerId,
      actionType: action.type,
      title: clampString(action.title, 140, 'Field Record'),
      summary: clampString(action.summary, 400, 'Synced field telemetry'),
      zoneKey,
      sourceActionId: sanitizeDocId(action.id).slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, logPath);
  }
}

export interface CloudCropScanInput {
  id: string;
  cropIdentified: string;
  diseaseName: string;
  severity: string;
  confidence: number;
  organicTreatment: string;
  chemicalTreatment: string;
  yieldImpact: string;
  clusterId: string;
  analysisMode: 'gemini-4-hydrogen' | 'offline-edge';
}

export async function saveCropScanToCloud(
  scan: CloudCropScanInput,
  ownerId: string
): Promise<void> {
  const scanId = sanitizeDocId(scan.id);
  const path = `cropScans/${scanId}`;
  const severity = VALID_SEVERITIES.has(scan.severity)
    ? scan.severity
    : 'Moderate';

  try {
    await setDoc(doc(db, 'cropScans', scanId), {
      ownerId: sanitizeDocId(ownerId),
      cropIdentified: clampString(scan.cropIdentified, 80, 'Crop Leaf'),
      diseaseName: clampString(scan.diseaseName, 120, 'Pathology Diagnosis'),
      severity,
      confidence: clampNumber(scan.confidence, 0, 100, 85),
      organicTreatment: clampString(
        scan.organicTreatment,
        1000,
        'Apply neem oil spray.'
      ),
      chemicalTreatment: clampString(
        scan.chemicalTreatment,
        1000,
        'Consult certified agro-dealer.'
      ),
      yieldImpact: clampString(
        scan.yieldImpact,
        240,
        'Monitor closely over 7 days.'
      ),
      clusterId: clampString(scan.clusterId, 40, 'all_nigeria'),
      analysisMode: scan.analysisMode,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
