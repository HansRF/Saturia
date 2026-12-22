/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, setAuthToken } from './lib/api.ts';
import type {
  AuthUser,
  NotificationItem,
  SubscriptionPlan,
  UserProfile,
  WorkspaceSummary,
} from './types/saturia.ts';
import { AppShell, type AppSection } from './components/AppShell.tsx';
import { SaturiaLogo } from './components/SaturiaLogo.tsx';
import { AuthPages } from './pages/AuthPages.tsx';
import { LandingPage, type AuthRouteMode } from './pages/LandingPage.tsx';
import { OnboardingPage } from './pages/OnboardingPage.tsx';
import { AdminPanelPage } from './pages/dashboard/AdminPanelPage.tsx';
import { AnalyticsModule } from './pages/dashboard/AnalyticsModule.tsx';
import { BusinessModule } from './pages/dashboard/BusinessModule.tsx';
import { DashboardOverview } from './pages/dashboard/DashboardOverview.tsx';
import { FinanceModule } from './pages/dashboard/FinanceModule.tsx';
import { InventoryModule } from './pages/dashboard/InventoryModule.tsx';
import { ProductivityModule } from './pages/dashboard/ProductivityModule.tsx';
import { WorkspaceSettingsModule } from './pages/dashboard/WorkspaceSettingsModule.tsx';
import { getTierMeta } from './lib/tiers.ts';

type AppView = 'landing' | 'auth' | 'onboarding' | 'app';

interface MeResponse {
  user: AuthUser;
  profile: UserProfile | null;
  workspaces: WorkspaceSummary[];
  unreadNotifications: number;
}

function getDefaultSectionForWorkspace(ws: WorkspaceSummary, user: AuthUser): AppSection {
  if (user.platformRole === 'super_admin' && ws.name === 'Platform Operations') {
    return 'admin';
  }
  return 'overview';
}

function isSectionVisibleForWorkspace(section: AppSection, ws: WorkspaceSummary, user: AuthUser): boolean {
  if (section === 'admin') return user.platformRole === 'super_admin';
  if (section === 'settings') {
    const plan = ws.ownerId === user.id ? user.plan : (ws.ownerPlan ?? user.plan);
    return getTierMeta(plan).teamManagement;
  }
  if (section === 'business') return ws.type === 'business' || ws.type === 'organization';
  if (section === 'inventory') return ws.type === 'business';
  return true;
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [view, setView] = useState<AppView>('landing');
  const [authMode, setAuthMode] = useState<AuthRouteMode>('login');
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | undefined>(undefined);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const ACTIVE_WORKSPACE_KEY = 'saturia-active-workspace';
  const ACTIVE_SECTION_KEY = 'saturia-active-section';

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    window.localStorage.setItem(ACTIVE_SECTION_KEY, activeSection);
  }, [activeSection]);
  useEffect(() => {
    if (activeWorkspaceId) {
      window.localStorage.setItem(ACTIVE_WORKSPACE_KEY, activeWorkspaceId);
    }
  }, [activeWorkspaceId]);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await apiFetch<{ notifications: NotificationItem[] }>('/api/notifications');
      setNotifications(res.notifications);
      setUnreadCount(res.notifications.filter((n) => !n.read).length);
    } catch {
      // Ignore if signed out
    }
  }, []);

  const refreshContext = useCallback(
    async (preferredWorkspaceId?: string) => {
      const me = await apiFetch<MeResponse>('/api/auth/me');
      setUser(me.user);
      setProfile(me.profile);
      setWorkspaces(me.workspaces);
      setUnreadCount(me.unreadNotifications);

      setActiveWorkspaceId((prevId) => {
        const targetId = preferredWorkspaceId ?? prevId ?? window.localStorage.getItem(ACTIVE_WORKSPACE_KEY);
        if (targetId && me.workspaces.some((w) => w.id === targetId)) {
          return targetId;
        }
        return me.workspaces[0]?.id ?? null;
      });

      void loadNotifications();
      return me;
    },
    [loadNotifications],
  );

  // Restore the browser session from the HttpOnly cookie on refresh.
  useEffect(() => {
    let active = true;
    apiFetch<MeResponse>('/api/auth/me')
      .then(async (me) => {
        if (!active) return;
        setUser(me.user);
        setProfile(me.profile);
        setWorkspaces(me.workspaces);
        setUnreadCount(me.unreadNotifications);

        if (me.workspaces.length > 0) {
          const savedWorkspaceId = window.localStorage.getItem(ACTIVE_WORKSPACE_KEY);
          const workspace =
            me.workspaces.find((item) => item.id === savedWorkspaceId) ??
            me.workspaces[0];
          setActiveWorkspaceId(workspace.id);
          const savedSection = window.localStorage.getItem(ACTIVE_SECTION_KEY) as AppSection | null;
          setActiveSection(
            savedSection && isSectionVisibleForWorkspace(savedSection, workspace, me.user)
              ? savedSection
              : getDefaultSectionForWorkspace(workspace, me.user),
          );
          setView('app');
        } else if (!me.user.onboardingCompleted && me.user.platformRole !== 'super_admin') {
          setView('onboarding');
        } else if (me.user.platformRole === 'super_admin') {
          setActiveSection('admin');
          setView('app');
        }
        void loadNotifications();
      })
      .catch(() => {
        // No active cookie session; remain on landing page
      })
      .finally(() => {
        if (active) setBooting(false);
      });
    return () => {
      active = false;
    };
  }, [loadNotifications]);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    const syncSession = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        await refreshContext(activeWorkspaceId ?? undefined);
      } catch {
        if (!cancelled) return;
      }
    };

    const intervalId = window.setInterval(syncSession, 30000);
    window.addEventListener('focus', syncSession);
    document.addEventListener('visibilitychange', syncSession);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncSession);
      document.removeEventListener('visibilitychange', syncSession);
    };
  }, [user, activeWorkspaceId, refreshContext]);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null;

  const handleNavigateAuth = (mode: AuthRouteMode, plan?: SubscriptionPlan) => {
    setAuthMode(mode);
    setSelectedPlan(plan);
    setView('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEnterApp = () => {
    if (!user) {
      handleNavigateAuth('login');
      return;
    }
    if (!user.onboardingCompleted && workspaces.length === 0 && user.platformRole !== 'super_admin') {
      setView('onboarding');
      return;
    }
    setView('app');
  };

  const handleAuthSuccess = async (authedUser: AuthUser) => {
    setUser(authedUser);

    try {
      const me = await refreshContext();

      if (!me.user.onboardingCompleted && me.workspaces.length === 0 && me.user.platformRole !== 'super_admin') {
        setView('onboarding');
        return;
      }

      if (me.workspaces.length > 0) {
        const firstWs = me.workspaces[0];
        setActiveWorkspaceId(firstWs.id);
        setActiveSection(getDefaultSectionForWorkspace(firstWs, me.user));
      } else if (me.user.platformRole === 'super_admin') {
        setActiveSection('admin');
      }
      setView('app');
    } catch {
      if (authMode !== 'register') {
        setView('onboarding');
      }
    }
  };

  const handleOnboardingComplete = async (ws: WorkspaceSummary) => {
    await refreshContext(ws.id);
    setActiveWorkspaceId(ws.id);
    setActiveSection('overview');
    setView('app');
  };

  const handleSelectWorkspace = (ws: WorkspaceSummary) => {
    setActiveWorkspaceId(ws.id);
    window.localStorage.setItem(ACTIVE_WORKSPACE_KEY, ws.id);
    setSearchQuery('');
    if (!isSectionVisibleForWorkspace(activeSection, ws, user!)) {
      setActiveSection('overview');
    }
  };

  const handleCreateWorkspace = async (ws: WorkspaceSummary) => {
    await refreshContext(ws.id);
    setActiveWorkspaceId(ws.id);
    setActiveSection('overview');
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed with local cleanup regardless
    }
    setAuthToken(null);
    setUser(null);
    setProfile(null);
    setWorkspaces([]);
    setActiveWorkspaceId(null);
    setNotifications([]);
    setUnreadCount(0);
    setSearchQuery('');
    setView('landing');
  };

  if (booting) {
    return (
      <main
        role="status"
        aria-live="polite"
        aria-busy="true"
        aria-label="Memuat aplikasi SATURIA"
        className="relative grid min-h-screen place-items-center overflow-hidden bg-[#FAF9FF] px-4"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(ellipse at 18% 28%, rgba(221, 214, 254, 0.55), transparent 38%), radial-gradient(ellipse at 82% 72%, rgba(254, 215, 170, 0.5), transparent 38%)',
          }}
        />
        <div className="relative w-full max-w-sm rounded-3xl border border-white bg-white p-9 text-center shadow-xl shadow-[#3B0764]/10">
          <div className="relative mx-auto mb-7 grid h-24 w-24 place-items-center">
            <div className="absolute inset-0 rounded-full border-[3px] border-[#EDE9FE] border-t-[#F97316] border-r-[#6D28D9] animate-spin motion-reduce:animate-none" />
            <div className="absolute inset-2 rounded-full border border-[#DDD6FE]" />
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#3B0764] shadow-lg shadow-[#3B0764]/20">
              <SaturiaLogo size={38} showWordmark={false} light />
            </div>
            <span className="absolute right-0 top-3 h-3 w-3 rounded-full bg-[#F97316] shadow-[0_0_16px_4px_rgba(249,115,22,0.35)] animate-bounce motion-reduce:animate-none" />
          </div>
          <SaturiaLogo size={24} />
          <p className="mt-4 text-sm font-semibold text-[#3B0764]">Menyinkronkan workspace Anda</p>
          <p className="mt-1 text-xs text-[#77748A]">Sebentar, SATURIA sedang menyiapkan semuanya.</p>
          <div aria-hidden="true" className="mt-6 flex justify-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#6D28D9] animate-bounce motion-reduce:animate-none" />
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6] animate-bounce motion-reduce:animate-none"
              style={{ animationDelay: '120ms' }}
            />
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#F97316] animate-bounce motion-reduce:animate-none"
              style={{ animationDelay: '240ms' }}
            />
          </div>
        </div>
      </main>
    );
  }

  if (view === 'landing') {
    return (
      <LandingPage
        isAuthenticated={Boolean(user)}
        onNavigateAuth={handleNavigateAuth}
        onEnterApp={handleEnterApp}
      />
    );
  }

  if (view === 'auth') {
    return (
      <AuthPages
        mode={authMode}
        initialPlan={selectedPlan}
        onChangeMode={setAuthMode}
        onBackHome={() => setView('landing')}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  if (view === 'onboarding' && user) {
    return (
      <OnboardingPage
        user={user}
        onComplete={handleOnboardingComplete}
        onLogout={handleLogout}
      />
    );
  }

  if (view === 'app' && user && activeWorkspace) {
    const safeSection = isSectionVisibleForWorkspace(activeSection, activeWorkspace, user)
      ? activeSection
      : 'overview';

    return (
      <AppShell
        user={user}
        profile={profile}
        workspaces={workspaces}
        activeWorkspace={activeWorkspace}
        activeSection={safeSection}
        notifications={notifications}
        unreadCount={unreadCount}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectWorkspace={handleSelectWorkspace}
        onSelectSection={setActiveSection}
        onCreateWorkspace={handleCreateWorkspace}
        onRefreshNotifications={loadNotifications}
        onProfileUpdated={(updatedUser, updatedProfile) => {
          setUser(updatedUser);
          setProfile(updatedProfile);
        }}
        onBackToLanding={() => setView('landing')}
        onLogout={handleLogout}
      >
        {safeSection === 'overview' && (
          <DashboardOverview user={user} workspace={activeWorkspace} onNavigate={setActiveSection} />
        )}
        {safeSection === 'productivity' && (
          <ProductivityModule workspace={activeWorkspace} searchQuery={searchQuery} />
        )}
        {safeSection === 'business' && (
          <BusinessModule workspace={activeWorkspace} searchQuery={searchQuery} />
        )}
        {safeSection === 'inventory' && (
          <InventoryModule workspace={activeWorkspace} searchQuery={searchQuery} />
        )}
        {safeSection === 'finance' && (
          <FinanceModule workspace={activeWorkspace} searchQuery={searchQuery} />
        )}
        {safeSection === 'analytics' && (
          <AnalyticsModule
            workspace={activeWorkspace}
            userPlan={user.plan}
            onUserUpdated={(updatedUser, updatedProfile) => {
              setUser(updatedUser);
              setProfile(updatedProfile);
            }}
          />
        )}
        {safeSection === 'settings' && (
          <WorkspaceSettingsModule
            workspace={activeWorkspace}
            onWorkspaceUpdated={() => {
              refreshContext(activeWorkspace.id);
            }}
          />
        )}
        {safeSection === 'admin' && user.platformRole === 'super_admin' && <AdminPanelPage />}
      </AppShell>
    );
  }

  if (view === 'app' && user && user.platformRole === 'super_admin' && !activeWorkspace) {
    return (
      <div className="min-h-screen bg-[#FAF9FF] p-4 sm:p-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex items-center justify-between border-b border-[#EDE9FE] pb-4">
            <h1 className="font-display text-xl font-bold text-[#171329]">Super Admin SATURIA</h1>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#DC2626]"
            >
              Keluar
            </button>
          </div>
          <AdminPanelPage />
        </div>
      </div>
    );
  }

  return (
    <LandingPage
      isAuthenticated={Boolean(user)}
      onNavigateAuth={handleNavigateAuth}
      onEnterApp={handleEnterApp}
    />
  );
}
