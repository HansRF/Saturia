import { useEffect, useState, type ReactNode } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Globe,
  Home,
  Layers,
  LogOut,
  Menu,
  Moon,
  Package,
  Plus,
  Search,
  Settings,
  Shield,
  Store,
  Sun,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { FEATURE_TIERS, getTierMeta } from '../lib/tiers.ts';
import type {
  AuthUser,
  NotificationItem,
  UserProfile,
  WorkspaceSummary,
  WorkspaceType,
} from '../types/saturia.ts';
import { ChatWidget } from './ChatWidget.tsx';
import { ModalDialog } from './MotionPrimitives.tsx';
import { SaturiaLogo } from './SaturiaLogo.tsx';

export type AppSection =
  | 'overview'
  | 'productivity'
  | 'business'
  | 'inventory'
  | 'finance'
  | 'analytics'
  | 'settings'
  | 'admin';

interface AppShellProps {
  user: AuthUser;
  profile: UserProfile | null;
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary;
  activeSection: AppSection;
  notifications: NotificationItem[];
  unreadCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectWorkspace: (ws: WorkspaceSummary) => void;
  onSelectSection: (section: AppSection) => void;
  onCreateWorkspace: (ws: WorkspaceSummary) => void;
  onRefreshNotifications: () => void;
  onProfileUpdated: (user: AuthUser, profile: UserProfile) => void;
  onBackToLanding: () => void;
  onLogout: () => void;
  children: ReactNode;
}

const WORKSPACE_TYPE_LABELS: Record<WorkspaceType, string> = {
  personal: 'Personal',
  business: 'Bisnis',
  organization: 'Organisasi',
  community: 'Komunitas',
};

const ROLE_LABELS: Record<string, string> = {
  owner: 'Pemilik',
  admin: 'Admin',
  manager: 'Manajer',
  staff: 'Staf',
  finance: 'Keuangan',
  inventory_staff: 'Staf Inventaris',
  viewer: 'Pengamat',
  community_admin: 'Admin Komunitas',
  member: 'Anggota',
};

export function AppShell({
  user,
  profile,
  workspaces,
  activeWorkspace,
  activeSection,
  notifications,
  unreadCount,
  searchQuery,
  onSearchChange,
  onSelectWorkspace,
  onSelectSection,
  onCreateWorkspace,
  onRefreshNotifications,
  onProfileUpdated,
  onBackToLanding,
  onLogout,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = window.localStorage.getItem('saturia-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('saturia-theme', theme);
  }, [theme]);

  // Create Workspace Modal
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsType, setNewWsType] = useState<WorkspaceType>('business');
  const [newWsIndustry, setNewWsIndustry] = useState('Ritel & Layanan');
  const [newWsDesc, setNewWsDesc] = useState('');
  const [creatingWs, setCreatingWs] = useState(false);
  const [wsError, setWsError] = useState<string | null>(null);

  // Profile Settings & Feature Tiers Modals
  const [profileOpen, setProfileOpen] = useState(false);
  const [tiersOpen, setTiersOpen] = useState(false);
  const [pName, setPName] = useState(user.fullName);
  const [pHeadline, setPHeadline] = useState(profile?.headline ?? '');
  const [pLocation, setPLocation] = useState(profile?.location ?? '');
  const [pPhone, setPPhone] = useState(profile?.phone ?? '');
  const [pBio, setPBio] = useState(profile?.bio ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const currentTier = getTierMeta(
    activeWorkspace.ownerId === user.id ? user.plan : (activeWorkspace.ownerPlan ?? user.plan),
  );
  const ownedWorkspaces = workspaces.filter((workspace) => workspace.ownerId === user.id);
  const availableWorkspaceTypes = currentTier.workspaceTypes.filter(
    (workspaceType) =>
      currentTier.maxWorkspaces === null ||
      !ownedWorkspaces.some((workspace) => workspace.type === workspaceType),
  );
  const workspaceLimitReached =
    currentTier.maxWorkspaces !== null && ownedWorkspaces.length >= currentTier.maxWorkspaces;
  const canCreateWorkspace =
    activeWorkspace.role === 'owner' &&
    !workspaceLimitReached &&
    availableWorkspaceTypes.length > 0;

  const type = activeWorkspace.type;

  const navItems: { id: AppSection; label: string; icon: typeof Home; visible: boolean }[] = [
    { id: 'overview', label: 'Dasbor', icon: Home, visible: true },
    { id: 'productivity', label: 'Produktivitas', icon: Layers, visible: activeWorkspace.permissions.includes('tasks:read') },
    { id: 'business', label: 'Operasional', icon: Briefcase, visible: (type === 'business' || type === 'organization') && activeWorkspace.permissions.includes('orders:read') },
    { id: 'inventory', label: 'Inventaris', icon: Package, visible: type === 'business' && activeWorkspace.permissions.includes('inventory:read') },
    { id: 'finance', label: 'Keuangan', icon: Wallet, visible: activeWorkspace.role === 'owner' || activeWorkspace.role === 'manager' },
    { id: 'analytics', label: 'Laporan', icon: BarChart3, visible: activeWorkspace.permissions.includes('analytics:read') },
    { id: 'settings', label: 'Tim & Pengaturan', icon: Settings, visible: (activeWorkspace.role === 'owner' || activeWorkspace.role === 'manager') && currentTier.teamManagement },
    { id: 'admin', label: 'Admin Platform', icon: Shield, visible: user.platformRole === 'super_admin' },
  ];

  const visibleNav = navItems.filter((n) => n.visible);
  const mobileNav = visibleNav
    .filter((item) => ['overview', 'productivity', 'business', 'inventory', 'finance', 'analytics', 'settings', 'admin'].includes(item.id))
    .sort((a, b) => {
      const order: AppSection[] = ['overview', 'productivity', 'finance', 'analytics', 'settings', 'inventory', 'business', 'admin'];
      return order.indexOf(a.id) - order.indexOf(b.id);
    })
    .slice(0, 5);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setWsError(null);
    setCreatingWs(true);
    try {
      const res = await apiFetch<{ workspace: WorkspaceSummary }>('/api/workspaces', {
        method: 'POST',
        body: JSON.stringify({
          name: newWsName,
          type: newWsType,
          industry: newWsIndustry,
          currency: 'IDR',
          description: newWsDesc,
        }),
      });
      onCreateWorkspace(res.workspace);
      setCreateWsOpen(false);
      setNewWsName('');
      setNewWsDesc('');
    } catch (err) {
      setWsError(err instanceof Error ? err.message : 'Gagal membuat workspace.');
    } finally {
      setCreatingWs(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: AuthUser; profile: UserProfile }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: pName,
          headline: pHeadline,
          location: pLocation,
          phone: pPhone,
          bio: pBio,
        }),
      });
      onProfileUpdated(res.user, res.profile);
      setProfileOpen(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);
    if (newPassword !== confirmNewPassword) {
      setPasswordError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setChangingPassword(true);
    try {
      await apiFetch('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword: confirmNewPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSuccess('Kata sandi berhasil diubah.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Gagal mengubah kata sandi.');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    onRefreshNotifications();
  };

  const handleMarkAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    onRefreshNotifications();
  };

  return (
    <div className="min-h-screen bg-[#FAF9FF] text-[#171329] flex">
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden lg:sticky lg:top-0 lg:h-screen lg:flex flex-col border-r border-[#EDE9FE] bg-white transition-all duration-200 shrink-0 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#EDE9FE] px-4">
          <button type="button" onClick={onBackToLanding} className="overflow-hidden">
            <SaturiaLogo showWordmark={!collapsed} />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#77748A] hover:bg-[#FAF9FF] hover:text-[#171329]"
            aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto" aria-label="Navigasi Workspace">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                title={collapsed ? item.label : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#6D28D9] text-white shadow-xs'
                    : 'text-[#77748A] hover:bg-[#FAF9FF] hover:text-[#171329]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#FFEDD5]' : ''}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="border-t border-[#EDE9FE] p-3">
            <button
              type="button"
              onClick={onBackToLanding}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#77748A] hover:bg-[#FAF9FF] hover:text-[#6D28D9]"
            >
              <Globe className="h-4 w-4" />
              <span>Situs Publik</span>
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileDrawer && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#171329]/45" onClick={() => setMobileDrawer(false)} />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white border-r border-[#EDE9FE] h-full">
            <div className="flex h-16 items-center justify-between border-b border-[#EDE9FE] px-4">
              <SaturiaLogo />
              <button
                type="button"
                onClick={() => setMobileDrawer(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#77748A]"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      setMobileDrawer(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium ${
                      active ? 'bg-[#6D28D9] text-white' : 'text-[#77748A] hover:bg-[#FAF9FF]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-[#EDE9FE] bg-white/95 px-4 sm:px-6 backdrop-blur-xl">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawer(true)}
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl border border-[#EDE9FE] text-[#171329]"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Workspace Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setWsDropdownOpen((o) => !o)}
                className="flex items-center gap-2.5 rounded-xl border border-[#EDE9FE] bg-[#FAF9FF] px-3 py-2 text-left hover:border-[#6D28D9] transition-colors max-w-[230px] sm:max-w-[280px]"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#6D28D9] text-xs font-bold text-white">
                  {activeWorkspace.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-[#171329] leading-tight">
                    {activeWorkspace.name}
                  </span>
                  <span className="block truncate text-[11px] text-[#77748A] leading-tight">
                    {WORKSPACE_TYPE_LABELS[activeWorkspace.type]} · {ROLE_LABELS[activeWorkspace.role] ?? activeWorkspace.role}
                  </span>
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-[#77748A]" />
              </button>

              {wsDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setWsDropdownOpen(false)} />
                  <div className="absolute left-0 top-full z-20 mt-2 w-72 rounded-2xl border border-[#EDE9FE] bg-white p-2 shadow-lg">
                    <p className="px-3 py-1.5 text-[11px] font-semibold text-[#77748A]">Ganti Workspace</p>
                    <div className="max-h-60 overflow-y-auto space-y-1">
                      {workspaces.map((ws) => {
                        const selected = ws.id === activeWorkspace.id;
                        return (
                          <button
                            key={ws.id}
                            type="button"
                            onClick={() => {
                              onSelectWorkspace(ws);
                              setWsDropdownOpen(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors ${
                              selected ? 'bg-[#EDE9FE]/70 text-[#3B0764]' : 'hover:bg-[#FAF9FF]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold">{ws.name}</p>
                              <p className="truncate text-xs text-[#77748A]">
                                {WORKSPACE_TYPE_LABELS[ws.type]} · {ROLE_LABELS[ws.role] ?? ws.role}
                              </p>
                            </div>
                            {selected && <Check className="h-4 w-4 shrink-0 text-[#6D28D9]" />}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-2 border-t border-slate-100 pt-2">
                      {canCreateWorkspace ? (
                        <button
                          type="button"
                          onClick={() => {
                            setNewWsType(availableWorkspaceTypes[0]);
                            setWsDropdownOpen(false);
                            setCreateWsOpen(true);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#F97316] hover:bg-[#FFEDD5]/50"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Buat Workspace Baru</span>
                        </button>
                      ) : (
                        <p className="px-3 py-2 text-xs text-[#77748A]">
                          {activeWorkspace.role === 'owner'
                            ? `Batas workspace paket ${currentTier.tierLabel} sudah tercapai.`
                            : 'Pembuatan workspace hanya tersedia untuk pemilik workspace.'}
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Search, Notifications, User Profile */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#77748A]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Cari di workspace..."
                className="w-48 lg:w-64 rounded-xl border border-[#EDE9FE] bg-[#FAF9FF] pl-9 pr-3 py-1.5 text-sm focus:border-[#6D28D9] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#EDE9FE] bg-white text-[#171329] hover:border-[#6D28D9]"
              aria-label={theme === 'light' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'}
              title={theme === 'light' ? 'Mode gelap' : 'Mode terang'}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-[#F5C542]" />}
            </button>

            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#EDE9FE] bg-white text-[#171329] hover:border-[#6D28D9]"
                aria-label="Notifikasi"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F97316] px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 top-full z-20 mt-2 w-80 sm:w-96 rounded-2xl border border-[#EDE9FE] bg-white p-3 shadow-lg">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <span className="font-display text-sm font-bold text-[#171329]">Notifikasi</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-semibold text-[#6D28D9] hover:underline"
                        >
                          Tandai semua dibaca
                        </button>
                      )}
                    </div>
                    <div className="mt-2 max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[#77748A]">Belum ada notifikasi.</p>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className={`py-2.5 px-1 ${n.read ? 'opacity-65' : ''}`}>
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-[#171329]">{n.title}</p>
                              {!n.read && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkRead(n.id)}
                                  className="text-[11px] font-semibold text-[#F97316] hover:underline shrink-0"
                                >
                                  Dibaca
                                </button>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-[#77748A]">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* User Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-xl border border-[#EDE9FE] bg-white px-2.5 py-1.5 hover:border-[#6D28D9]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EDE9FE] text-xs font-bold text-[#3B0764]">
                  {user.fullName
                    .split(' ')
                    .map((s) => s[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </span>
                <span className="hidden sm:block text-xs font-semibold text-[#171329] max-w-[120px] truncate">
                  {user.fullName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#77748A]" />
              </button>

              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setUserMenuOpen(false)} />
                  <div className="absolute right-0 top-full z-20 mt-2 w-60 rounded-2xl border border-[#EDE9FE] bg-white p-2 shadow-lg">
                    <div className="border-b border-slate-100 px-3 py-2">
                      <p className="truncate text-sm font-bold text-[#171329]">{user.fullName}</p>
                      <p className="truncate text-xs text-[#77748A]">{user.email}</p>
                      <p className="mt-1 text-[11px] font-semibold text-[#6D28D9]">
                        {currentTier.tierLabel}: {currentTier.name} · {currentTier.accessLabel}
                      </p>
                    </div>
                    <div className="py-1 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          setTiersOpen(true);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-[#F97316] hover:bg-[#FFEDD5]/50"
                      >
                        <span>Skala Kapabilitas (Gratis)</span>
                        <span className="text-[10px] text-[#6D28D9]">Ubah</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          setPName(user.fullName);
                          setPHeadline(profile?.headline ?? '');
                          setPLocation(profile?.location ?? '');
                          setPPhone(profile?.phone ?? '');
                          setPBio(profile?.bio ?? '');
                          setCurrentPassword('');
                          setNewPassword('');
                          setConfirmNewPassword('');
                          setPasswordError(null);
                          setPasswordSuccess(null);
                          setProfileOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#171329] hover:bg-[#FAF9FF]"
                      >
                        <User className="h-4 w-4 text-[#77748A]" />
                        <span>Pengaturan Profil</span>
                      </button>
                      {user.platformRole === 'super_admin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            onSelectSection('admin');
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#3B0764] hover:bg-[#EDE9FE]/50"
                        >
                          <Shield className="h-4 w-4" />
                          <span>Konsol Super Admin</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          onLogout();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#DC2626] hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>Keluar</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 xl:p-8 max-w-[1440px] w-full mx-auto pb-28 lg:pb-8">
          {user.demoMode && (
            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
              Mode Demo Aktif semua perubahan bersifat sementara dan tidak akan disimpan ke database.
            </div>
          )}
          {children}
        </main>

        <nav
          className="fixed inset-x-3 bottom-3 z-40 grid h-[72px] rounded-[22px] border border-white/70 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_12px_40px_rgba(59,7,100,0.18)] backdrop-blur-xl lg:hidden"
          style={{ gridTemplateColumns: `repeat(${mobileNav.length}, minmax(0, 1fr))` }}
          aria-label="Navigasi utama mobile"
        >
          {mobileNav.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl text-[10px] font-bold transition ${
                    active ? 'text-[#6D28D9]' : 'text-[#77748A]'
                  }`}
                >
                  {active && (
                    <span className="absolute top-1 h-1 w-5 rounded-full bg-[#F5C542]" aria-hidden="true" />
                  )}
                  <Icon className={`h-5 w-5 ${active ? 'fill-[#EDE9FE]' : ''}`} />
                  <span className="w-full truncate px-1">{item.label.replace('Pengaturan', 'Atur').replace('Tim & ', '')}</span>
                </button>
              );
            })}
        </nav>
      </div>

      {/* Create New Workspace Modal */}
      <ModalDialog
        open={createWsOpen}
        title="Buat Workspace Baru"
        subtitle="Tambahkan workspace Personal, Bisnis, atau Organisasi baru dalam satu akun."
        onClose={() => setCreateWsOpen(false)}
      >
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
          {wsError && (
            <div className="rounded-xl bg-red-50 p-3 text-sm text-[#DC2626]">
              <p>{wsError}</p>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-[#171329] mb-1">Tipe Workspace</label>
            <div className="grid grid-cols-2 gap-2">
              {availableWorkspaceTypes.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setNewWsType(t)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left ${
                    newWsType === t ? 'border-[#6D28D9] bg-[#EDE9FE]/60 text-[#3B0764]' : 'border-[#EDE9FE] text-[#77748A]'
                  }`}
                >
                  Workspace {WORKSPACE_TYPE_LABELS[t]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#171329] mb-1">Nama Workspace</label>
            <input
              required
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="cth. Studio Kolektif"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Industri / Fokus</label>
              <input
                value={newWsIndustry}
                onChange={(e) => setNewWsIndustry(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#171329] mb-1">Deskripsi</label>
            <textarea
              rows={2}
              value={newWsDesc}
              onChange={(e) => setNewWsDesc(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateWsOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={creatingWs}
              className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
            >
              {creatingWs ? 'Membuat...' : 'Buat Workspace'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Personal Profile Modal */}
      <ModalDialog
        open={profileOpen}
        title="Pengaturan Profil Pribadi"
        subtitle={user.email}
        onClose={() => setProfileOpen(false)}
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#171329] mb-1">Nama Lengkap</label>
            <input
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#171329] mb-1">Tajuk / Peran</label>
            <input
              value={pHeadline}
              onChange={(e) => setPHeadline(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Lokasi</label>
              <input
                value={pLocation}
                onChange={(e) => setPLocation(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Telepon</label>
              <input
                value={pPhone}
                onChange={(e) => setPPhone(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#171329] mb-1">Bio</label>
            <textarea
              rows={3}
              value={pBio}
              onChange={(e) => setPBio(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setProfileOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3B0764]"
            >
              {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </form>
        <form onSubmit={handleChangePassword} className="mt-6 space-y-4 border-t border-slate-100 pt-5">
          <div>
            <h3 className="text-sm font-bold text-[#171329]">Ubah Kata Sandi</h3>
            <p className="mt-1 text-xs text-[#77748A]">Masukkan kata sandi saat ini untuk mengatur kata sandi baru.</p>
          </div>
          {passwordError && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]">
              {passwordError}
            </p>
          )}
          {passwordSuccess && (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-[#16A34A]">
              {passwordSuccess}
            </p>
          )}
          <input
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Kata sandi saat ini"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Kata sandi baru (min. 8 karakter)"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            placeholder="Konfirmasi kata sandi baru"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={changingPassword}
              className="rounded-xl bg-[#3B0764] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9] disabled:opacity-60"
            >
              {changingPassword ? 'Mengubah...' : 'Ubah Kata Sandi'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Feature Tiers Modal */}
      <ModalDialog
        open={tiersOpen}
        title="Skala Kapabilitas Ekosistem SATURIA"
        subtitle="Tingkat paket ditentukan saat pendaftaran dan tidak dapat diubah setelah akun dibuat."
        onClose={() => setTiersOpen(false)}
      >
        <div className="space-y-3">
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
            Untuk memilih tingkat lain, hubungi admin agar akun beserta seluruh datanya dihapus. Setelah itu, daftar
            ulang dengan email yang sama dan pilih tingkat yang baru.
          </p>
          {FEATURE_TIERS.map((tier) => {
            const active = user.plan === tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  active ? 'border-[#6D28D9] bg-[#EDE9FE]/35' : 'border-[#EDE9FE] bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-bold text-[#171329]">
                      {tier.tierLabel} · {tier.name} <span className="text-[#16A34A]">({tier.accessLabel})</span>
                    </p>
                    <p className="text-xs text-[#77748A]">{tier.audience}</p>
                  </div>
                  {active && (
                    <span className="rounded-full bg-[#EDE9FE] px-3 py-1.5 text-xs font-semibold text-[#3B0764]">
                      Paket akun ini
                    </span>
                  )}
                </div>
                <p className="mt-2 rounded-lg bg-[#FAF9FF] px-3 py-2 text-xs text-[#3B0764]">
                  {tier.solvedCase}
                </p>
                <p className="mt-2 text-xs font-semibold text-[#3B0764]">
                  {tier.maxWorkspaces === null ? 'Workspace tanpa batas' : `Maks. ${tier.maxWorkspaces} workspace`}
                  {' · '}
                  {tier.teamManagement
                    ? `Maks. ${tier.maxMembersPerWorkspace} anggota/workspace`
                    : '1 pengguna, tanpa fitur tim'}
                </p>
                <ul className="mt-2.5 space-y-1 text-xs text-[#77748A]">
                  {tier.limits.map((lim) => (
                    <li key={lim} className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#6D28D9]" />
                      <span>{lim}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </ModalDialog>

      <ChatWidget workspaceId={activeWorkspace.id} workspaceName={activeWorkspace.name} />
    </div>
  );
}
