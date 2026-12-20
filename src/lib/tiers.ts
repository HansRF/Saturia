import type { SubscriptionPlan, WorkspaceType } from '../types/saturia.ts';

export interface FeatureTierMeta {
  id: SubscriptionPlan;
  tierLabel: string;
  name: string;
  scaleTag: string;
  audience: string;
  accessLabel: string;
  cadence: string;
  highlight?: boolean;
  workspaceTypes: WorkspaceType[];
  maxWorkspaces: number | null;
  maxSkus: number | null;
  advancedAnalytics: boolean;
  maxMembersPerWorkspace: number | null;
  teamManagement: boolean;
  solvedCase: string;
  limits: string[];
  cta: string;
}

export const FEATURE_TIERS: FeatureTierMeta[] = [
  {
    id: 'free',
    tierLabel: 'Tingkat 1',
    name: 'Usaha Rintisan Solo',
    scaleTag: 'Mulai Sendiri',
    audience: 'Untuk satu orang yang ingin merapikan agenda, target, dan catatan pribadi dengan langkah sederhana.',
    accessLabel: '100% Gratis',
    cadence: 'Akses Terbuka',
    workspaceTypes: ['personal'],
    maxWorkspaces: 1,
    maxSkus: 0,
    advancedAnalytics: false,
    maxMembersPerWorkspace: 1,
    teamManagement: false,
    solvedCase: 'Memulai dengan satu ruang pribadi tanpa pengaturan tim yang rumit.',
    limits: [
      '1 workspace Personal untuk agenda dan target',
      'Tugas, proyek sederhana, dan ringkasan aktivitas',
      'Catatan keuangan pribadi dalam Rupiah',
      '1 pengguna: pemilik akun',
    ],
    cta: 'Mulai Sendiri',
  },
  {
    id: 'personal_pro',
    tierLabel: 'Tingkat 2',
    name: 'UMKM Menengah',
    scaleTag: 'Skala Berkembang',
    audience: 'Untuk usaha yang mulai bekerja bersama tim dan perlu mengelola pekerjaan serta stok.',
    accessLabel: '100% Gratis',
    cadence: 'Akses Terbuka',
    workspaceTypes: ['personal', 'business'],
    maxWorkspaces: 2,
    maxSkus: null,
    advancedAnalytics: false,
    maxMembersPerWorkspace: 4,
    teamManagement: true,
    solvedCase: 'Menyatukan workspace pribadi dan usaha dengan tim kecil.',
    limits: [
      'Maksimal 2 workspace: Personal dan Bisnis',
      'Maksimal 4 anggota per workspace, termasuk pemilik',
      'Pengaturan tim, undangan, dan pembagian peran',
      'Operasional bisnis, inventaris, dan keuangan',
    ],
    cta: 'Pakai untuk Tim Kecil',
  },
  {
    id: 'business',
    tierLabel: 'Tingkat 3',
    name: 'UMKM Besar & Multi-Unit',
    scaleTag: 'Skala Ekspansi',
    audience: 'Untuk UMKM berkembang yang mengelola beberapa unit dan pembagian kerja lebih terstruktur.',
    accessLabel: '100% Gratis',
    cadence: 'Akses Terbuka',
    highlight: true,
    workspaceTypes: ['personal', 'business', 'organization'],
    maxWorkspaces: null,
    maxSkus: null,
    advancedAnalytics: true,
    maxMembersPerWorkspace: 6,
    teamManagement: true,
    solvedCase: 'Mengatur beberapa workspace dan tanggung jawab lintas unit.',
    limits: [
      'Semua jenis workspace: Personal, Bisnis, dan Organisasi',
      'Maksimal 6 anggota pada setiap workspace',
      'Pembagian peran dan pengelolaan tim lintas unit',
      'Analitik lanjutan serta ringkasan operasional',
    ],
    cta: 'Kelola Beberapa Unit',
  },
  {
    id: 'enterprise',
    tierLabel: 'Tingkat 4',
    name: 'Korporasi & Instansi',
    scaleTag: 'Skala Lintas Divisi',
    audience: 'Untuk organisasi besar yang memerlukan kontrol akses dan koordinasi sampai 50 orang per unit.',
    accessLabel: '100% Gratis',
    cadence: 'Semua Fitur Terbuka',
    workspaceTypes: ['personal', 'business', 'organization'],
    maxWorkspaces: null,
    maxSkus: null,
    advancedAnalytics: true,
    maxMembersPerWorkspace: 50,
    teamManagement: true,
    solvedCase: 'Menyatukan koordinasi dan pengelolaan anggota dalam organisasi besar.',
    limits: [
      'Semua jenis workspace dan fitur pengelolaan',
      'Maksimal 50 anggota pada setiap workspace',
      'Kontrol peran, log audit, dan koordinasi lintas divisi',
      'Analitik dan ringkasan untuk pemantauan organisasi',
    ],
    cta: 'Kelola Organisasi Besar',
  },
];

export function getTierMeta(plan: SubscriptionPlan): FeatureTierMeta {
  return FEATURE_TIERS.find((t) => t.id === plan) ?? FEATURE_TIERS[0];
}
