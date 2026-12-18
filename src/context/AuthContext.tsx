import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import { FarmingClusterId, UserRole } from '../types';

export interface AgentProfile {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  role: UserRole;
  assignedZone: FarmingClusterId;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  field_agent: 'Field Agent',
  coop_manager: 'Co-op Manager',
  credit_officer: 'Credit Officer',
  admin: 'Co-op Admin',
};

interface AuthContextValue {
  user: User | null;
  agentProfile: AgentProfile | null;
  activeRole: UserRole;
  teamMembers: AgentProfile[];
  authReady: boolean;
  isSigningIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutAgent: () => Promise<void>;
  updateAssignedZone: (zone: FarmingClusterId) => Promise<void>;
  setAdminViewRole: (role: UserRole) => void;
  refreshTeamMembers: () => Promise<void>;
  updateTeamMemberRole: (targetUid: string, role: UserRole) => Promise<void>;
  clearAuthError: () => void;
}

const BOOTSTRAPPED_ADMIN_EMAIL = 'offthestreestsyorkpa@gmail.com';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function clampStr(val: string | null | undefined, max: number, fallback: string): string {
  const cleaned = (val || '').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, max);
}

export function normalizeRole(raw: unknown): UserRole {
  if (raw === 'admin') return 'admin';
  if (raw === 'coop_manager') return 'coop_manager';
  if (raw === 'credit_officer') return 'credit_officer';
  return 'field_agent';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [agentProfile, setAgentProfile] = useState<AgentProfile | null>(null);
  const [adminViewRole, setAdminViewRoleState] = useState<UserRole | null>(null);
  const [teamMembers, setTeamMembers] = useState<AgentProfile[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const ensureAgentProfile = useCallback(async (firebaseUser: User) => {
    const profilePath = `users/${firebaseUser.uid}`;
    const userRef = doc(db, 'users', firebaseUser.uid);

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data();
        const role = normalizeRole(data.role);
        setAgentProfile({
          uid: firebaseUser.uid,
          displayName: String(data.displayName || firebaseUser.displayName || 'Field Agent'),
          email: String(data.email || firebaseUser.email || ''),
          photoUrl: data.photoUrl ? String(data.photoUrl) : undefined,
          role,
          assignedZone: (data.assignedZone as FarmingClusterId) || 'south_west',
        });
        return;
      }

      const email = clampStr(firebaseUser.email, 160, 'agent@agripulse.ng');
      const role: UserRole =
        email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && firebaseUser.emailVerified
          ? 'admin'
          : 'field_agent';
      const displayName = clampStr(firebaseUser.displayName, 100, email.split('@')[0] || 'Field Agent');
      const photoUrl = firebaseUser.photoURL ? clampStr(firebaseUser.photoURL, 500, '') : '';

      const payload: Record<string, unknown> = {
        uid: firebaseUser.uid,
        displayName,
        email,
        role,
        assignedZone: 'south_west',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoUrl) {
        payload.photoUrl = photoUrl;
      }

      await setDoc(userRef, payload);

      setAgentProfile({
        uid: firebaseUser.uid,
        displayName,
        email,
        photoUrl: photoUrl || undefined,
        role,
        assignedZone: 'south_west',
      });
    } catch (err) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setAgentProfile({
          uid: firebaseUser.uid,
          displayName: clampStr(firebaseUser.displayName, 100, 'Field Agent'),
          email: clampStr(firebaseUser.email, 160, ''),
          photoUrl: firebaseUser.photoURL || undefined,
          role:
            firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && firebaseUser.emailVerified
              ? 'admin'
              : 'field_agent',
          assignedZone: 'south_west',
        });
        return;
      }
      handleFirestoreError(err, OperationType.WRITE, profilePath);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAdminViewRoleState(null);
      if (nextUser) {
        try {
          await ensureAgentProfile(nextUser);
        } catch (err) {
          console.error('Agent profile load warning:', err);
        }
      } else {
        setAgentProfile(null);
        setTeamMembers([]);
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, [ensureAgentProfile]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Sign-in popup was closed before completing login.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup was blocked by your browser. Please allow popups for this site and retry.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('No network connection for Google sign-in. Offline local mode remains active.');
      } else {
        setAuthError(err?.message || 'Unable to sign in with Google.');
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutAgent = useCallback(async () => {
    setAuthError(null);
    setAdminViewRoleState(null);
    await signOut(auth);
  }, []);

  const updateAssignedZone = useCallback(
    async (zone: FarmingClusterId) => {
      if (!user) return;
      const profilePath = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          assignedZone: zone,
          updatedAt: serverTimestamp(),
        });
        setAgentProfile((prev) => (prev ? { ...prev, assignedZone: zone } : prev));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, profilePath);
      }
    },
    [user]
  );

  const refreshTeamMembers = useCallback(async () => {
    if (!user || agentProfile?.role !== 'admin') return;
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(50)));
      const members: AgentProfile[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          uid: docSnap.id,
          displayName: String(d.displayName || 'Co-op Staff'),
          email: String(d.email || ''),
          photoUrl: d.photoUrl ? String(d.photoUrl) : undefined,
          role: normalizeRole(d.role),
          assignedZone: (d.assignedZone as FarmingClusterId) || 'south_west',
        };
      });
      setTeamMembers(members);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
  }, [user, agentProfile?.role]);

  const updateTeamMemberRole = useCallback(
    async (targetUid: string, role: UserRole) => {
      if (!user || agentProfile?.role !== 'admin') return;
      const path = `users/${targetUid}`;
      try {
        await updateDoc(doc(db, 'users', targetUid), {
          role,
          updatedAt: serverTimestamp(),
        });
        setTeamMembers((prev) =>
          prev.map((m) => (m.uid === targetUid ? { ...m, role } : m))
        );
        if (targetUid === user.uid) {
          setAgentProfile((prev) => (prev ? { ...prev, role } : prev));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user, agentProfile?.role]
  );

  const setAdminViewRole = useCallback(
    (role: UserRole) => {
      if (agentProfile?.role === 'admin') {
        setAdminViewRoleState(role === 'admin' ? null : role);
      }
    },
    [agentProfile?.role]
  );

  const activeRole: UserRole =
    agentProfile?.role === 'admin' && adminViewRole
      ? adminViewRole
      : agentProfile?.role || 'field_agent';

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        agentProfile,
        activeRole,
        teamMembers,
        authReady,
        isSigningIn,
        authError,
        signInWithGoogle,
        signOutAgent,
        updateAssignedZone,
        setAdminViewRole,
        refreshTeamMembers,
        updateTeamMemberRole,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
