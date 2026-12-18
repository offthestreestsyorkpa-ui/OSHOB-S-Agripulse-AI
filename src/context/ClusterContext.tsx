import React, { createContext, useContext, useState, useEffect } from 'react';
import { FarmingCluster, FarmingClusterId } from '../types';
import { NIGERIA_FARMING_CLUSTERS, NATIONAL_CLUSTER_SUMMARY, getClusterById } from '../data/nigeriaClusters';

interface ClusterContextType {
  selectedClusterId: FarmingClusterId;
  selectedCluster: FarmingCluster;
  clusters: FarmingCluster[];
  nationalSummary: FarmingCluster;
  setClusterId: (id: FarmingClusterId) => void;
}

const ClusterContext = createContext<ClusterContextType | undefined>(undefined);

const CLUSTER_STORAGE_KEY = 'agripulse_active_cluster';

export function ClusterProvider({ children }: { children: React.ReactNode }) {
  const [selectedClusterId, setSelectedClusterId] = useState<FarmingClusterId>(() => {
    try {
      const saved = localStorage.getItem(CLUSTER_STORAGE_KEY);
      if (saved && (saved === 'all_nigeria' || NIGERIA_FARMING_CLUSTERS.some(c => c.id === saved))) {
        return saved as FarmingClusterId;
      }
    } catch {
      // localStorage may fail in some sandboxes
    }
    return 'all_nigeria';
  });

  const selectedCluster = getClusterById(selectedClusterId);

  const setClusterId = (id: FarmingClusterId) => {
    setSelectedClusterId(id);
    try {
      localStorage.setItem(CLUSTER_STORAGE_KEY, id);
    } catch {
      // ignore
    }
  };

  return (
    <ClusterContext.Provider
      value={{
        selectedClusterId,
        selectedCluster,
        clusters: NIGERIA_FARMING_CLUSTERS,
        nationalSummary: NATIONAL_CLUSTER_SUMMARY,
        setClusterId,
      }}
    >
      {children}
    </ClusterContext.Provider>
  );
}

export function useCluster() {
  const context = useContext(ClusterContext);
  if (!context) {
    throw new Error('useCluster must be used within a ClusterProvider');
  }
  return context;
}
