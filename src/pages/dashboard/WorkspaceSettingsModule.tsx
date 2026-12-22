import { useCallback, useEffect, useState } from 'react';
import { Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import { getTierMeta } from '../../lib/tiers.ts';
import { useRealtimeRefresh } from '../../lib/realtime.ts';
import type { AuditLogItem, WorkspaceMemberItem, WorkspaceRole, WorkspaceSummary } from '../../types/saturia.ts';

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

const VERIFICATION_LABELS: Record<string, string> = {
  unverified: 'Belum Terverifikasi',
  pending: 'Menunggu Verifikasi',
  verified: 'Terverifikasi',
  rejected: 'Ditolak',
};

export function WorkspaceSettingsModule({
  workspace,
  onWorkspaceUpdated,
}: {
  workspace: WorkspaceSummary;
  onWorkspaceUpdated: () => void;
}) {
  const [name, setName] = useState(workspace.name);
  const [industry, setIndustry] = useState(workspace.industry);
  const [description, setDescription] = useState(workspace.description);

  const [members, setMembers] = useState<WorkspaceMemberItem[]>([]);
  const [invitations, setInvitations] = useState<{ id: string; email: string; role: WorkspaceRole }[]>([]);
  const [allowedRoles, setAllowedRoles] = useState<WorkspaceRole[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('staff');
  const [inviteDept, setInviteDept] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManageWs = workspace.permissions.includes('workspace:manage');
  const canManageMembers = workspace.permissions.includes('members:manage');
  const canReadAudit = workspace.permissions.includes('audit:read');
  const memberLimit = getTierMeta(workspace.ownerPlan ?? 'free').maxMembersPerWorkspace;
  const occupiedSeats = members.length + invitations.length;
  const memberLimitReached = memberLimit !== null && occupiedSeats >= memberLimit;

  const loadData = useCallback(async () => {
    setName(workspace.name);
    setIndustry(workspace.industry);
    setDescription(workspace.description);

    const mRes = await apiFetch<{
      members: WorkspaceMemberItem[];
      invitations: { id: string; email: string; role: WorkspaceRole }[];
      allowedRoles: WorkspaceRole[];
      memberLimit: number | null;
    }>(`/api/workspaces/${workspace.id}/members`);
    setMembers(mRes.members);
    setInvitations(mRes.invitations);
    setAllowedRoles(mRes.allowedRoles);
    if (mRes.allowedRoles.length > 0 && !mRes.allowedRoles.includes(inviteRole)) {
      setInviteRole(mRes.allowedRoles[mRes.allowedRoles.length - 1]);
    }

    if (canReadAudit) {
      const aRes = await apiFetch<{ logs: AuditLogItem[] }>(`/api/workspaces/${workspace.id}/audit-logs`);
      setLogs(aRes.logs);
    }
  }, [workspace, canReadAudit, inviteRole]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useRealtimeRefresh(loadData, workspace.id);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/api/workspaces/${workspace.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name, industry, description }),
      });
      setFeedback('Pengaturan workspace diperbarui.');
      onWorkspaceUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui workspace.');
    }
  };

  const handleRequestVerification = async () => {
    await apiFetch(`/api/workspaces/${workspace.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ requestVerification: true }),
    });
    setFeedback('Permintaan verifikasi telah dikirim ke Admin Platform SATURIA.');
    onWorkspaceUpdated();
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{ mode: 'added' | 'invited' }>(`/api/workspaces/${workspace.id}/invitations`, {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail, role: inviteRole, department: inviteDept }),
      });
      setFeedback(
        res.mode === 'added'
          ? `${inviteEmail} langsung ditambahkan ke workspace.`
          : `Undangan tercatat untuk ${inviteEmail}.`,
      );
      setInviteEmail('');
      setInviteDept('');
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tidak dapat mengundang anggota.');
    }
  };

  const handleRoleChange = async (uid: string, role: WorkspaceRole) => {
    setError(null);
    try {
      await apiFetch(`/api/workspaces/${workspace.id}/members/${uid}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tidak dapat memperbarui peran.');
    }
  };

  const handleRemoveMember = async (uid: string) => {
    setError(null);
    try {
      await apiFetch(`/api/workspaces/${workspace.id}/members/${uid}`, { method: 'DELETE' });
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tidak dapat menghapus anggota.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#171329]">Tim, Peran & Pengaturan Workspace</h1>
        <p className="text-sm text-[#77748A]">
          Terapkan kontrol akses berbasis peran di sisi server dan kelola konfigurasi workspace.
        </p>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-[#DC2626]">{error}</div>}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-[#16A34A]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Workspace Configuration */}
        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-5 rounded-2xl border border-[#EDE9FE] bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#171329]">Konfigurasi Workspace</h2>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6D28D9]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {VERIFICATION_LABELS[workspace.verificationStatus] ?? workspace.verificationStatus}
            </span>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Nama Workspace</label>
            <input
              disabled={!canManageWs}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Industri</label>
              <input
                disabled={!canManageWs}
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Mata Uang</label>
              <p className="rounded-xl border border-[#EDE9FE] bg-slate-50 px-3.5 py-2 text-sm text-[#77748A]">
                Rupiah (IDR)
              </p>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Deskripsi</label>
            <textarea
              disabled={!canManageWs}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>
          {canManageWs && (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button type="submit" className="rounded-xl bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white">
                Simpan Pengaturan
              </button>
              {workspace.verificationStatus === 'unverified' && (
                <button
                  type="button"
                  onClick={handleRequestVerification}
                  className="rounded-xl border border-[#F97316] px-4 py-2 text-xs font-semibold text-[#F97316]"
                >
                  Ajukan Verifikasi
                </button>
              )}
            </div>
          )}
        </form>

        {/* Team Members & RBAC */}
        <div className="lg:col-span-7 rounded-2xl border border-[#EDE9FE] bg-white p-6 space-y-5">
          <h2 className="font-display text-base font-bold text-[#171329]">
            Anggota Workspace ({members.length}{memberLimit !== null ? ` / ${memberLimit}` : ''})
          </h2>
          <p className="text-xs text-[#77748A]">
            Batas anggota termasuk pemilik. {invitations.length > 0 ? `${invitations.length} undangan menunggu memakai slot.` : ''}
          </p>

          {canManageMembers && !memberLimitReached && (
            <form onSubmit={handleInvite} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="rekan@domain.com"
                className="sm:col-span-5 rounded-xl border border-[#EDE9FE] px-3 py-2 text-xs"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                className="sm:col-span-3 rounded-xl border border-[#EDE9FE] bg-white px-2.5 py-2 text-xs"
              >
                {allowedRoles.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r] ?? r}
                  </option>
                ))}
              </select>
              <input
                value={inviteDept}
                onChange={(e) => setInviteDept(e.target.value)}
                placeholder="Divisi"
                className="sm:col-span-2 rounded-xl border border-[#EDE9FE] px-2.5 py-2 text-xs"
              />
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl bg-[#F97316] px-3 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Tambah
              </button>
            </form>
          )}
          {canManageMembers && memberLimitReached && (
            <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
              Batas anggota paket ini sudah tercapai. Hapus anggota atau tunggu undangan diproses sebelum menambah orang.
            </p>
          )}

          <div className="divide-y divide-slate-100">
            {members.map((m) => (
              <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#171329]">{m.fullName}</p>
                  <p className="text-xs text-[#77748A]">
                    {m.email} {m.department ? `· ${m.department}` : ''}
                  </p>
                </div>
                {invitations.length > 0 && (
                  <div className="border-t border-slate-100 pt-3">
                    <h3 className="text-xs font-semibold text-[#77748A]">Undangan menunggu</h3>
                    {invitations.map((invitation) => (
                      <p key={invitation.id} className="mt-2 text-xs text-[#77748A]">
                        {invitation.email} · {ROLE_LABELS[invitation.role] ?? invitation.role}
                      </p>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  {canManageMembers ? (
                    <select
                      value={m.role}
                      onChange={(e) => handleRoleChange(m.userId, e.target.value as WorkspaceRole)}
                      className="rounded-lg border border-[#EDE9FE] bg-white px-2.5 py-1 text-xs font-semibold"
                    >
                      {allowedRoles.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r] ?? r}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs font-semibold text-[#6D28D9]">{ROLE_LABELS[m.role] ?? m.role}</span>
                  )}
                  {canManageMembers && m.role !== 'owner' && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.userId)}
                      className="text-[#DC2626] hover:opacity-75"
                      aria-label={`Hapus ${m.fullName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      {canReadAudit && (
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#171329] mb-3">Log Audit Workspace</h2>
          {logs.length === 0 ? (
            <p className="text-sm text-[#77748A]">Belum ada entri audit yang tercatat.</p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {logs.map((l) => (
                <div key={l.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono font-semibold text-[#6D28D9] mr-2">{l.action}</span>
                    <span className="text-[#171329]">{l.summary}</span>
                  </div>
                  <span className="text-[#77748A] font-mono tabular-nums">
                    {l.actorEmail} · {l.createdAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
