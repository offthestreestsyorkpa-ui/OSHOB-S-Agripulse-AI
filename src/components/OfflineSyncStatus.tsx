import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Wifi, 
  WifiOff, 
  CloudUpload, 
  Database, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  RefreshCw, 
  Trash2, 
  ChevronDown, 
  ChevronUp, 
  UserPlus, 
  Sprout, 
  TestTube, 
  Ticket, 
  FileText, 
  ShieldCheck,
  Zap,
  Info,
  Tractor,
  AlertTriangle,
  LogIn,
} from 'lucide-react';
import { PendingSyncAction, SyncActionType } from '../types';
import {
  getAllSyncActions,
  updateActionStatus,
  deleteSyncAction,
  clearSyncedActions,
  subscribeToOfflineDb,
  ensureInitialized,
  addSyncAction,
  resetWithSampleData,
} from '../lib/offlineDb';
import { useAuth } from '../context/AuthContext';
import { syncActionToCloud } from '../lib/cloudSync';

interface OfflineSyncStatusProps {
  isOnline: boolean;
  onToggleOnline: () => void;
  onActionSynced?: (action: PendingSyncAction) => void;
}

export function OfflineSyncStatus({ isOnline, onToggleOnline, onActionSynced }: OfflineSyncStatusProps) {
  const { user, signInWithGoogle, isSigningIn } = useAuth();
  const [actions, setActions] = useState<PendingSyncAction[]>([]);
  const [activeFilter, setActiveFilter] = useState<'pending' | 'synced' | 'all'>('pending');
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [expandedPayloadId, setExpandedPayloadId] = useState<string | null>(null);
  const [autoSyncOnReconnect, setAutoSyncOnReconnect] = useState(true);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  // Initialize and subscribe to IndexedDB updates
  useEffect(() => {
    let isMounted = true;

    async function init() {
      await ensureInitialized();
      if (isMounted) {
        const loaded = await getAllSyncActions();
        setActions(loaded);
      }
    }

    init();

    const unsubscribe = subscribeToOfflineDb((updatedActions) => {
      if (isMounted) {
        setActions(updatedActions);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Auto-sync when connectivity or agent auth is restored if auto-sync is enabled
  useEffect(() => {
    if (isOnline && user && autoSyncOnReconnect) {
      const pending = actions.filter(a => a.status === 'pending' || a.status === 'failed');
      if (pending.length > 0 && !isSyncingAll) {
        void syncAllActions();
      }
    }
  }, [isOnline, user?.uid]);

  const pendingActions = actions.filter(a => a.status === 'pending' || a.status === 'failed');
  const syncedActions = actions.filter(a => a.status === 'synced');

  const displayedActions = actions.filter(a => {
    if (activeFilter === 'pending') return a.status === 'pending' || a.status === 'failed';
    if (activeFilter === 'synced') return a.status === 'synced';
    return true;
  });

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  // Sync a single pending action to Firestore Cloud
  const handleSyncSingle = async (action: PendingSyncAction) => {
    if (!isOnline) {
      showNotification('Cannot sync while offline. Reconnect or toggle online mode.');
      return;
    }
    if (!user) {
      showNotification('Please sign in with Google first to sync records to Firestore Cloud.');
      return;
    }

    try {
      await updateActionStatus(action.id, 'syncing');
      await syncActionToCloud(action, user.uid);
      await updateActionStatus(action.id, 'synced');
      setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      showNotification(`Synced "${action.title}" to live Firestore Cloud!`);
      if (onActionSynced) onActionSynced(action);
    } catch (err) {
      await updateActionStatus(action.id, 'failed', err instanceof Error ? err.message : 'Cloud sync error');
      showNotification(`Failed to sync action: ${action.title}`);
    }
  };

  // Sync all pending actions sequentially to Firestore Cloud
  const syncAllActions = async () => {
    if (!isOnline) {
      showNotification('Cannot sync while offline. Please connect to a network.');
      return;
    }
    if (!user) {
      showNotification('Please sign in with Google first to sync records to Firestore Cloud.');
      return;
    }

    const toSync = actions.filter(a => a.status === 'pending' || a.status === 'failed');
    if (toSync.length === 0) return;

    setIsSyncingAll(true);
    let successCount = 0;

    for (const action of toSync) {
      try {
        await updateActionStatus(action.id, 'syncing');
        await syncActionToCloud(action, user.uid);
        await updateActionStatus(action.id, 'synced');
        successCount += 1;
        if (onActionSynced) onActionSynced(action);
      } catch (err) {
        await updateActionStatus(action.id, 'failed', err instanceof Error ? err.message : 'Cloud write error');
      }
    }

    setIsSyncingAll(false);
    setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    if (successCount > 0) {
      showNotification(`Synced ${successCount} of ${toSync.length} records to Firestore Cloud!`);
    }
  };

  const handleDelete = async (id: string) => {
    await deleteSyncAction(id);
    showNotification('Action removed from IndexedDB queue');
  };

  const handleClearSynced = async () => {
    await clearSyncedActions();
    showNotification('Cleared synced items from local database');
  };

  const handleQuickAddSample = async (type: SyncActionType) => {
    if (type === 'LOG_YIELD') {
      await addSyncAction({
        type: 'LOG_YIELD',
        title: 'Quick Field Yield Intake',
        summary: '32 Bags Yellow Maize • Farmgate Scale #3',
        payload: {
          crop: 'Maize',
          bags: 32,
          quality: 'Grade A',
          timestamp: Date.now(),
          offlinePin: 'GPS: 7.1522, 3.3421'
        }
      });
      showNotification('Logged yield action to IndexedDB');
    } else if (type === 'RECORD_SOIL_SAMPLE') {
      await addSyncAction({
        type: 'RECORD_SOIL_SAMPLE',
        title: 'Rapid Soil Moisture Reading',
        summary: 'Moisture 42% (Field Capacity: Optimal) • Plot 4B',
        payload: {
          sensor: 'TDR-300',
          moisturePercent: 42,
          ph: 6.2,
          tempC: 28.4
        }
      });
      showNotification('Saved soil reading to IndexedDB');
    }
  };

  const getActionIcon = (type: SyncActionType) => {
    switch (type) {
      case 'REGISTER_FARMER':
        return <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'LOG_YIELD':
        return <Sprout className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case 'RECORD_SOIL_SAMPLE':
        return <TestTube className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
      case 'DISBURSE_INPUT_VOUCHER':
        return <Ticket className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
      case 'BOOK_COOP_ASSET':
        return <Tractor className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'POST_WARD_ALERT':
        return <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
      default:
        return <FileText className="w-4 h-4 text-slate-600 dark:text-slate-400" />;
    }
  };

  const formatTimestamp = (ts: number) => {
    const diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-6 transition-colors">
      {/* Visual Status Indicator & Connection Monitor */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-start sm:items-center space-x-3">
          {/* Animated beacon badge */}
          <div className="relative flex items-center justify-center">
            <div 
              className={`w-4 h-4 rounded-full transition-colors duration-500 ${
                isOnline ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <div 
              className={`absolute w-6 h-6 rounded-full animate-ping opacity-75 ${
                isOnline ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
          </div>

          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-base text-slate-900 dark:text-slate-100">
                {isOnline ? 'Online' : 'Offline'}
              </span>
              <span 
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                  isOnline 
                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400' 
                    : 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400'
                }`}
              >
                {isOnline ? 'Connected' : 'Offline'}
              </span>
            </div>
            
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2">
              <span>{isOnline ? '~28ms latency' : 'No signal'}</span>
              <span>•</span>
              <span>{pendingActions.length} queued</span>
              {lastSyncTime && (
                <>
                  <span>•</span>
                  <span>Last sync: {lastSyncTime}</span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Network Simulation Toggle & Master Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onToggleOnline}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-all ${
              isOnline
                ? 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-sm'
            }`}
            title="Toggle connection to test offline caching or reconnecting"
          >
            {isOnline ? (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-500" />
                Go Offline
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5 text-white" />
                Go Online
              </>
            )}
          </button>

          <button
            onClick={user ? syncAllActions : signInWithGoogle}
            disabled={!isOnline || (Boolean(user) && pendingActions.length === 0) || isSyncingAll || isSigningIn}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              !isOnline || (Boolean(user) && pendingActions.length === 0) || isSyncingAll
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed border border-transparent'
                : user
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20'
                : 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm'
            }`}
          >
            {user ? (
              <>
                <CloudUpload className={`w-3.5 h-3.5 ${isSyncingAll ? 'animate-bounce' : ''}`} />
                <span>{isSyncingAll ? 'Syncing...' : `Sync to Cloud (${pendingActions.length})`}</span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5" />
                <span>{isSigningIn ? 'Signing in...' : 'Sign In to Cloud Sync'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!user && pendingActions.length > 0 && (
        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            <strong>Local Queue Ready:</strong> {pendingActions.length} field records are safely saved in IndexedDB. Sign in with your Google agent account to sync them to Firestore Cloud.
          </span>
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={isSigningIn}
            className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      )}

      {/* Notification Banner */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-3 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/80 rounded-xl text-xs text-indigo-700 dark:text-indigo-300 flex items-center justify-between"
          >
            <span className="flex items-center">
              <Zap className="w-3.5 h-3.5 mr-2 text-indigo-500" />
              {notification}
            </span>
            <button 
              onClick={() => setNotification(null)}
              className="text-indigo-400 hover:text-indigo-600 font-bold ml-2 text-xs"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status Bar Controls & Engine Details */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          <button
            onClick={() => setActiveFilter('pending')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
              activeFilter === 'pending'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Pending ({pendingActions.length})
          </button>
          <button
            onClick={() => setActiveFilter('synced')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
              activeFilter === 'synced'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Synced ({syncedActions.length})
          </button>
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
              activeFilter === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            All ({actions.length})
          </button>
        </div>

        <div className="flex items-center space-x-3 text-slate-500 dark:text-slate-400">
          <label className="flex items-center space-x-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoSyncOnReconnect}
              onChange={e => setAutoSyncOnReconnect(e.target.checked)}
              className="rounded text-indigo-600 focus:ring-indigo-500 dark:bg-slate-800 dark:border-slate-700"
            />
            <span className="text-[11px]">Auto-sync</span>
          </label>

          {syncedActions.length > 0 && (
            <button
              onClick={handleClearSynced}
              className="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 underline flex items-center gap-1"
            >
              Clear Synced
            </button>
          )}

          <button
            onClick={resetWithSampleData}
            className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            title="Reload realistic pending items into IndexedDB"
          >
            <RefreshCw className="w-3 h-3" />
            Seed Samples
          </button>
        </div>
      </div>

      {/* Action List Section */}
      <div className="space-y-3">
        {displayedActions.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
            <Database className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {activeFilter === 'pending' 
                ? 'All actions synchronized.' 
                : 'No actions found.'}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Offline actions automatically queue in IndexedDB.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <button
                onClick={() => handleQuickAddSample('LOG_YIELD')}
                className="px-3 py-1.5 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg transition-colors"
              >
                + Add Yield
              </button>
              <button
                onClick={() => handleQuickAddSample('RECORD_SOIL_SAMPLE')}
                className="px-3 py-1.5 text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg transition-colors"
              >
                + Add Soil
              </button>
            </div>
          </div>
        ) : (
          displayedActions.map((action) => {
            const isExpanded = expandedPayloadId === action.id;
            const isPending = action.status === 'pending';
            const isSyncing = action.status === 'syncing';
            const isSynced = action.status === 'synced';
            const isFailed = action.status === 'failed';

            return (
              <motion.div
                key={action.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`p-4 rounded-2xl border transition-all ${
                  isSynced
                    ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    : isFailed
                    ? 'bg-red-50/60 dark:bg-red-950/20 border-red-200 dark:border-red-800/60'
                    : 'bg-white dark:bg-slate-850 border-amber-200/80 dark:border-amber-800/60 shadow-sm'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start space-x-3">
                    <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                      {getActionIcon(action.type)}
                    </div>

                    <div>
                      <div className="flex items-center space-x-2">
                        <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                          {action.title}
                        </h4>
                        
                        {/* Status tag */}
                        {isPending && (
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 rounded-full flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            Pending
                          </span>
                        )}
                        {isSyncing && (
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 rounded-full flex items-center gap-1 animate-pulse">
                            <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                            Syncing...
                          </span>
                        )}
                        {isSynced && (
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 rounded-full flex items-center gap-1">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            Synced
                          </span>
                        )}
                        {isFailed && (
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-400 rounded-full flex items-center gap-1">
                            <AlertCircle className="w-2.5 h-2.5" />
                            Retry
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {action.summary}
                      </p>

                      {action.payload?.gps?.formatted && (
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                            <span>📍</span>
                            <span>{action.payload.gps.formatted}</span>
                          </span>
                          {action.payload.gps.logisticsTier && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                              {action.payload.gps.logisticsTier} • {action.payload.gps.distanceToHubKm}km to {action.payload.gps.nearestHub?.split('(')[0]}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                        <span className="flex items-center gap-1">
                          <Database className="w-3 h-3 text-indigo-400" />
                          IndexedDB
                        </span>
                        <span>•</span>
                        <span>{formatTimestamp(action.timestamp)}</span>
                        {action.syncedAt && (
                          <>
                            <span>•</span>
                            <span className="text-emerald-600 dark:text-emerald-400">
                              Synced {new Date(action.syncedAt).toLocaleTimeString()}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center space-x-2 self-end sm:self-center">
                    <button
                      onClick={() => setExpandedPayloadId(isExpanded ? null : action.id)}
                      className="px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1"
                      title="Inspect JSON payload stored in IndexedDB"
                    >
                      {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      Payload
                    </button>

                    {(isPending || isFailed) && (
                      <button
                        onClick={() => handleSyncSingle(action)}
                        disabled={!isOnline || isSyncing}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all ${
                          !isOnline || isSyncing
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                        }`}
                      >
                        <CloudUpload className="w-3 h-3" />
                        Sync
                      </button>
                    )}

                    <button
                      onClick={() => handleDelete(action.id)}
                      className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Delete action from local database"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Expandable JSON Payload Drawer */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden mt-3 pt-3 border-t border-slate-100 dark:border-slate-800"
                    >
                      <div className="bg-slate-900 text-slate-200 text-xs font-mono p-3 rounded-xl overflow-x-auto">
                        <div className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                          <span>IndexedDB Object Record ({action.id})</span>
                          <span className="text-emerald-400">STORED IN BROWSER STORAGE</span>
                        </div>
                        <pre>{JSON.stringify(action.payload, null, 2)}</pre>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })
        )}
      </div>

      {/* IndexedDB Architecture Info Badge */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center space-x-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>Offline Guarantee: IndexedDB records persist across browser reloads & app restarts.</span>
        </div>
        <div className="flex items-center space-x-3 text-[11px]">
          <span>DB: <strong className="text-slate-700 dark:text-slate-300 font-mono">agripulse_offline_db (v1)</strong></span>
          <span>•</span>
          <span>Store: <strong className="text-slate-700 dark:text-slate-300 font-mono">pending_sync_actions</strong></span>
        </div>
      </div>
    </div>
  );
}
