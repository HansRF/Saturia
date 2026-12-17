import { useState } from 'react';
import { ArrowLeft, ArrowRight, Briefcase, Building2, Check, Sparkles, User, Users } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { AuthUser, WorkspaceSummary, WorkspaceType } from '../types/saturia.ts';
import { SaturiaLogo } from '../components/SaturiaLogo.tsx';

interface OnboardingPageProps {
  user: AuthUser;
  onComplete: (workspace: WorkspaceSummary) => void;
  onLogout: () => void;
}

const PURPOSES = [
  { id: 'UMKM Kecil / Rintisan', label: 'UMKM Kecil / Rintisan', defaultType: 'business' as WorkspaceType, icon: Briefcase },
  { id: 'UMKM Menengah', label: 'UMKM Menengah', defaultType: 'business' as WorkspaceType, icon: Sparkles },
  { id: 'UMKM Besar & Multi-Unit', label: 'UMKM Besar & Multi-Unit', defaultType: 'organization' as WorkspaceType, icon: Building2 },
  { id: 'Korporasi / Instansi', label: 'Korporasi / Instansi', defaultType: 'organization' as WorkspaceType, icon: Building2 },
  { id: 'Komunitas / Pembinaan', label: 'Komunitas / Pembinaan', defaultType: 'community' as WorkspaceType, icon: Users },
  { id: 'Produktivitas Personal', label: 'Produktivitas Personal', defaultType: 'personal' as WorkspaceType, icon: User },
];

const WORKSPACE_TYPES: { type: WorkspaceType; title: string; desc: string }[] = [
  { type: 'personal', title: 'Workspace Personal', desc: 'Tugas harian, target mandiri, jadwal, dan pemisahan kas pribadi.' },
  { type: 'business', title: 'Workspace Operasional UMKM', desc: 'Pencatatan permintaan kerja, stok bahan baku, mitra penerima, dan arus kas usaha.' },
  { type: 'organization', title: 'Workspace Organisasi & Instansi', desc: 'Tata kelola unit/divisi, anggota tim, proyek lintas bagian, dan log audit.' },
  { type: 'community', title: 'Workspace Komunitas & Pembinaan', desc: 'Diskusi antar-pelaku, agenda pelatihan, direktori anggota, dan sinergi program.' },
];

export function OnboardingPage({ user, onComplete, onLogout }: OnboardingPageProps) {
  const [step, setStep] = useState(1);
  const [headline, setHeadline] = useState('');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState('UMKM Kecil / Rintisan');
  const [wsType, setWsType] = useState<WorkspaceType>('business');
  const [wsName, setWsName] = useState(`Workspace ${user.fullName.split(' ')[0]}`);
  const [wsIndustry, setWsIndustry] = useState('Umum');
  const [wsCurrency, setWsCurrency] = useState('IDR');
  const [wsDescription, setWsDescription] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectPurpose = (p: (typeof PURPOSES)[number]) => {
    setPurpose(p.id);
    setWsType(p.defaultType);
    const first = user.fullName.split(' ')[0];
    if (p.defaultType === 'business') {
      setWsName(`Unit Usaha ${first}`);
    } else if (p.defaultType === 'organization') {
      setWsName(`Operasional ${first}`);
    } else if (p.defaultType === 'community') {
      setWsName(`Lingkar ${first}`);
    } else {
      setWsName(`Ruang Personal ${first}`);
    }
  };

  const handleFinish = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          headline,
          location,
          phone,
          primaryPurpose: purpose,
          onboardingCompleted: true,
        }),
      });
      const res = await apiFetch<{ workspace: WorkspaceSummary }>('/api/workspaces', {
        method: 'POST',
        body: JSON.stringify({
          name: wsName,
          type: wsType,
          industry: wsIndustry,
          currency: wsCurrency,
          description: wsDescription,
          completeOnboarding: true,
        }),
      });
      onComplete(res.workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyelesaikan pengaturan workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9FF] px-4 py-8 sm:px-6 flex flex-col justify-between">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between">
        <SaturiaLogo />
        <button type="button" onClick={onLogout} className="text-xs font-semibold text-[#77748A] hover:text-[#171329]">
          Keluar
        </button>
      </div>

      <div className="mx-auto my-8 w-full max-w-2xl rounded-3xl border border-[#EDE9FE] bg-white p-7 sm:p-9 shadow-sm">
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs font-semibold text-[#77748A] mb-2">
            <span>Langkah {step} dari 4 · Pengaturan Awal Workspace</span>
            <span className="tabular-nums">{Math.round((step / 4) * 100)}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDE9FE]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#6D28D9] to-[#F97316] transition-all duration-300"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-[#DC2626]">{error}</div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#171329]">Lengkapi profil pribadi Anda</h1>
            <p className="text-sm text-[#77748A]">
              Selamat datang, {user.fullName}. Tambahkan profil singkat agar rekan tim dan mitra Jejaring Kolaborasi mudah mengenali Anda.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Peran atau Judul Profil</label>
              <input
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="mis. Desainer Independen · Pendiri UMKM"
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm focus:border-[#6D28D9] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#171329] mb-1">Kota / Wilayah</label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Jakarta, Indonesia"
                  className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171329] mb-1">Nomor Telepon (opsional)</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+62 812..."
                  className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#171329]">Apa tujuan utama Anda menggunakan SATURIA?</h1>
            <p className="text-sm text-[#77748A]">
              Anda tetap dapat membuat workspace tambahan dari tipe mana pun kapan saja di bawah akun ini.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PURPOSES.map((p) => {
                const Icon = p.icon;
                const active = purpose === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPurpose(p)}
                    className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors ${
                      active ? 'border-[#6D28D9] bg-[#EDE9FE]/50' : 'border-[#EDE9FE] hover:border-[#8B5CF6]'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        active ? 'bg-[#6D28D9] text-white' : 'bg-[#FAF9FF] text-[#6D28D9]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-sm font-semibold text-[#171329]">{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#171329]">Buat workspace pertama Anda</h1>
            <p className="text-sm text-[#77748A]">Pilih jenis workspace dan beri nama sesuai kebutuhan.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {WORKSPACE_TYPES.map((w) => {
                const active = wsType === w.type;
                return (
                  <button
                    key={w.type}
                    type="button"
                    onClick={() => setWsType(w.type)}
                    className={`rounded-2xl border p-4 text-left transition-colors ${
                      active ? 'border-[#F97316] bg-[#FFEDD5]/50' : 'border-[#EDE9FE] hover:border-[#8B5CF6]'
                    }`}
                  >
                    <p className="font-display text-sm font-bold text-[#171329]">{w.title}</p>
                    <p className="mt-1 text-xs text-[#77748A]">{w.desc}</p>
                  </button>
                );
              })}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Nama Workspace</label>
              <input
                required
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm focus:border-[#6D28D9] focus:outline-none"
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#171329]">Atur detail workspace</h1>
            <p className="text-sm text-[#77748A]">Pilih mata uang, fokus bidang, dan deskripsi singkat workspace.</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#171329] mb-1">Bidang / Industri</label>
                <input
                  value={wsIndustry}
                  onChange={(e) => setWsIndustry(e.target.value)}
                  className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171329] mb-1">Mata Uang</label>
                <select
                  value={wsCurrency}
                  onChange={(e) => setWsCurrency(e.target.value)}
                  className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3.5 py-2.5 text-sm"
                >
                  <option value="IDR">IDR (Rp)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="SGD">SGD (S$)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Deskripsi</label>
              <textarea
                rows={3}
                value={wsDescription}
                onChange={(e) => setWsDescription(e.target.value)}
                placeholder="Apa yang akan Anda kelola di workspace ini?"
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-[#171329]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Kembali</span>
            </button>
          ) : (
            <span />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#3B0764]"
            >
              <span>Lanjutkan</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              disabled={submitting || wsName.trim().length < 2}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              <span>{submitting ? 'Membuat Workspace...' : 'Masuk ke Dashboard Workspace'}</span>
            </button>
          )}
        </div>
      </div>

      <p className="text-center text-xs text-[#77748A]">SATURIA — Satu Platform, Solusi Operasional Terpadu.</p>
    </div>
  );
}
