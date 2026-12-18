import React, { useState } from 'react';
import { LogIn, LogOut, ShieldCheck, Users } from 'lucide-react';
import { ROLE_LABELS, useAuth } from '../context/AuthContext';
import { UserRole } from '../types';

export function SidebarAuthCard() {
  const {
    user,
    agentProfile,
    activeRole,
    teamMembers,
    authReady,
    isSigningIn,
    authError,
    signInWithGoogle,
    signOutAgent,
    setAdminViewRole,
    refreshTeamMembers,
    updateTeamMemberRole,
    clearAuthError,
  } = useAuth();

  const [showTeamPanel, setShowTeamPanel] = useState(false);

  const isTrueAdmin = agentProfile?.role === 'admin';

  const handleToggleTeamPanel = async () => {
    const next = !showTeamPanel;
    setShowTeamPanel(next);
    if (next) {
      await refreshTeamMembers();
    }
  };

  return (
    <div className="fun-surface bg-white dark:bg-slate-800/90 border border-stone-200 dark:border-slate-700 rounded-2xl p-3.5 space-y-2.5">
      {!authReady ? (
        <p className="text-[11px] text-stone-500 dark:text-slate-400">Checking co-op session...</p>
      ) : user ? (
        <>
          <div className="flex items-center gap-2.5">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={agentProfile?.displayName || 'Staff avatar'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full border border-emerald-500/40 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0">
                {(agentProfile?.displayName || user.email || 'A').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-stone-950 dark:text-white truncate">
                {agentProfile?.displayName || user.displayName || 'Co-op Staff'}
              </p>
              <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1 truncate">
                <ShieldCheck className="w-3 h-3 shrink-0" />
                <span>{ROLE_LABELS[activeRole]}</span>
              </p>
            </div>
          </div>

          {isTrueAdmin && (
            <div className="pt-1 space-y-1.5">
              <label className="block text-[10px] font-semibold text-stone-500 dark:text-slate-400">
                Workspace Role View
                <select
                  value={activeRole}
                  onChange={(e) => setAdminViewRole(e.target.value as UserRole)}
                  className="mt-1 w-full px-2 py-1 rounded-lg border border-stone-200 dark:border-slate-700 bg-[#FAF9F6] dark:bg-slate-900 text-[11px] font-semibold text-stone-800 dark:text-slate-200"
                >
                  <option value="admin">Co-op Admin (Full Access)</option>
                  <option value="field_agent">Field Agent View</option>
                  <option value="coop_manager">Co-op Manager View</option>
                  <option value="credit_officer">Credit Officer View</option>
                </select>
              </label>

              <button
                type="button"
                onClick={handleToggleTeamPanel}
                className="w-full py-1.5 px-2.5 rounded-lg border border-stone-200 dark:border-slate-700 text-[11px] font-semibold text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-700/60 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Users className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                <span>{showTeamPanel ? 'Hide Staff Roles' : 'Assign Team Roles'}</span>
              </button>

              {showTeamPanel && (
                <div className="p-2 rounded-xl bg-[#FAF9F6] dark:bg-slate-900 border border-stone-200 dark:border-slate-700 max-h-40 overflow-y-auto space-y-2">
                  {teamMembers.length === 0 ? (
                    <p className="text-[10px] text-stone-500 dark:text-slate-400">Loading co-op staff...</p>
                  ) : (
                    teamMembers.map((member) => (
                      <div key={member.uid} className="space-y-1 border-b border-stone-200 dark:border-slate-800 last:border-b-0 pb-1.5 last:pb-0">
                        <p className="text-[10px] font-semibold text-stone-900 dark:text-slate-100 truncate">
                          {member.displayName}
                        </p>
                        <select
                          value={member.role}
                          onChange={(e) => updateTeamMemberRole(member.uid, e.target.value as UserRole)}
                          className="w-full px-1.5 py-1 rounded border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[10px] text-stone-800 dark:text-slate-200"
                        >
                          <option value="field_agent">Field Agent</option>
                          <option value="coop_manager">Co-op Manager</option>
                          <option value="credit_officer">Credit Officer</option>
                          <option value="admin">Co-op Admin</option>
                        </select>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={signOutAgent}
            className="w-full py-1.5 px-3 rounded-xl border border-stone-200 dark:border-slate-700 text-[11px] font-semibold text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-700/70 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3 h-3" />
            <span>Sign Out</span>
          </button>
        </>
      ) : (
        <>
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-stone-950 dark:text-white">Co-op Staff Cloud Login</p>
            <p className="text-[11px] text-stone-500 dark:text-slate-400 leading-snug">
              Sign in as a Field Agent, Co-op Manager, or Credit Officer to share one live registry &amp; ledger.
            </p>
          </div>
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={isSigningIn}
            className="fun-btn w-full py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        </>
      )}

      {authError && (
        <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[10px] text-rose-800 dark:text-rose-300 flex items-start justify-between gap-1.5">
          <span>{authError}</span>
          <button type="button" onClick={clearAuthError} className="font-bold shrink-0">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
