import { useCallback, useEffect, useState } from 'react';
import { Shield, Users } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { AuditLogItem, AuthUser, Community, MarketplaceListing, SubscriptionPlan } from '../../types/saturia.ts';
import { AnimatedNumber } from '../../components/MotionPrimitives.tsx';

interface AdminOverview {
  totalUsers: number;
  totalWorkspaces: number;
  pendingVerifications: number;
  totalListings: number;
  totalCommunities: number;
  totalOrders: number;
}

interface AdminWorkspaceRow {
  id: string;
  name: string;
  type: string;
  ownerName: string;
  ownerEmail: string;
  memberCount: number;
  verificationStatus: 'unverified' | 'pending' | 'verified' | 'rejected';
  status: 'active' | 'archived';
}

export function AdminPanelPage() {
  const [tab, setTab] = useState<'overview' | 'users' | 'workspaces' | 'moderation' | 'audit'>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [workspaces, setWorkspaces] = useState<AdminWorkspaceRow[]>([]);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, us, ws, mod, au] = await Promise.all([
        apiFetch<AdminOverview>('/api/admin/overview'),
        apiFetch<{ users: AuthUser[] }>('/api/admin/users'),
        apiFetch<{ workspaces: AdminWorkspaceRow[] }>('/api/admin/workspaces'),
        apiFetch<{ listings: MarketplaceListing[]; communities: Community[] }>('/api/admin/moderation'),
        apiFetch<{ logs: AuditLogItem[] }>('/api/admin/audit-logs'),
      ]);
      setOverview(ov);
      setUsers(us.users);
      setWorkspaces(ws.workspaces);
      setListings(mod.listings);
      setCommunities(mod.communities);
      setLogs(au.logs);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUpdateUser = async (uid: string, patch: { status?: 'active' | 'suspended'; plan?: SubscriptionPlan }) => {
    await apiFetch(`/api/admin/users/${uid}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    loadAll();
  };

  const handleVerifyWorkspace = async (wid: string, verificationStatus: 'verified' | 'rejected') => {
    await apiFetch(`/api/admin/workspaces/${wid}`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus }),
    });
    loadAll();
  };

  const handleModerate = async (kind: 'listing' | 'community', id: string, moderationStatus: 'approved' | 'flagged') => {
    await apiFetch(`/api/admin/moderation/${kind}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ moderationStatus }),
    });
    loadAll();
  };

  const typeLabels: Record<string, string> = {
    personal: 'Personal',
    business: 'Bisnis',
    organization: 'Organisasi',
    community: 'Komunitas',
  };

  const verificationLabels: Record<string, string> = {
    unverified: 'Belum Terverifikasi',
    pending: 'Menunggu',
    verified: 'Terverifikasi',
    rejected: 'Ditolak',
  };

  const moderationLabels: Record<string, string> = {
    approved: 'Disetujui',
    flagged: 'Ditandai',
    pending: 'Menunggu',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#3B0764] text-white">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171329]">Administrasi Platform SATURIA</h1>
          <p className="text-sm text-[#77748A]">
            Tata kelola Super Admin atas pengguna, workspace, verifikasi unit, dan moderasi jejaring kolaborasi.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#EDE9FE] bg-white p-1.5 w-fit">
        {(
          [
            { id: 'overview', label: 'Analitik Platform' },
            { id: 'users', label: 'Pengguna & Tingkatan' },
            { id: 'workspaces', label: 'Workspace & Verifikasi' },
            { id: 'moderation', label: 'Moderasi' },
            { id: 'audit', label: 'Log Audit Sistem' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === item.id ? 'bg-[#3B0764] text-white' : 'text-[#77748A] hover:text-[#171329]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading || !overview ? (
        <div className="h-64 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />
      ) : (
        <>
          {tab === 'overview' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { label: 'Total Pengguna Platform', value: overview.totalUsers },
                { label: 'Total Workspace', value: overview.totalWorkspaces },
                { label: 'Verifikasi Tertunda', value: overview.pendingVerifications },
                { label: 'Direktori Jejaring Mitra', value: overview.totalListings },
                { label: 'Komunitas Aktif', value: overview.totalCommunities },
                { label: 'Permintaan Kerja Platform', value: overview.totalOrders },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
                  <p className="text-xs font-semibold text-[#77748A]">{stat.label}</p>
                  <p className="mt-2 font-display text-3xl font-extrabold text-[#3B0764]">
                    <AnimatedNumber value={stat.value} />
                  </p>
                </div>
              ))}
            </div>
          )}

          {tab === 'users' && (
            <div className="overflow-x-auto rounded-2xl border border-[#EDE9FE] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#EDE9FE] bg-[#FAF9FF] text-xs font-semibold text-[#77748A]">
                  <tr>
                    <th className="px-4 py-3">Pengguna</th>
                    <th className="px-4 py-3">Peran</th>
                    <th className="px-4 py-3">Skala Kapabilitas (Gratis)</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#171329]">{u.fullName}</p>
                        <p className="text-xs text-[#77748A]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#6D28D9]">
                        {u.platformRole === 'super_admin' ? 'Super Admin' : 'Pengguna'}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.plan}
                          onChange={(e) => handleUpdateUser(u.id, { plan: e.target.value as SubscriptionPlan })}
                          className="rounded-lg border border-[#EDE9FE] bg-white px-2.5 py-1 text-xs"
                        >
                          <option value="free">Tingkat 1 · UMKM Kecil & Rintisan (Gratis)</option>
                          <option value="personal_pro">Tingkat 2 · UMKM Menengah (Gratis)</option>
                          <option value="business">Tingkat 3 · UMKM Besar & Multi-Unit (Gratis)</option>
                          <option value="enterprise">Tingkat 4 · Korporasi & Instansi (Gratis)</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={u.status}
                          onChange={(e) =>
                            handleUpdateUser(u.id, { status: e.target.value as 'active' | 'suspended' })
                          }
                          className="rounded-lg border border-[#EDE9FE] bg-white px-2.5 py-1 text-xs"
                        >
                          <option value="active">Aktif</option>
                          <option value="suspended">Ditangguhkan</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'workspaces' && (
            <div className="overflow-x-auto rounded-2xl border border-[#EDE9FE] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#EDE9FE] bg-[#FAF9FF] text-xs font-semibold text-[#77748A]">
                  <tr>
                    <th className="px-4 py-3">Workspace</th>
                    <th className="px-4 py-3">Tipe</th>
                    <th className="px-4 py-3">Pemilik</th>
                    <th className="px-4 py-3">Anggota</th>
                    <th className="px-4 py-3">Verifikasi</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workspaces.map((w) => (
                    <tr key={w.id}>
                      <td className="px-4 py-3 font-semibold text-[#171329]">{w.name}</td>
                      <td className="px-4 py-3 text-xs text-[#77748A]">{typeLabels[w.type] ?? w.type}</td>
                      <td className="px-4 py-3 text-xs text-[#77748A]">{w.ownerEmail}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" /> {w.memberCount}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#6D28D9]">
                        {verificationLabels[w.verificationStatus] ?? w.verificationStatus}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => handleVerifyWorkspace(w.id, 'verified')}
                          className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#16A34A]"
                        >
                          Verifikasi
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerifyWorkspace(w.id, 'rejected')}
                          className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-[#DC2626]"
                        >
                          Tolak
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'moderation' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-[#171329]">Direktori Jejaring Mitra</h2>
                {listings.map((l) => (
                  <div key={l.id} className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <p className="text-sm font-semibold text-[#171329]">{l.title}</p>
                      <p className="text-xs text-[#77748A]">
                        {l.sellerName} · Status: {moderationLabels[l.moderationStatus] ?? l.moderationStatus}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleModerate('listing', l.id, 'approved')}
                        className="text-xs font-semibold text-[#16A34A]"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModerate('listing', l.id, 'flagged')}
                        className="text-xs font-semibold text-[#DC2626]"
                      >
                        Tandai
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-[#171329]">Komunitas</h2>
                {communities.map((c) => (
                  <div key={c.id} className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <p className="text-sm font-semibold text-[#171329]">{c.name}</p>
                      <p className="text-xs text-[#77748A]">
                        {c.memberCount} anggota · Status: {moderationLabels[c.moderationStatus] ?? c.moderationStatus}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleModerate('community', c.id, 'approved')}
                        className="text-xs font-semibold text-[#16A34A]"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModerate('community', c.id, 'flagged')}
                        className="text-xs font-semibold text-[#DC2626]"
                      >
                        Tandai
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'audit' && (
            <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6 space-y-2 max-h-[500px] overflow-y-auto">
              {logs.map((l) => (
                <div key={l.id} className="border-b border-slate-100 pb-2 text-xs flex justify-between gap-4">
                  <div>
                    <span className="font-mono font-semibold text-[#3B0764] mr-2">{l.action}</span>
                    <span>{l.summary}</span>
                  </div>
                  <span className="font-mono text-[#77748A] shrink-0">{l.createdAt.slice(0, 16).replace('T', ' ')}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
