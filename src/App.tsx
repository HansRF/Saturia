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
import { AuthPages } from './pages/AuthPages.tsx';
import { LandingPage, type AuthRouteMode } from './pages/LandingPage.tsx';
import { OnboardingPage } from './pages/OnboardingPage.tsx';
import { AdminPanelPage } from './pages/dashboard/AdminPanelPage.tsx';
import { AnalyticsModule } from './pages/dashboard/AnalyticsModule.tsx';
import { BusinessModule } from './pages/dashboard/BusinessModule.tsx';
import { CommunityModule } from './pages/dashboard/CommunityModule.tsx';
import { DashboardOverview } from './pages/dashboard/DashboardOverview.tsx';
import { FinanceModule } from './pages/dashboard/FinanceModule.tsx';
import { InventoryModule } from './pages/dashboard/InventoryModule.tsx';
import { MarketplaceModule } from './pages/dashboard/MarketplaceModule.tsx';
import { ProductivityModule } from './pages/dashboard/ProductivityModule.tsx';
import { WorkspaceSettingsModule } from './pages/dashboard/WorkspaceSettingsModule.tsx';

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
  if (section === 'business') return ws.type === 'business' || ws.type === 'organization';
  if (section === 'inventory') return ws.type === 'business';
  if (section === 'finance') return ws.type !== 'community';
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

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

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
        const targetId = preferredWorkspaceId ?? prevId;
        if (targetId && me.workspaces.some((w) => w.id === targetId)) {
          return targetId;
        }
        return me.workspaces[0]?.id ?? null;
      });

      await loadNotifications();
      return me;
    },
    [loadNotifications],
  );

  // Restore cookie session on initial load if Remember Me is active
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
          setActiveWorkspaceId(me.workspaces[0].id);
          setActiveSection(getDefaultSectionForWorkspace(me.workspaces[0], me.user));
        }
        await loadNotifications();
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
      // Right after registration, AuthPages calls onAuthSuccess then immediately switches to 'verify'
      if (authMode === 'register' && !authedUser.emailVerified) {
        return;
      }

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
      <div className="min-h-screen bg-[#FAF9FF] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-[#EDE9FE] border-t-[#6D28D9]" />
          <p className="text-xs font-semibold text-[#77748A]">Memuat Ekosistem SATURIA...</p>
        </div>
      </div>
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
        currentUser={user}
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
        {safeSection === 'marketplace' && (
          <MarketplaceModule user={user} workspace={activeWorkspace} searchQuery={searchQuery} />
        )}
        {safeSection === 'community' && <CommunityModule workspace={activeWorkspace} />}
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
