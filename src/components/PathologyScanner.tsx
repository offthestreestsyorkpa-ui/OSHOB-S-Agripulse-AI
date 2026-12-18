import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  UploadCloud,
  Camera,
  Send,
  AlertTriangle,
  Scan,
  Search,
  Sprout,
  TestTube,
  Loader2,
  X,
  Database,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  History,
  Leaf,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { CropDisease } from '../types';
import { useCluster } from '../context/ClusterContext';
import { useAuth } from '../context/AuthContext';
import { diagnoseCropOffline } from '../services/offlineDiagnostics';
import { useCelebration } from './HarvestBurst';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { saveCropScanToCloud } from '../lib/cloudSync';
import cropDoctorImg from '../assets/images/crop_doctor_emblem_1797436782736.jpg';

interface SavedCloudScan {
  id: string;
  cropIdentified: string;
  diseaseName: string;
  severity: string;
  confidence: number;
  analysisMode: string;
  createdAtLabel: string;
}

function createSampleLeafDataUrl(kind: 'cassava' | 'maize' | 'tomato'): string {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#f5f2e8';
  ctx.fillRect(0, 0, 400, 300);

  ctx.save();
  ctx.translate(200, 150);
  ctx.rotate(kind === 'maize' ? -0.2 : 0.15);
  ctx.beginPath();
  if (kind === 'maize') {
    ctx.ellipse(0, 0, 145, 38, 0, 0, Math.PI * 2);
  } else if (kind === 'cassava') {
    ctx.ellipse(0, 0, 115, 58, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(0, 0, 105, 72, 0, 0, Math.PI * 2);
  }
  ctx.fillStyle = kind === 'tomato' ? '#15803d' : kind === 'cassava' ? '#4d7c0f' : '#16a34a';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#14532d';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-110, 0);
  ctx.lineTo(110, 0);
  ctx.strokeStyle = '#dcfce7';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (kind === 'cassava') {
    ctx.fillStyle = '#eab308';
    [[-45, -18], [18, 22], [58, -12], [-15, 16]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (kind === 'maize') {
    ctx.fillStyle = '#d97706';
    [[-65, -8], [-10, 14], [48, -10]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.restore();
  return canvas.toDataURL('image/png');
}

export function PathologyScanner() {
  const { selectedClusterId, selectedCluster } = useCluster();
  const { user, agentProfile, authReady } = useAuth();
  const { celebrate } = useCelebration();

  const [emblemFailed, setEmblemFailed] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [cropHint, setCropHint] = useState<string>('');
  const [isScanning, setIsScanning] = useState(false);
  const [result, setResult] = useState<(CropDisease & { isOfflineDiagnostic?: boolean; savedToCloud?: boolean }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cloudHistory, setCloudHistory] = useState<SavedCloudScan[]>([]);
  const [alertPhone, setAlertPhone] = useState('+2348031234567');
  const [smsSending, setSmsSending] = useState(false);
  const [smsNotice, setSmsNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const uid = user?.uid;
  const isAdminUser = agentProfile?.role === 'admin';

  useEffect(() => {
    if (!authReady || !uid) {
      setCloudHistory([]);
      return;
    }

    const scansRef = collection(db, 'cropScans');
    const q = isAdminUser
      ? query(scansRef, limit(12))
      : query(scansRef, where('ownerId', '==', uid), limit(12));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: SavedCloudScan[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const ms =
              d.createdAt && typeof d.createdAt.toMillis === 'function'
                ? d.createdAt.toMillis()
                : Date.now();
            return {
              id: docSnap.id,
              cropIdentified: String(d.cropIdentified || 'Crop'),
              diseaseName: String(d.diseaseName || 'Diagnosis'),
              severity: String(d.severity || 'Moderate'),
              confidence: Number(d.confidence || 0),
              analysisMode: String(d.analysisMode || 'gemini-4-hydrogen'),
              createdAtLabel: new Date(ms).toLocaleDateString('en-NG', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              }),
              _sortMs: ms,
            };
          })
          .sort((a, b) => b._sortMs - a._sortMs)
          .slice(0, 6)
          .map(({ _sortMs, ...rest }) => rest);
        setCloudHistory(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'cropScans');
      }
    );

    return () => unsubscribe();
  }, [authReady, uid, isAdminUser]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setImage(url);
      setResult(null);
      setError(null);

      const reader = new FileReader();
      reader.onloadend = () => {
        setImageBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearImage = () => {
    setImage(null);
    setImageBase64(null);
    setCropHint('');
    setResult(null);
    setError(null);
    setSmsNotice(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = '';
    }
  };

  const handleDispatchCropAlertSms = async () => {
    if (!result) return;
    setSmsSending(true);
    setSmsNotice(null);
    const smsText = `AgriPulse Crop Alert (${result.cropIdentified || 'Crop'}): ${result.name} (${result.severity || 'Detected'}). Remedy: ${result.organicTreatment.slice(0, 140)}`;
    try {
      const res = await fetch('/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: alertPhone, message: smsText }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setSmsNotice({ ok: false, text: data?.error || 'Telco SMS gateway not configured yet.' });
      } else {
        setSmsNotice({ ok: true, text: `Pest alert SMS sent to ${data.to} via ${data.provider}.` });
        celebrate('Co-op pest alert SMS sent!');
      }
    } catch {
      setSmsNotice({ ok: false, text: 'Could not reach SMS alert service.' });
    } finally {
      setSmsSending(false);
    }
  };

  const persistScanIfSignedIn = async (
    diagnosis: CropDisease,
    mode: 'gemini-4-hydrogen' | 'offline-edge'
  ): Promise<boolean> => {
    if (!user || (typeof navigator !== 'undefined' && !navigator.onLine)) return false;
    try {
      await saveCropScanToCloud(
        {
          id: `scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          cropIdentified: diagnosis.cropIdentified || cropHint || 'Crop Leaf',
          diseaseName: diagnosis.name,
          severity: diagnosis.severity || 'Moderate',
          confidence: diagnosis.confidence,
          organicTreatment: diagnosis.organicTreatment,
          chemicalTreatment: diagnosis.chemicalTreatment,
          yieldImpact: diagnosis.yieldImpact,
          clusterId: selectedClusterId,
          analysisMode: mode,
        },
        user.uid
      );
      return true;
    } catch (err) {
      console.warn('Could not save crop scan to Firestore:', err);
      return false;
    }
  };

  const runOfflineFallback = async (dataUrlOverride?: string) => {
    const targetData = dataUrlOverride || imageBase64;
    if (!targetData) return;
    setIsScanning(true);
    setError(null);
    try {
      const offlineResult = await diagnoseCropOffline(targetData, selectedClusterId);
      const saved = await persistScanIfSignedIn(offlineResult, 'offline-edge');
      setResult({ ...offlineResult, analysisMode: 'offline-edge', savedToCloud: saved });
      celebrate(`Offline checkup ready: ${offlineResult.name}`);
    } finally {
      setIsScanning(false);
    }
  };

  const runLiveScan = async (dataUrlOverride?: string, hintOverride?: string) => {
    const targetBase64 = dataUrlOverride || imageBase64;
    if (!targetBase64) return;

    setIsScanning(true);
    setResult(null);
    setError(null);

    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isOffline) {
      await runOfflineFallback(targetBase64);
      return;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);

      const response = await fetch('/api/scan-crop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: targetBase64,
          clusterContext: `${selectedCluster.name} (${selectedCluster.primaryCrops.slice(0, 3).join(', ')})`,
          cropHint: hintOverride || cropHint || undefined,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Gemini Crop Doctor analysis failed.');
      }

      const diagnosis: CropDisease = {
        id: `ai_${Date.now().toString(36)}`,
        name: data.name || 'Analyzed Sample',
        cropIdentified: data.cropIdentified || hintOverride || cropHint || 'Crop Leaf',
        severity: data.severity || 'Moderate',
        confidence: Number(data.confidence ?? 88),
        symptomsObserved: Array.isArray(data.symptomsObserved) ? data.symptomsObserved : [],
        organicTreatment: data.organicTreatment,
        chemicalTreatment: data.chemicalTreatment,
        yieldImpact: data.yieldImpact,
        preventionTip: data.preventionTip,
        analysisMode: 'gemini-4-hydrogen',
      };

      const savedToCloud = await persistScanIfSignedIn(diagnosis, 'gemini-4-hydrogen');
      setResult({
        ...diagnosis,
        isOfflineDiagnostic: false,
        savedToCloud,
      });
      celebrate(`Gemini AI Diagnosis: ${diagnosis.name}`);
    } catch (err: any) {
      const msg =
        err?.name === 'AbortError'
          ? 'Live AI diagnosis timed out. Please retry or use the offline edge analyzer below.'
          : err?.message || 'Unable to reach Gemini Crop Doctor service.';
      setError(msg);
    } finally {
      setIsScanning(false);
    }
  };

  const handleLoadSampleLeaf = async (kind: 'cassava' | 'maize' | 'tomato', label: string) => {
    const dataUrl = createSampleLeafDataUrl(kind);
    if (!dataUrl) return;
    setImage(dataUrl);
    setImageBase64(dataUrl);
    setCropHint(label);
    await runLiveScan(dataUrl, label);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-teal-700 dark:text-teal-400 flex items-center gap-1.5 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Gemini 4 Hydrogen Vision · Offline Edge Ready</span>
          </p>
          <h1 className="font-editorial text-3xl font-semibold tracking-tight text-stone-950 dark:text-slate-100">
            Crop Doctor Scanner
          </h1>
          <p className="text-stone-600 dark:text-slate-400 text-xs mt-1">
            Upload a real crop leaf photo for live Gemini multimodal pathology analysis, or automatically use the on-device engine offline.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 self-start sm:self-auto">
          <ShieldCheck className="w-4 h-4" />
          <span>{typeof navigator !== 'undefined' && !navigator.onLine ? 'Offline Edge Mode' : 'Live Gemini Vision'}</span>
        </span>
      </header>

      {/* Instant 1-Click Sample Bar */}
      <div className="fun-surface bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-semibold text-stone-700 dark:text-slate-300">
          Test Live AI with Sample Leaf:
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isScanning}
            onClick={() => handleLoadSampleLeaf('cassava', 'Cassava')}
            className="fun-btn px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            Test Cassava Leaf
          </button>
          <button
            type="button"
            disabled={isScanning}
            onClick={() => handleLoadSampleLeaf('maize', 'Maize')}
            className="fun-btn px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            Test Maize Leaf
          </button>
          <button
            type="button"
            disabled={isScanning}
            onClick={() => handleLoadSampleLeaf('tomato', 'Tomato')}
            className="fun-btn px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            Test Tomato Leaf
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Upload & Preview Section */}
        <div className="space-y-3">
          <div
            className={`fun-surface relative rounded-2xl border-2 border-dashed transition-all overflow-hidden ${
              image
                ? 'border-stone-300 dark:border-slate-700 bg-stone-100 dark:bg-slate-800'
                : 'border-stone-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 bg-white dark:bg-slate-900'
            }`}
            style={{ minHeight: '300px' }}
          >
            {image ? (
              <div className="relative w-full h-full min-h-[300px] flex items-center justify-center">
                <img src={image} alt="Crop leaf preview" className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/10"></div>
                <button
                  onClick={clearImage}
                  className="absolute top-3 right-3 p-2 bg-black/60 hover:bg-black/80 text-white rounded-full backdrop-blur-xs transition-colors cursor-pointer"
                  aria-label="Remove image"
                >
                  <X className="w-4 h-4" />
                </button>
                {isScanning && (
                  <div className="absolute inset-0 bg-emerald-950/70 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center">
                    <div className="w-full max-w-[180px] h-1.5 bg-white/20 rounded-full overflow-hidden relative mb-3">
                      <motion.div
                        className="absolute top-0 left-0 h-full bg-emerald-400"
                        animate={{ left: ['-100%', '100%'] }}
                        transition={{ repeat: Infinity, duration: 1.2, ease: 'linear' }}
                        style={{ width: '50%' }}
                      />
                    </div>
                    <p className="text-white text-xs font-semibold tracking-wider flex items-center">
                      <Sparkles className="w-4 h-4 mr-1.5" />
                      Running Gemini Vision Analysis...
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <label className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer p-6 text-center">
                {!emblemFailed ? (
                  <img
                    src={cropDoctorImg}
                    alt="Botanical magnifying glass inspecting cassava and maize leaves"
                    referrerPolicy="no-referrer"
                    onError={() => setEmblemFailed(true)}
                    className="w-28 h-28 rounded-2xl object-cover border-2 border-emerald-700/20 mb-3"
                  />
                ) : (
                  <div className="w-14 h-14 bg-emerald-50 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3 text-emerald-700 dark:text-emerald-400">
                    <UploadCloud className="w-7 h-7" />
                  </div>
                )}
                <h3 className="font-editorial text-base font-semibold text-stone-950 dark:text-slate-100">
                  Upload Leaf Photo
                </h3>
                <p className="text-stone-500 dark:text-slate-400 mt-1 text-xs max-w-[230px]">
                  Click or drop a leaf photo, or pick a sample leaf above.
                </p>
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*"
                  onChange={handleImageUpload}
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={cropHint}
              onChange={(e) => setCropHint(e.target.value)}
              placeholder="Optional crop hint (e.g. Cassava, Maize, Tomato)..."
              className="flex-1 min-w-[180px] px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-stone-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="fun-btn px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Snap Leaf Photo (Camera)</span>
            </button>
            <input
              type="file"
              ref={cameraInputRef}
              className="hidden"
              accept="image/*"
              capture="environment"
              onChange={handleImageUpload}
            />
          </div>

          <button
            onClick={() => runLiveScan()}
            disabled={!image || isScanning}
            className={`fun-btn w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-center transition-all border ${
              !image || isScanning
                ? 'bg-stone-100 dark:bg-slate-800 text-stone-400 dark:text-slate-600 border-stone-200 dark:border-slate-700 cursor-not-allowed'
                : 'bg-teal-700 hover:bg-teal-800 text-white border-teal-900/20 cursor-pointer'
            }`}
          >
            {isScanning ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Diagnosing with Gemini AI...
              </>
            ) : (
              <>
                <Search className="w-4 h-4 mr-2" />
                Diagnose Leaf with AI
              </>
            )}
          </button>
        </div>

        {/* Results Section */}
        <div>
          <AnimatePresence mode="wait">
            {!result && !isScanning && !error && (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fun-surface h-full min-h-[300px] rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col items-center justify-center p-6 text-center transition-colors"
              >
                <div className="w-12 h-12 bg-stone-100 dark:bg-slate-800 rounded-xl flex items-center justify-center mb-3 text-stone-400 dark:text-slate-500">
                  <Scan className="w-6 h-6" />
                </div>
                <h3 className="font-editorial text-base font-semibold text-stone-950 dark:text-slate-100">
                  Awaiting Leaf Photo
                </h3>
                <p className="text-stone-500 dark:text-slate-400 mt-1 text-xs max-w-xs leading-relaxed">
                  Upload any photo to diagnose pathology with Gemini 4 Hydrogen Vision. When offline, the built-in agronomic engine runs locally.
                </p>
              </motion.div>
            )}

            {error && !isScanning && (
              <motion.div
                key="error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fun-surface h-full min-h-[300px] rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 flex flex-col items-center justify-center p-6 text-center space-y-3"
              >
                <AlertTriangle className="w-8 h-8 text-rose-600 dark:text-rose-400" />
                <h3 className="font-editorial text-base font-semibold text-rose-950 dark:text-rose-200">
                  Live AI Scan Error
                </h3>
                <p className="text-rose-800 dark:text-rose-300 text-xs max-w-sm leading-relaxed">{error}</p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    onClick={() => runLiveScan()}
                    className="fun-btn px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Retry Gemini AI
                  </button>
                  <button
                    onClick={() => runOfflineFallback()}
                    className="px-3.5 py-2 bg-white dark:bg-slate-800 border border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Use Offline Edge Engine
                  </button>
                </div>
              </motion.div>
            )}

            {isScanning && (
              <motion.div
                key="scanning"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fun-surface h-full min-h-[300px] rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col items-center justify-center p-6 text-center space-y-3"
              >
                <Loader2 className="w-7 h-7 text-teal-700 dark:text-teal-400 animate-spin" />
                <p className="text-xs font-semibold text-stone-700 dark:text-slate-300">
                  Inspecting leaf veins, lesions &amp; chlorosis patterns...
                </p>
              </motion.div>
            )}

            {result && !isScanning && (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="fun-surface h-full rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden transition-colors"
              >
                <div className="bg-stone-50 dark:bg-slate-800/60 border-b border-stone-200 dark:border-slate-800 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="text-xs font-bold text-teal-800 dark:text-teal-400 tracking-wide uppercase flex items-center gap-1">
                          {result.isOfflineDiagnostic ? (
                            <>
                              <Database className="w-3.5 h-3.5" />
                              <span>Offline Edge AI</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Gemini 4 Hydrogen AI</span>
                            </>
                          )}
                        </span>
                        {result.cropIdentified && (
                          <span className="text-xs text-stone-600 dark:text-slate-300 font-medium">
                            · {result.cropIdentified}
                          </span>
                        )}
                        {result.severity && (
                          <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                            · {result.severity}
                          </span>
                        )}
                      </div>
                      <h2 className="font-editorial text-xl font-bold text-stone-950 dark:text-slate-100">
                        {result.name}
                      </h2>
                      {result.yieldImpact && (
                        <p className="mt-1.5 text-xs font-medium text-amber-950 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900/50 inline-block px-2.5 py-1 rounded-lg">
                          Yield Impact: {result.yieldImpact}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <span className="font-tabular text-2xl font-black text-emerald-700 dark:text-emerald-400">
                        {result.confidence}%
                      </span>
                      <span className="text-[10px] font-medium text-stone-500 dark:text-slate-400 uppercase">
                        Confidence
                      </span>
                    </div>
                  </div>

                  {result.savedToCloud && (
                    <div className="mt-3 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 pt-2 border-t border-stone-200 dark:border-slate-700/60">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Diagnosis log saved to your live Firestore Cloud history.</span>
                    </div>
                  )}
                </div>

                <div className="p-5 space-y-4">
                  {result.symptomsObserved && result.symptomsObserved.length > 0 && (
                    <div>
                      <h3 className="flex items-center text-xs font-bold text-stone-900 dark:text-slate-100 mb-1.5 uppercase tracking-wider">
                        <Leaf className="w-3.5 h-3.5 mr-1.5 text-teal-700 dark:text-teal-400" />
                        Symptoms Observed
                      </h3>
                      <ul className="space-y-1 text-xs text-stone-700 dark:text-slate-300 list-disc pl-4">
                        {result.symptomsObserved.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <h3 className="flex items-center text-xs font-bold text-stone-900 dark:text-slate-100 mb-2 uppercase tracking-wider">
                      <Sprout className="w-3.5 h-3.5 mr-1.5 text-emerald-700 dark:text-emerald-400" />
                      Organic &amp; Cultural Remedy
                    </h3>
                    <div className="bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 p-3.5 rounded-xl text-xs leading-relaxed border border-emerald-200/70 dark:border-emerald-900/40">
                      {result.organicTreatment}
                    </div>
                  </div>

                  <div>
                    <h3 className="flex items-center text-xs font-bold text-stone-900 dark:text-slate-100 mb-2 uppercase tracking-wider">
                      <TestTube className="w-3.5 h-3.5 mr-1.5 text-sky-700 dark:text-sky-400" />
                      Agrochemical Guidance
                    </h3>
                    <div className="bg-sky-50/70 dark:bg-sky-950/40 text-sky-950 dark:text-sky-200 p-3.5 rounded-xl text-xs leading-relaxed border border-sky-200/70 dark:border-sky-900/40">
                      {result.chemicalTreatment}
                    </div>
                  </div>

                  {result.preventionTip && (
                    <p className="text-xs text-stone-600 dark:text-slate-400 border-t border-stone-200 dark:border-slate-800 pt-3">
                      <strong className="text-stone-900 dark:text-slate-200">Next-Cycle Tip:</strong> {result.preventionTip}
                    </p>
                  )}

                  {result.severity !== 'Healthy' && (
                    <div className="pt-3 border-t border-stone-200 dark:border-slate-800 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:text-slate-400">
                        Alert Co-op Farmer via SMS
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="tel"
                          value={alertPhone}
                          onChange={(e) => setAlertPhone(e.target.value)}
                          placeholder="+2348031234567"
                          className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-800 text-xs font-tabular text-stone-900 dark:text-slate-100 w-40"
                        />
                        <button
                          type="button"
                          onClick={handleDispatchCropAlertSms}
                          disabled={smsSending}
                          className="fun-btn px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{smsSending ? 'Sending...' : 'Send SMS Remedy'}</span>
                        </button>
                      </div>
                      {smsNotice && (
                        <p
                          className={`text-[11px] font-medium ${
                            smsNotice.ok
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {smsNotice.text}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Cloud Crop Diagnosis Log (when authenticated) */}
      {user && cloudHistory.length > 0 && (
        <section className="fun-surface bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="font-editorial text-base font-semibold text-stone-950 dark:text-slate-100 flex items-center gap-2">
            <History className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <span>Recent Cloud Crop Scans ({cloudHistory.length})</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {cloudHistory.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border border-stone-200 dark:border-slate-800 bg-[#FAF9F6] dark:bg-slate-800/50 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                  <span className="text-teal-800 dark:text-teal-400">{item.cropIdentified}</span>
                  <span className="font-tabular text-stone-500 dark:text-slate-400">{item.confidence}%</span>
                </div>
                <p className="text-xs font-bold text-stone-950 dark:text-slate-100 truncate">{item.diseaseName}</p>
                <p className="text-[11px] text-stone-500 dark:text-slate-400">
                  {item.severity} · {item.createdAtLabel}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
