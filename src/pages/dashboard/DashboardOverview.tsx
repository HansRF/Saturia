import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FolderKanban,
  Lightbulb,
  Package,
  Plus,
  ShoppingCart,
  Users,
  Wallet,
} from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { AuditLogItem, AuthUser, NotificationItem, Task, WorkspaceSummary } from '../../types/saturia.ts';
import type { AppSection } from '../../components/AppShell.tsx';
import { BarComparisonChart } from '../../components/Charts.tsx';
import { formatIDR } from '../../lib/currency.ts';
import { getTierMeta } from '../../lib/tiers.ts';
import { AnimatedNumber } from '../../components/MotionPrimitives.tsx';
import { useRealtimeRefresh } from '../../lib/realtime.ts';

interface DashboardPayload {
  workspace: WorkspaceSummary;
  metrics: {
    totalActiveTasks: number;
    completedTasks: number;
    totalTasks: number;
    activeProjects: number;
    totalGoals: number;
    totalOrders: number;
    pendingOrders: number;
    totalProducts: number;
    totalStock: number;
    lowStockCount: number;
    totalCustomers: number;
    totalIncome: number;
    totalExpenses: number;
    netCashFlow: number;
    memberCount: number;
    departmentCount: number;
    eventsCount: number;
    discussionsCount: number;
    openInquiries: number;
  };
  cashFlowSeries: { month: string; income: number; expense: number }[];
  upcomingDeadlines: Task[];
  recentActivities: AuditLogItem[];
  notifications: NotificationItem[];
  insights: string[];
}

export function DashboardOverview({
  user,
  workspace,
  onNavigate,
}: {
  user: AuthUser;
  workspace: WorkspaceSummary;
  onNavigate: (section: AppSection) => void;
}) {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const dashboardLoadVersion = useRef(0);
  const dashboardRetryRef = useRef(0);

  const loadDashboard = useCallback(async () => {
    const version = ++dashboardLoadVersion.current;
    try {
      const res = await apiFetch<DashboardPayload>(`/api/workspaces/${workspace.id}/dashboard`);
      if (version === dashboardLoadVersion.current) {
        setData(res);
        setError(null);
        dashboardRetryRef.current = 0;
      }
    } catch (err) {
      if (version === dashboardLoadVersion.current) {
        dashboardRetryRef.current += 1;
        if (dashboardRetryRef.current < 5) {
          window.setTimeout(() => {
            if (dashboardLoadVersion.current === version) void loadDashboard();
          }, 600);
          return;
        }
        setError(null);
      }
    } finally {
      setLoading(false);
    }
  }, [workspace.id]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useRealtimeRefresh(loadDashboard, workspace.id, 3000);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Menyiapkan ringkasan workspace">
        <div className="h-24 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-28 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const m = data.metrics;
  const type = workspace.type;
  const tier = getTierMeta(workspace.ownerId === user.id ? user.plan : (workspace.ownerPlan ?? user.plan));

  const typeLabels: Record<string, string> = {
    personal: 'Personal',
    business: 'Bisnis',
    organization: 'Organisasi',
    community: 'Komunitas',
  };

  const priorityLabels: Record<string, string> = {
    low: 'Rendah',
    medium: 'Sedang',
    high: 'Tinggi',
    urgent: 'Mendesak',
  };

  const statusLabels: Record<string, string> = {
    todo: 'Akan Dikerjakan',
    in_progress: 'Sedang Berjalan',
    review: 'Tinjauan',
    completed: 'Selesai',
  };

  // Contextual KPI cards per workspace type (no irrelevant metrics shown!)
  const kpis =
    type === 'personal'
      ? [
          { label: 'Tugas Aktif', value: m.totalActiveTasks, prefix: '', icon: CheckCircle2, accent: 'purple' },
          { label: 'Tugas Selesai', value: m.completedTasks, prefix: '', icon: CheckCircle2, accent: 'orange' },
          { label: 'Proyek Aktif', value: m.activeProjects, prefix: '', icon: FolderKanban, accent: 'purple' },
          { label: 'Target Pribadi', value: m.totalGoals, prefix: '', icon: Lightbulb, accent: 'orange' },
        ]
      : type === 'business'
        ? [
            ...(workspace.permissions.includes('finance:read')
              ? [
                  { label: 'Total Pemasukan Unit', value: m.totalIncome, prefix: 'Rp ', icon: Wallet, accent: 'purple' },
                  { label: 'Total Pengeluaran Unit', value: m.totalExpenses, prefix: 'Rp ', icon: Wallet, accent: 'orange' },
                ]
              : []),
            ...(workspace.permissions.includes('orders:read')
              ? [{ label: 'Permintaan Kerja', value: m.totalOrders, prefix: '', icon: ShoppingCart, accent: 'purple' }]
              : []),
            ...(workspace.permissions.includes('inventory:read')
              ? [{ label: 'Peringatan Stok Menipis', value: m.lowStockCount, prefix: '', icon: Package, accent: 'orange' }]
              : []),
            ...(workspace.permissions.includes('tasks:read')
              ? [{ label: 'Tugas Aktif', value: m.totalActiveTasks, prefix: '', icon: CheckCircle2, accent: 'purple' }]
              : []),
          ]
        : type === 'organization'
          ? [
              { label: 'Anggota Tim', value: m.memberCount, prefix: '', icon: Users, accent: 'purple' },
              { label: 'Departemen', value: m.departmentCount, prefix: '', icon: FolderKanban, accent: 'orange' },
              { label: 'Proyek Aktif', value: m.activeProjects, prefix: '', icon: FolderKanban, accent: 'purple' },
              { label: 'Tugas Terbuka', value: m.totalActiveTasks, prefix: '', icon: CheckCircle2, accent: 'orange' },
            ]
          : [
              { label: 'Anggota Tim', value: m.memberCount, prefix: '', icon: Users, accent: 'purple' },
              { label: 'Departemen', value: m.departmentCount, prefix: '', icon: FolderKanban, accent: 'orange' },
              { label: 'Proyek Aktif', value: m.activeProjects, prefix: '', icon: FolderKanban, accent: 'purple' },
              { label: 'Tugas Terbuka', value: m.totalActiveTasks, prefix: '', icon: CheckCircle2, accent: 'orange' },
            ];

  return (
    <div className="space-y-6">
      {/* Contextual Header & Quick Actions */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#EDE9FE] bg-white p-6 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#6D28D9]">
            Workspace {typeLabels[workspace.type] ?? workspace.type} · {workspace.industry}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#171329]">
            Selamat datang kembali, {user.fullName.split(' ')[0]} {workspace.name}
          </h1>
          <p className="mt-1 text-sm text-[#77748A]">
            {workspace.description || 'Ringkasan real-time yang dihitung langsung dari data workspace Anda.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {workspace.permissions.includes('tasks:write') && (
            <button
              type="button"
              onClick={() => onNavigate('productivity')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B0764] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tugas Baru</span>
            </button>
          )}
          {type === 'business' && workspace.permissions.includes('orders:write') && (
            <button
              type="button"
              onClick={() => onNavigate('business')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Catat Permintaan</span>
            </button>
          )}
          {type !== 'community' && workspace.permissions.includes('finance:write') && (
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EDE9FE] bg-[#FAF9FF] px-4 py-2 text-xs font-semibold text-[#171329] hover:border-[#6D28D9] whitespace-nowrap"
            >
              <span>Catat Transaksi</span>
            </button>
          )}
        </div>
      </div>

      <section className="rounded-2xl border border-[#EDE9FE] bg-white p-5 sm:p-6" aria-labelledby="quick-guide-title">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="quick-guide-title" className="font-display text-base font-bold text-[#171329]">
              Cara mulai menggunakan workspace ini
            </h2>
            <p className="mt-1 text-xs text-[#77748A]">
              Paket {tier.tierLabel}: {tier.name} · Data yang Anda catat tersimpan di {workspace.name}.
            </p>
          </div>
          <span className="rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-semibold text-[#3B0764]">
            {tier.teamManagement
              ? `Maks. ${tier.maxMembersPerWorkspace} anggota`
              : 'Untuk penggunaan pribadi'}
          </span>
        </div>
        <ol className="mt-4 grid grid-cols-1 gap-3 text-xs text-[#77748A] sm:grid-cols-3">
          <li className="rounded-xl bg-[#FAF9FF] p-3">
            <strong className="block text-[#171329]">1. Catat pekerjaan</strong>
            Tambahkan tugas atau transaksi agar ringkasan mulai terisi.
          </li>
          <li className="rounded-xl bg-[#FAF9FF] p-3">
            <strong className="block text-[#171329]">2. Cek perkembangannya</strong>
            Gunakan angka di dasbor untuk melihat hal yang sudah selesai dan yang perlu perhatian.
          </li>
          {tier.teamManagement && (
            <li className="rounded-xl bg-[#FAF9FF] p-3">
              <strong className="block text-[#171329]">3. Ajak tim</strong>
              Undang rekan melalui menu Tim & Pengaturan. Batas anggota termasuk pemilik.
            </li>
          )}
        </ol>
      </section>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          const isOrange = k.accent === 'orange';
          return (
            <div key={k.label} className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#77748A]">{k.label}</span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    isOrange ? 'bg-[#FFEDD5] text-[#F97316]' : 'bg-[#EDE9FE] text-[#6D28D9]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 font-display text-2xl font-extrabold text-[#171329]">
                <AnimatedNumber value={k.value} prefix={k.prefix} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Business Extra Strip */}
      {type === 'business' && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 rounded-2xl border border-[#EDE9FE] bg-white p-4 text-sm">
          <div>
            <p className="text-xs text-[#77748A]">Arus Kas Bersih</p>
            <p className="mt-1 font-mono font-bold text-[#171329] tabular-nums">
              {formatIDR(m.netCashFlow)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#77748A]">SKU Katalog / Unit</p>
            <p className="mt-1 font-mono font-bold text-[#171329] tabular-nums">
              {m.totalProducts} SKU · {m.totalStock} unit
            </p>
          </div>
          <div>
            <p className="text-xs text-[#77748A]">Pelanggan</p>
            <p className="mt-1 font-mono font-bold text-[#171329] tabular-nums">{m.totalCustomers}</p>
          </div>
          <div>
            <p className="text-xs text-[#77748A]">Tugas Aktif</p>
            <p className="mt-1 font-mono font-bold text-[#F97316] tabular-nums">{m.totalActiveTasks}</p>
          </div>
        </div>
      )}

      {/* Main Content Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Financial Chart or Productivity Summary */}
        <div className="lg:col-span-7 rounded-2xl border border-[#EDE9FE] bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#171329]">
                {type === 'community' ? 'Ringkasan Eksekusi Workspace' : 'Ringkasan Pemasukan vs. Pengeluaran'}
              </h2>
              <p className="text-xs text-[#77748A]">Dihitung langsung dari transaksi workspace yang tercatat</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(type === 'community' ? 'productivity' : 'finance')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              <span>Buka modul</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {type === 'community' ? (
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="rounded-xl bg-[#FAF9FF] p-4 border border-[#EDE9FE]">
                <p className="text-xs text-[#77748A]">Tugas Selesai</p>
                <p className="mt-1 font-display text-2xl font-bold text-[#6D28D9] tabular-nums">{m.completedTasks}</p>
              </div>
              <div className="rounded-xl bg-[#FAF9FF] p-4 border border-[#EDE9FE]">
                <p className="text-xs text-[#77748A]">Tugas Terbuka</p>
                <p className="mt-1 font-display text-2xl font-bold text-[#F97316] tabular-nums">{m.totalActiveTasks}</p>
              </div>
              <div className="rounded-xl bg-[#FAF9FF] p-4 border border-[#EDE9FE]">
                <p className="text-xs text-[#77748A]">Proyek Aktif</p>
                <p className="mt-1 font-display text-2xl font-bold text-[#171329] tabular-nums">{m.activeProjects}</p>
              </div>
              <div className="rounded-xl bg-[#FAF9FF] p-4 border border-[#EDE9FE]">
                <p className="text-xs text-[#77748A]">Acara Terjadwal</p>
                <p className="mt-1 font-display text-2xl font-bold text-[#171329] tabular-nums">{m.eventsCount}</p>
              </div>
            </div>
          ) : (
            <BarComparisonChart
              data={data.cashFlowSeries.map((c) => ({
                label: c.month,
                primary: c.income,
                secondary: c.expense,
                primaryName: 'Pemasukan',
                secondaryName: 'Pengeluaran',
              }))}
            />
          )}
        </div>

        {/* Rule-Based Smart Insights & Upcoming Deadlines */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
            <div className="flex items-center gap-2 mb-3">
              <Lightbulb className="h-4 w-4 text-[#F97316]" />
              <h2 className="font-display text-base font-bold text-[#171329]">Wawasan Cerdas</h2>
            </div>
            {data.insights.length === 0 ? (
              <p className="text-sm text-[#77748A]">Tambahkan tugas atau transaksi untuk memunculkan wawasan workspace.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.insights.map((ins) => (
                  <li key={ins} className="rounded-xl bg-[#FAF9FF] p-3 text-xs text-[#171329] leading-relaxed border border-[#EDE9FE]">
                    {ins}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-bold text-[#171329]">Tenggat Mendatang</h2>
              <button
                type="button"
                onClick={() => onNavigate('productivity')}
                className="text-xs font-semibold text-[#6D28D9] hover:underline"
              >
                Lihat semua
              </button>
            </div>
            {data.upcomingDeadlines.length === 0 ? (
              <p className="text-sm text-[#77748A]">Tidak ada tenggat tugas mendatang di workspace ini.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.upcomingDeadlines.map((t) => (
                  <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#171329]">{t.title}</p>
                      <p className="text-xs text-[#77748A]">
                        Prioritas {priorityLabels[t.priority] ?? t.priority} · {statusLabels[t.status] ?? t.status}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[#F97316] shrink-0 tabular-nums">{t.dueDate}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity & Low Stock / Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#171329] mb-3">Aktivitas Workspace Terbaru</h2>
          {data.recentActivities.length === 0 ? (
            <p className="text-sm text-[#77748A]">Log aktivitas muncul di sini saat tim membuat tugas, pesanan, atau pergerakan stok.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentActivities.map((act) => (
                <div key={act.id} className="py-2.5">
                  <p className="text-xs font-semibold text-[#171329]">{act.summary}</p>
                  <p className="mt-0.5 text-[11px] text-[#77748A]">
                    {act.actorEmail} · {new Date(act.createdAt).toLocaleString('id-ID')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#171329] mb-3">Peringatan & Notifikasi</h2>
          {data.notifications.length === 0 ? (
            <p className="text-sm text-[#77748A]">Semua notifikasi workspace telah terbaca.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.notifications.map((n) => (
                <div key={n.id} className="py-2.5 flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
                  <div>
                    <p className="text-xs font-semibold text-[#171329]">{n.title}</p>
                    <p className="text-xs text-[#77748A]">{n.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
