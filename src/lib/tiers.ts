import type { SubscriptionPlan } from '../types/saturia.ts';

export interface FeatureTierMeta {
  id: SubscriptionPlan;
  tierLabel: string;
  name: string;
  scaleTag: string;
  audience: string;
  accessLabel: string;
  cadence: string;
  highlight?: boolean;
  maxWorkspaces: number | null;
  maxSkus: number | null;
  advancedAnalytics: boolean;
  maxMembersPerWorkspace: number | null;
  solvedCase: string;
  limits: string[];
  cta: string;
}

export const FEATURE_TIERS: FeatureTierMeta[] = [
  {
    id: 'free',
    tierLabel: 'Tingkat 1',
    name: 'UMKM Kecil & Rintisan',
    scaleTag: 'Skala Mikro',
    audience: 'Usaha mikro, pengrajin, dan tim perintis yang ingin menertibkan catatan harian.',
    accessLabel: '100% Gratis',
    cadence: 'Akses Terbuka',
    maxWorkspaces: null,
    maxSkus: null,
    advancedAnalytics: true,
    maxMembersPerWorkspace: null,
    solvedCase: 'Mengatasi pencatatan kas tercampur dan stok habis mendadak.',
    limits: [
      'Workspace Personal & Usaha dengan pemisahan kas yang jelas',
      'Pencatatan stok masuk/keluar & peringatan ambang batas minimum',
      'Papan tugas Kanban, target operasional & pelacakan waktu',
      'Akses penuh ke Jejaring Kolaborasi Mitra tanpa biaya',
    ],
    cta: 'Aktifkan Mode UMKM Kecil',
  },
  {
    id: 'personal_pro',
    tierLabel: 'Tingkat 2',
    name: 'UMKM Menengah',
    scaleTag: 'Skala Berkembang',
    audience: 'Unit usaha berkembang yang menyinkronkan produksi, gudang, dan tim lapangan.',
    accessLabel: '100% Gratis',
    cadence: 'Akses Terbuka',
    maxWorkspaces: null,
    maxSkus: null,
    advancedAnalytics: true,
    maxMembersPerWorkspace: null,
    solvedCase: 'Menghilangkan selisih data antara permintaan masuk dan stok gudang.',
    limits: [
      'Sinkronisasi otomatis permintaan/pesanan kerja ke buku stok',
      'Pemantauan anggaran kategori, piutang, dan utang usaha',
      'Analitik tren 7, 30, hingga 90 hari & rentang tanggal kustom',
      'Katalog pemasok dengan pelacakan waktu kirim (lead time)',
    ],
    cta: 'Aktifkan Mode UMKM Menengah',
  },
  {
    id: 'business',
    tierLabel: 'Tingkat 3',
    name: 'UMKM Besar & Multi-Unit',
    scaleTag: 'Skala Ekspansi',
    audience: 'Usaha skala besar dengan beberapa cabang, tim keuangan, dan staf gudang terpisah.',
    accessLabel: '100% Gratis',
    cadence: 'Akses Terbuka',
    highlight: true,
    maxWorkspaces: null,
    maxSkus: null,
    advancedAnalytics: true,
    maxMembersPerWorkspace: null,
    solvedCase: 'Menjaga koordinasi lintas cabang dan akurasi kontrol akses antar divisi.',
    limits: [
      'Multi-workspace tanpa batas di bawah satu akun pengelola',
      'Pembagian peran ketat (Pemilik, Manajer, Keuangan, Staf Gudang)',
      'Profil organisasi terverifikasi untuk kemitraan rantai pasok',
      'Wawasan cerdas berbasis aturan dari data operasional aktual',
    ],
    cta: 'Aktifkan Mode UMKM Besar',
  },
  {
    id: 'enterprise',
    tierLabel: 'Tingkat 4',
    name: 'Korporasi & Instansi',
    scaleTag: 'Skala Lintas Divisi',
    audience: 'Korporasi, koperasi induk, lembaga, dan instansi dengan tata kelola audit.',
    accessLabel: '100% Gratis',
    cadence: 'Semua Fitur Terbuka',
    maxWorkspaces: null,
    maxSkus: null,
    advancedAnalytics: true,
    maxMembersPerWorkspace: null,
    solvedCase: 'Menyatukan tata kelola departemen, forum komunitas, dan jejak audit transparan.',
    limits: [
      'Seluruh kapabilitas SATURIA terbuka penuh untuk tata kelola instansi',
      'Hierarki departemen, RBAC server-side, dan verifikasi unit',
      'Jejak log audit lengkap setiap perubahan stok, tugas & anggaran',
      'Ruang komunitas binaan, pengumuman resmi, dan agenda lokakarya',
    ],
    cta: 'Aktifkan Mode Korporasi / Instansi',
  },
];

export function getTierMeta(plan: SubscriptionPlan): FeatureTierMeta {
  return FEATURE_TIERS.find((t) => t.id === plan) ?? FEATURE_TIERS[0];
}
