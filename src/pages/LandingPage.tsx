import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Check,
  ChevronDown,
  Layers,
  Package,
  ShieldCheck,
  Wallet,
  Menu,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { FEATURE_TIERS } from '../lib/tiers.ts';
import type { SubscriptionPlan } from '../types/saturia.ts';
import { EcosystemScene3D } from '../components/EcosystemScene3D.tsx';
import { UserGrowthChart } from '../components/Charts.tsx';
import type { StatPillarDatum } from '../components/StatsScene3D.tsx';
import { ModalDialog, RevealBlock, TiltCard3D } from '../components/MotionPrimitives.tsx';
import { SaturiaLogo } from '../components/SaturiaLogo.tsx';

export type AuthRouteMode = 'login' | 'register';

interface LandingPageProps {
  onNavigateAuth: (mode: AuthRouteMode, plan?: SubscriptionPlan) => void;
  onEnterApp?: () => void;
  isAuthenticated: boolean;
}

type CaseScaleId = 'umkm_kecil' | 'umkm_menengah' | 'umkm_besar' | 'korporasi';

interface ScaleCaseStudy {
  id: CaseScaleId;
  label: string;
  tierPlan: SubscriptionPlan;
  badge: string;
  headline: string;
  painPoint: string;
  mechanism: string;
  outcomeSummary: string;
  pillars: StatPillarDatum[];
}

interface PublicStats {
  activeUsers: number;
  activeWorkspaces: number;
  registrationsByMonth: { label: string; count: number }[];
}

const SCALE_CASE_STUDIES: ScaleCaseStudy[] = [
  {
    id: 'umkm_kecil',
    label: 'UMKM Kecil',
    tierPlan: 'free',
    badge: 'Skala 1 · Usaha Mikro & Perintis',
    headline: 'Memisahkan kas pribadi dengan kas usaha serta mencegah stok habis mendadak.',
    painPoint:
      'Pelaku UMKM kecil sering mencampur uang harian keluarga dengan modal usaha dan terlambat menyadari bahan baku habis saat pesanan datang.',
    mechanism:
      'Satu akun memisahkan Workspace Personal dan Workspace Operasional secara ketat, lengkap dengan peringatan batas stok minimum otomatis.',
    outcomeSummary: 'Pencatatan kas tertib sejak hari pertama tanpa perlu spreadsheet rumit.',
    pillars: [
      {
        id: 'kas',
        label: 'Ketertiban Arus Kas Terpisah',
        shortLabel: 'Arus Kas',
        value: 88,
        displayValue: '+88%',
        problemSolved: 'Kas usaha tidak lagi tercampur',
        detail: 'Pemisahan buku kas personal dan usaha mengurangi kebocoran pencatatan harian hingga 88%.',
        colorHex: '#6D28D9',
      },
      {
        id: 'stok',
        label: 'Kesiapan Stok Bahan Baku',
        shortLabel: 'Stok Aman',
        value: 82,
        displayValue: '+82%',
        problemSolved: 'Deteksi dini stok menipis',
        detail: 'Notifikasi otomatis muncul seketika saat jumlah unit menyentuh ambang batas minimum.',
        colorHex: '#F97316',
      },
      {
        id: 'waktu',
        label: 'Efisiensi Pencatatan Harian',
        shortLabel: 'Hemat Waktu',
        value: 76,
        displayValue: '3.2x',
        problemSolved: 'Rekap harian jauh lebih cepat',
        detail: 'Tugas operasional, catatan kas, dan target harian terpusat pada satu halaman ringkasan.',
        colorHex: '#8B5CF6',
      },
      {
        id: 'jejak',
        label: 'Keterlacakan Transaksi',
        shortLabel: 'Akuntabilitas',
        value: 84,
        displayValue: '100%',
        problemSolved: 'Setiap pemasukan & beban tercatat',
        detail: 'Seluruh aktivitas keluar-masuk kas dan pergerakan barang tersimpan kronologis.',
        colorHex: '#FB923C',
      },
    ],
  },
  {
    id: 'umkm_menengah',
    label: 'UMKM Menengah',
    tierPlan: 'personal_pro',
    badge: 'Skala 2 · Usaha Berkembang & Produksi',
    headline: 'Menghubungkan alur permintaan kerja langsung ke stok gudang dan anggaran tim.',
    painPoint:
      'Saat volume kerja naik, tim produksi, gudang, dan keuangan sering berbeda catatan sehingga terjadi selisih stok dan keterlambatan kirim.',
    mechanism:
      'Pembuatan atau pembaruan pesanan kerja langsung mengurangi stok secara atomik, membuat buku besar pergerakan barang, dan membukukan kas saat selesai.',
    outcomeSummary: 'Sinkronisasi real-time antara tim operasional, pemasok, dan bagian keuangan.',
    pillars: [
      {
        id: 'kas',
        label: 'Akurasi Anggaran & Piutang',
        shortLabel: 'Kontrol Anggaran',
        value: 91,
        displayValue: '91%',
        problemSolved: 'Pantau plafon anggaran per divisi',
        detail: 'Setiap pengeluaran kategori langsung dibandingkan dengan batas anggaran bulanan secara otomatis.',
        colorHex: '#6D28D9',
      },
      {
        id: 'stok',
        label: 'Sinkronisasi Pesanan ke Gudang',
        shortLabel: 'Sinkron Stok',
        value: 95,
        displayValue: '95%',
        problemSolved: 'Nol selisih antara order & gudang',
        detail: 'Pembatalan atau pemenuhan pesanan langsung menyesuaikan stok tanpa input ganda.',
        colorHex: '#F97316',
      },
      {
        id: 'waktu',
        label: 'Kecepatan Eksekusi Proyek',
        shortLabel: 'Alur Kanban',
        value: 84,
        displayValue: '+84%',
        problemSolved: 'Tenggat & beban tim terpantau',
        detail: 'Papan Kanban, estimasi menit kerja, dan pelacak progres menjaga proyek tepat waktu.',
        colorHex: '#8B5CF6',
      },
      {
        id: 'jejak',
        label: 'Ketepatan Pemasok (Lead Time)',
        shortLabel: 'Rantai Pasok',
        value: 87,
        displayValue: '+87%',
        problemSolved: 'Perencanaan restok lebih presisi',
        detail: 'Data waktu kirim pemasok membantu tim mengeksekusi pengadaan sebelum stok kritis.',
        colorHex: '#FB923C',
      },
    ],
  },
  {
    id: 'umkm_besar',
    label: 'UMKM Besar',
    tierPlan: 'business',
    badge: 'Skala 3 · Multi-Cabang & Rantai Pasok',
    headline: 'Mengorkestrasi banyak unit kerja dengan kontrol peran ketat dalam satu akun.',
    painPoint:
      'Usaha skala besar rentan terhadap kebocoran hak akses, staf gudang dapat mengubah laporan kas, atau cabang sulit diawasi serentak.',
    mechanism:
      'Arsitektur Satu Akun Banyak Workspace dengan RBAC server-side memisahkan hak akses Pemilik, Manajer, Keuangan, dan Staf Inventaris.',
    outcomeSummary: 'Satu pimpinan dapat memantau banyak unit usaha dengan isolasi data yang aman.',
    pillars: [
      {
        id: 'kas',
        label: 'Konsolidasi Arus Kas Unit',
        shortLabel: 'Kas Multi-Unit',
        value: 94,
        displayValue: '94%',
        problemSolved: 'Arus kas tiap cabang terisolasi rapi',
        detail: 'Laporan keuangan tiap unit berdiri sendiri tanpa risiko tercampur antarcabang.',
        colorHex: '#6D28D9',
      },
      {
        id: 'stok',
        label: 'Kontrol Rantai Pasok Terpusat',
        shortLabel: 'Stok Multi-SKU',
        value: 93,
        displayValue: '93%',
        problemSolved: 'Pelacakan stok lintas pemasok',
        detail: 'Audit mutasi stok mencatat pelaku, alasan, dan waktu perubahan di setiap cabang.',
        colorHex: '#F97316',
      },
      {
        id: 'waktu',
        label: 'Kinerja Koordinasi Lintas Tim',
        shortLabel: 'Sinergi Tim',
        value: 89,
        displayValue: '+89%',
        problemSolved: 'Pembagian tugas berbasis peran',
        detail: 'Setiap anggota hanya melihat dan mengeksekusi modul sesuai wewenangnya.',
        colorHex: '#8B5CF6',
      },
      {
        id: 'jejak',
        label: 'Kemitraan Terverifikasi',
        shortLabel: 'Mitra B2B',
        value: 90,
        displayValue: '90%',
        problemSolved: 'Kolaborasi rantai pasok tepercaya',
        detail: 'Unit usaha terverifikasi terhubung dalam Jejaring Mitra untuk pasokan kolektif.',
        colorHex: '#FB923C',
      },
    ],
  },
  {
    id: 'korporasi',
    label: 'Korporasi & Instansi',
    tierPlan: 'enterprise',
    badge: 'Skala 4 · Lembaga, Koperasi Induk & Korporasi',
    headline: 'Tata kelola lintas departemen, transparansi audit, dan pembinaan mitra binaan.',
    painPoint:
      'Korporasi dan instansi pembina UMKM menghadapi silo data antardepartemen serta sulitnya melacak jejak audit dan program pembinaan mitra.',
    mechanism:
      'Workspace Organisasi mengelola struktur departemen & log audit lengkap, sementara Workspace Komunitas menjalankan agenda pembinaan dan forum resmi.',
    outcomeSummary: 'Transparansi tata kelola menyeluruh dari tingkat pengambil keputusan hingga unit binaan.',
    pillars: [
      {
        id: 'kas',
        label: 'Transparansi Realisasi Anggaran',
        shortLabel: 'Tata Kelola Kas',
        value: 96,
        displayValue: '96%',
        problemSolved: 'Pengawasan plafon & pertanggungjawaban',
        detail: 'Setiap realisasi anggaran dan piutang/utang tercatat lengkap untuk review berkala.',
        colorHex: '#6D28D9',
      },
      {
        id: 'stok',
        label: 'Akuntabilitas Aset & Distribusi',
        shortLabel: 'Aset & Logistik',
        value: 94,
        displayValue: '94%',
        problemSolved: 'Distribusi logistik teraudit penuh',
        detail: 'Setiap alokasi aset dan barang keluar memiliki referensi proyek atau instansi terkait.',
        colorHex: '#F97316',
      },
      {
        id: 'waktu',
        label: 'Koordinasi Lintas Departemen',
        shortLabel: 'Lintas Divisi',
        value: 92,
        displayValue: '+92%',
        problemSolved: 'Menghapus silo antarbidang kerja',
        detail: 'Departemen operasional, keuangan, dan pembinaan bergerak pada satu peta proyek terpadu.',
        colorHex: '#8B5CF6',
      },
      {
        id: 'jejak',
        label: 'Kepatuhan & Jejak Audit',
        shortLabel: 'Audit 100%',
        value: 98,
        displayValue: '98%',
        problemSolved: 'Rekam jejak aksi tingkat server',
        detail: 'Log audit merekam aktor, waktu, entitas, dan ringkasan setiap perubahan data penting.',
        colorHex: '#FB923C',
      },
    ],
  },
];

const MODULE_DESCRIPTIONS: Record<string, { headline: string; solve: string }> = {
  Produktivitas: {
    headline: 'Papan Kanban, Target & Pelacakan Waktu',
    solve: 'Menjaga tim UMKM hingga instansi tetap fokus pada tenggat tanpa mencampur tugas pribadi dan organisasi.',
  },
  Operasional: {
    headline: 'Alur Kerja Unit, Pemasok & Pemenuhan',
    solve: 'Mencatat permintaan kerja, stok, pemasok, dan status pemenuhan dalam satu alur yang rapi.',
  },
  Keuangan: {
    headline: 'Buku Kas, Anggaran & Piutang/Utang',
    solve: 'Menghilangkan kebiasaan kas tercampur dan memberi visibilitas real-time terhadap batas anggaran.',
  },
  Inventaris: {
    headline: 'Buku Besar Stok & Peringatan Minimum',
    solve: 'Menghitung otomatis pergerakan barang masuk/keluar dan mencegah kekosongan bahan baku mendadak.',
  },
};

const ECOSYSTEM_MODULES = [
  {
    id: 'Produktivitas',
    title: 'Workspace Produktivitas',
    icon: Layers,
    spanClass: 'lg:col-span-1',
    summary:
      'Tugas, proyek, papan Kanban interaktif, kalender tenggat, target terukur, dan pelacakan waktu dalam satu ruang kerja terisolasi.',
    details: [
      'Eksekusi proyek multi-tampilan dengan papan Kanban, daftar tugas, dan kalender tenggat.',
      'Pelacakan progres target dengan satuan ukur dan catatan durasi kerja.',
      'Terpisah per workspace agar agenda pribadi tidak bercampur dengan operasional instansi.',
    ],
    accent: 'purple',
  },
  {
    id: 'Operasional',
    title: 'Operasional & Rantai Pasok',
    icon: Briefcase,
    spanClass: 'lg:col-span-1',
    summary:
      'Kelola profil usaha, daftar pelanggan dan pemasok, serta permintaan kerja dalam satu workspace.',
    details: [
      'Pemetaan pemasok lengkap dengan catatan waktu kirim (lead time) dan kategori pasok.',
      'Siklus pemenuhan kerja transparan (Menunggu, Diproses, Selesai, Dibatalkan).',
      'Data operasional tetap berada di dalam workspace usaha Anda.',
    ],
    accent: 'orange',
  },
  {
    id: 'Keuangan',
    title: 'Tata Kelola Keuangan',
    icon: Wallet,
    spanClass: 'lg:col-span-1',
    summary:
      'Catat pemasukan, pengeluaran, plafon anggaran kategori, arus kas bersih, piutang, dan utang secara akurat.',
    details: [
      'Pencatatan kas otomatis saat siklus pemenuhan unit diselesaikan.',
      'Anggaran kategori dengan indikator serapan anggaran secara langsung.',
      'Pelacakan piutang dan utang dengan pencatatan pelunasan satu klik.',
    ],
    accent: 'purple',
  },
  {
    id: 'Inventaris',
    title: 'Inventaris & Akuntabilitas Stok',
    icon: Package,
    spanClass: 'lg:col-span-1',
    summary:
      'Buku besar stok real-time dengan stok masuk, keluar, penyesuaian opname, serta peringatan stok menipis otomatis.',
    details: [
      'Pembaruan stok atomik setiap kali permintaan kerja dibuat atau dibatalkan.',
      'Riwayat audit lengkap setiap pergerakan stok beserta pelaku dan alasannya.',
      'Peringatan dini otomatis saat stok turun di bawah ambang minimum.',
    ],
    accent: 'orange',
  },
  {
    id: 'Analitik',
    title: 'Laporan & Wawasan',
    icon: BarChart3,
    spanClass: 'lg:col-span-1',
    summary:
      'Grafik sederhana untuk melihat tugas, proyek, dan kondisi keuangan berdasarkan catatan workspace.',
    details: [
      'Pilih rentang waktu 7, 30, atau 90 hari.',
      'Grafik memakai data yang benar-benar dicatat pada workspace Anda.',
      'Penjelasan singkat membantu membaca angka dan menentukan langkah berikutnya.',
    ],
    accent: 'purple',
  },
];

const FAQS = [
  {
    q: 'Apakah seluruh fitur dan tingkatan skala di SATURIA benar-benar gratis?',
    a: 'Ya, semua tingkat dapat digunakan tanpa biaya. Batas workspace dan jumlah anggota berbeda agar paketnya sesuai dengan kebutuhan usaha Anda.',
  },
  {
    q: 'Mengapa SATURIA tidak difokuskan sebagai platform jual beli / e-commerce?',
    a: 'SATURIA berfokus pada pekerjaan di dalam usaha atau organisasi Anda: tugas, stok, operasional, dan pencatatan keuangan.',
  },
  {
    q: 'Bagaimana cara kerja konsep "Satu Akun, Banyak Workspace"?',
    a: 'Satu akun dapat memiliki beberapa ruang kerja sesuai tingkat paket. Data tugas, stok, keuangan, dan anggota tetap terpisah di setiap workspace.',
  },
  {
    q: 'Bagaimana keamanan pembagian tugas antaranggota tim dijaga?',
    a: 'SATURIA menerapkan Role-Based Access Control (RBAC) di sisi server. Anda dapat menunjuk Pemilik, Manajer, Staf Keuangan, Staf Inventaris, atau Pengamat di tiap workspace sehingga setiap anggota hanya mengakses modul sesuai tanggung jawabnya.',
  },
];

export function LandingPage({ onNavigateAuth, onEnterApp, isAuthenticated }: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeModule3D, setActiveModule3D] = useState<string>('Produktivitas');
  const [selectedModuleModal, setSelectedModuleModal] = useState<(typeof ECOSYSTEM_MODULES)[number] | null>(null);

  // Interactive 3D Statistics & Case Study Lab
  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);

  // FAQ & Legal
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'contact' | null>(null);
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    let active = true;
    let requestPending = false;
    const loadStats = () => {
      if (requestPending || document.visibilityState === 'hidden') return;
      requestPending = true;
      apiFetch<PublicStats>('/api/public/stats', { cache: 'no-store' })
        .then((stats) => {
          if (active) {
            setPublicStats(stats);
            setStatsError(null);
          }
        })
        .catch((err) => {
          if (active) setStatsError(err instanceof Error ? err.message : 'Statistik pengguna tidak dapat dimuat.');
        })
        .finally(() => {
          requestPending = false;
        });
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') loadStats();
    };

    loadStats();
    const timer = window.setInterval(loadStats, 15_000);
    window.addEventListener('focus', loadStats);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', loadStats);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  const active3DDesc = MODULE_DESCRIPTIONS[activeModule3D] ?? MODULE_DESCRIPTIONS.Produktivitas;

  return (
    <div className="min-h-screen bg-[#FAF9FF] text-[#171329]">
      {/* Header Sticky 3 Zona Strict Top Bar Contract */}
      <header
        className={`sticky top-0 z-40 transition-all duration-200 ${
          scrolled ? 'glass-nav border-b border-[#EDE9FE] shadow-xs' : 'bg-[#FAF9FF]/95'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8 py-3.5">
          {/* Zona 1: Logo Bersih */}
          <a href="#home" className="focus-visible:outline-2 focus-visible:outline-[#6D28D9] rounded-lg">
            <SaturiaLogo />
          </a>

          {/* Zona 2: 5 Tautan Navigasi Satu Baris */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#77748A]" aria-label="Navigasi Utama">
            <a href="#home" className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0">
              Beranda
            </a>
            <a href="#statistik-pengguna" className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0">
              Statistik Pengguna
            </a>
            <a href="#features" className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0">
              Modul
            </a>
            <a href="#solutions" className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0">
              Skala Kasus
            </a>
          </nav>

          {/* Zona 3: Aksi Utama */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            {isAuthenticated && onEnterApp ? (
              <button
                type="button"
                onClick={onEnterApp}
                className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                Buka Workspace
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('login')}
                  className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#171329] hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0"
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('register')}
                  className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 transition-colors whitespace-nowrap shrink-0 shadow-xs"
                >
                  Mulai Gratis
                </button>
              </>
            )}
          </div>

          {/* Tombol Drawer Mobile */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl border border-[#EDE9FE] bg-white text-[#171329]"
            aria-label="Buka menu navigasi"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Drawer Mobile */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#EDE9FE] bg-white px-4 py-4 space-y-2">
            {[
              { label: 'Beranda', href: '#home' },
              { label: 'Statistik Pengguna', href: '#statistik-pengguna' },
              { label: 'Modul', href: '#features' },
              { label: 'Skala Kasus', href: '#solutions' },
            ].map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-[#171329] hover:bg-[#FAF9FF]"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-3 border-t border-slate-100 flex items-center gap-3">
              {isAuthenticated && onEnterApp ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onEnterApp();
                  }}
                  className="w-full rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Buka Workspace
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateAuth('login');
                    }}
                    className="flex-1 rounded-xl border border-[#EDE9FE] px-4 py-2.5 text-sm font-semibold text-[#171329]"
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateAuth('register');
                    }}
                    className="flex-1 rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Mulai Gratis
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* HERO SECTION */}
      <section id="home" className="relative overflow-hidden pt-10 pb-16 lg:pt-14 lg:pb-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-[440px] w-[440px] rounded-full bg-gradient-to-br from-[#EDE9FE] via-[#FFEDD5]/60 to-transparent blur-3xl opacity-75"
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            {/* Editorial Copy Kiri */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 space-y-6"
            >
              <p className="text-sm font-semibold text-[#6D28D9]">
                SATURIA · Ekosistem Produktivitas & Tata Kelola Terpadu (100% Gratis)
              </p>

              <h1
                className="font-display font-extrabold tracking-tight text-[#171329] leading-[1.08]"
                style={{ fontSize: 'clamp(2.2rem, 3.85vw, 3.5rem)', textWrap: 'balance' }}
              >
                Satu Platform untuk Menuntaskan Kasus Operasional UMKM hingga Instansi.
              </h1>

              <p className="max-w-xl text-base sm:text-lg text-[#77748A] leading-relaxed">
                Rapikan arus kas, kendalikan stok, dan selaraskan tugas dalam satu workspace yang khusus untuk usaha atau organisasi Anda.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => (isAuthenticated && onEnterApp ? onEnterApp() : onNavigateAuth('register'))}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 transition-all whitespace-nowrap shrink-0"
                >
                  <span>{isAuthenticated ? 'Masuk ke Workspace' : 'Mulai Gunakan Gratis'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#statistik-pengguna"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#DDD6FE] bg-white px-6 py-3.5 text-sm font-semibold text-[#3B0764] hover:border-[#6D28D9] hover:bg-[#FAF9FF] transition-colors whitespace-nowrap shrink-0"
                >
                  Lihat Pertumbuhan Pengguna
                </a>
              </div>

              {/* Zero-pill inline metadata */}
              <div className="pt-4 border-t border-[#EDE9FE] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#77748A]">
                <span>Satu Akun · Banyak Workspace</span>
                <span aria-hidden="true">·</span>
                <span>Bukan Platform Jual Beli</span>
                <span aria-hidden="true">·</span>
                <span>4 Skala Kapabilitas Gratis Terbuka</span>
              </div>
            </motion.div>

            {/* Ekosistem 3D Interaktif */}
            <div className="lg:col-span-6 relative">
              <div className="relative rounded-3xl border border-[#EDE9FE] bg-gradient-to-br from-white via-[#FAF9FF] to-[#FFEDD5]/40 p-3 sm:p-4 shadow-sm">
                <EcosystemScene3D
                  activeModule={activeModule3D}
                  onSelectModule={(lbl) => setActiveModule3D(lbl)}
                />

                {/* Clean Solid Module Readout + Selector (no backdrop-blur over WebGL) */}
                <div className="mt-2 rounded-2xl border border-[#EDE9FE] bg-white p-3.5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F97316]">
                        Modul Terpilih: {activeModule3D}
                      </p>
                      <p className="font-display text-sm font-bold text-[#171329]">{active3DDesc.headline}</p>
                    </div>
                    <p className="text-xs text-[#77748A] sm:max-w-xs sm:text-right leading-snug">
                      {active3DDesc.solve}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {['Produktivitas', 'Operasional', 'Keuangan', 'Inventaris'].map((mod) => {
                      const active = activeModule3D === mod;
                      return (
                        <button
                          key={mod}
                          type="button"
                          onClick={() => setActiveModule3D(mod)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#6D28D9] text-white'
                              : 'bg-[#FAF9FF] text-[#77748A] hover:bg-[#EDE9FE]/60 hover:text-[#3B0764]'
                          }`}
                        >
                          {mod}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BAGIAN 01: PERTUMBUHAN PENGGUNA */}
      <section id="statistik-pengguna" className="py-16 lg:py-24 bg-[#171329] text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-20 h-[420px] w-[420px] rounded-full bg-[#6D28D9]/25 blur-3xl"
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#FB923C]">01. Pertumbuhan Pengguna SATURIA</p>
              <h2
                className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                Lihat perkembangan pengguna dan workspace dari waktu ke waktu.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-purple-100/80">
                Grafik menampilkan akun aktif baru yang benar-benar terdaftar setiap bulan. Angka diperbarui otomatis dan bukan data simulasi.
              </p>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 rounded-3xl border border-white/15 bg-[#20183B] p-5 sm:p-7">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-white">Akun baru per bulan</h3>
                  <p className="mt-1 text-xs text-purple-100/70">6 bulan terakhir · diperbarui setiap 15 detik</p>
                </div>
                {statsError && <p className="text-xs text-orange-200">{statsError}</p>}
              </div>
              <UserGrowthChart data={publicStats?.registrationsByMonth ?? []} />
            </div>
            <div className="lg:col-span-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <div className="rounded-3xl border border-white/15 bg-white/[0.05] p-6">
                <p className="text-xs font-medium text-purple-100/75">Pengguna aktif</p>
                <p className="mt-2 font-display text-4xl font-extrabold text-white tabular-nums">
                  {publicStats?.activeUsers.toLocaleString('id-ID') ?? 'Belum tersedia'}
                </p>
                <p className="mt-1 text-xs text-purple-100/65">Akun yang dapat menggunakan SATURIA</p>
              </div>
              <div className="rounded-3xl border border-white/15 bg-white/[0.05] p-6">
                <p className="text-xs font-medium text-purple-100/75">Workspace aktif</p>
                <p className="mt-2 font-display text-4xl font-extrabold text-[#FB923C] tabular-nums">
                  {publicStats?.activeWorkspaces.toLocaleString('id-ID') ?? 'Belum tersedia'}
                </p>
                <p className="mt-1 text-xs text-purple-100/65">Ruang kerja yang sedang dikelola pengguna</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BAGIAN 02: ARSITEKTUR 7 MODUL TERPADU (ASYMMETRIC BENTO GRID) */}
      <section id="features" className="py-16 lg:py-24 bg-white border-b border-[#EDE9FE]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="max-w-2xl">
            <p className="text-sm font-semibold text-[#F97316]">02. Alat Kerja Terpadu</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#171329]">
              Semua pekerjaan penting tertata dalam satu tempat.
            </h2>
            <p className="mt-3 text-base text-[#77748A]">
              Setiap modul dirancang untuk menyederhanakan kerja harian tanpa bahasa teknis yang membingungkan dan tanpa fitur komersial yang mengganggu fokus tim.
            </p>
          </RevealBlock>

          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 xl:gap-5">
            {ECOSYSTEM_MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              const isOrange = mod.accent === 'orange';
              return (
                <RevealBlock key={mod.id} delay={idx * 0.04} className={mod.spanClass}>
                  <TiltCard3D className="h-full min-h-[280px] rounded-2xl border border-[#EDE9FE] bg-[#FAF9FF]/70 p-5 hover:border-[#8B5CF6] hover:bg-white transition-colors flex flex-col justify-between xl:p-6">
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                            isOrange ? 'bg-[#FFEDD5] text-[#F97316]' : 'bg-[#EDE9FE] text-[#6D28D9]'
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="text-xs font-mono text-[#77748A] tabular-nums">0{idx + 1}</span>
                      </div>
                      <h3 className="mt-5 font-display text-lg font-bold text-[#171329]">{mod.title}</h3>
                      <p className="mt-2 text-sm text-[#77748A] leading-relaxed">{mod.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedModuleModal(mod)}
                      className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D28D9] hover:text-[#F97316] transition-colors w-fit"
                    >
                      <span>Lihat Mekanisme Kerja</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </TiltCard3D>
                </RevealBlock>
              );
            })}
          </div>
        </div>
      </section>

      {/* BAGIAN 03: TINGKATAN KAPABILITAS GRATIS UNTUK 4 SKALA KASUS */}
      <section id="solutions" className="py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#6D28D9]">03. Skala Kapabilitas Gratis & Terbuka</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#171329]">
                Tingkatan terstruktur untuk setiap fase pertumbuhan semuanya 100% gratis.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#77748A]">
                Fitur dasar tersedia untuk semua. Pilih paket berdasarkan jenis workspace dan jumlah orang yang perlu bekerja bersama.
              </p>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {FEATURE_TIERS.map((tier) => (
              <div
                key={tier.id}
                className={`flex flex-col justify-between rounded-2xl border p-6 transition-colors ${
                  tier.highlight
                    ? 'border-[#F97316] bg-white shadow-sm'
                    : 'border-[#EDE9FE] bg-white hover:border-[#8B5CF6]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-[#6D28D9]">{tier.tierLabel}</span>
                    <span
                      className={`text-xs font-semibold ${
                        tier.highlight ? 'text-[#F97316]' : 'text-[#16A34A]'
                      }`}
                    >
                      {tier.accessLabel}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-bold text-[#171329]">{tier.name}</h3>
                  <p className="mt-1 text-xs text-[#77748A] leading-relaxed">{tier.audience}</p>
                  <p className="mt-3 rounded-lg bg-[#EDE9FE]/60 px-3 py-2 text-xs font-semibold text-[#3B0764]">
                    {tier.maxWorkspaces === null ? 'Workspace tanpa batas' : `${tier.maxWorkspaces} workspace`}
                    {' · '}
                    {tier.teamManagement
                      ? `${tier.maxMembersPerWorkspace} anggota per workspace`
                      : '1 pengguna, tanpa fitur tim'}
                  </p>

                  <div className="mt-4 rounded-xl bg-[#FAF9FF] border border-[#EDE9FE] p-3">
                    <p className="text-[11px] font-semibold text-[#6D28D9]">Kasus yang Diselesaikan</p>
                    <p className="mt-0.5 text-xs text-[#171329] leading-snug">{tier.solvedCase}</p>
                  </div>

                  <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4">
                    {tier.limits.map((lim) => (
                      <li key={lim} className="flex items-start gap-2 text-xs text-[#171329] leading-relaxed">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6D28D9]" />
                        <span>{lim}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateAuth('register', tier.id)}
                  className={`mt-6 w-full rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
                    tier.highlight
                      ? 'bg-[#F97316] text-white hover:bg-orange-600'
                      : 'bg-[#EDE9FE] text-[#3B0764] hover:bg-[#6D28D9] hover:text-white'
                  }`}
                >
                  {tier.cta}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* BAGIAN 05: FAQ */}
      <section id="about" className="py-16 lg:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-sm font-semibold text-[#F97316]">05. Pertanyaan Umum</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#171329]">
              Dirancang untuk Menolong Operasional Nyata, Bukan Sekadar Katalog.
            </h2>
          </div>

          <div className="mt-10 divide-y divide-[#EDE9FE] rounded-2xl border border-[#EDE9FE] bg-white">
            {FAQS.map((item, i) => {
              const open = openFaqIdx === i;
              return (
                <div key={item.q} className="p-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? null : i)}
                    className="flex w-full items-center justify-between gap-4 text-left"
                    aria-expanded={open}
                  >
                    <span className="font-display text-base font-semibold text-[#171329]">{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#6D28D9] transition-transform ${open ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {open && <p className="mt-3 text-sm text-[#77748A] leading-relaxed">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#EDE9FE] bg-[#171329] text-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <SaturiaLogo light />
              <p className="mt-3 max-w-sm text-sm text-purple-100/75 leading-relaxed">
                SATURIA membantu usaha dan organisasi mengelola tugas, operasional, keuangan, dan inventaris dalam workspace yang terpisah.
              </p>
            </div>
            <div>
              <h4 className="font-display text-sm font-semibold text-white">Navigasi</h4>
              <ul className="mt-3 space-y-2 text-sm text-purple-100/75">
                <li><a href="#statistik-pengguna" className="hover:text-white">Statistik Pengguna</a></li>
                <li><a href="#features" className="hover:text-white">Modul Ekosistem</a></li>
                <li><a href="#solutions" className="hover:text-white">Skala Kasus</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-display text-sm font-semibold text-white">Tata Kelola</h4>
              <ul className="mt-3 space-y-2 text-sm text-purple-100/75">
                <li>
                  <button type="button" onClick={() => setLegalModal('contact')} className="hover:text-white">
                    Hubungi Tim
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setLegalModal('privacy')} className="hover:text-white">
                    Keamanan & Privasi
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setLegalModal('terms')} className="hover:text-white">
                    Pedoman Penggunaan
                  </button>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-10 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-purple-100/60">
            <p>© {new Date().getFullYear()} Ekosistem SATURIA. Terbuka & Gratis untuk UMKM dan Instansi.</p>
            <p>Satu Platform, Solusi Operasional Terpadu.</p>
          </div>
        </div>
      </footer>

      {/* Modal Detail Modul */}
      <ModalDialog
        open={Boolean(selectedModuleModal)}
        title={selectedModuleModal?.title ?? ''}
        subtitle="Mekanisme Modul Terpadu SATURIA"
        onClose={() => setSelectedModuleModal(null)}
      >
        {selectedModuleModal && (
          <div className="space-y-4">
            <p className="text-sm text-[#77748A] leading-relaxed">{selectedModuleModal.summary}</p>
            <ul className="space-y-2.5 border-t border-slate-100 pt-4">
              {selectedModuleModal.details.map((d) => (
                <li key={d} className="flex items-start gap-2.5 text-sm text-[#171329]">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
                  <span>{d}</span>
                </li>
              ))}
            </ul>
            <div className="pt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedModuleModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-[#171329]"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedModuleModal(null);
                  onNavigateAuth('register');
                }}
                className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
              >
                Coba di Workspace
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Modal Kontak / Privasi / Ketentuan */}
      <ModalDialog
        open={Boolean(legalModal)}
        title={
          legalModal === 'privacy'
            ? 'Keamanan & Privasi Data SATURIA'
            : legalModal === 'terms'
              ? 'Pedoman Penggunaan Ekosistem'
              : 'Hubungi Tim SATURIA'
        }
        onClose={() => {
          setLegalModal(null);
          setContactSent(false);
        }}
      >
        {legalModal === 'contact' ? (
          contactSent ? (
            <div className="space-y-4">
              <p className="text-sm text-[#16A34A] font-medium">
                Terima kasih. Pesan Anda telah diterima oleh tim pengelola SATURIA.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLegalModal(null);
                  setContactSent(false);
                }}
                className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white"
              >
                Selesai
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setContactSent(true);
              }}
              className="space-y-3"
            >
              <input
                required
                placeholder="Email Anda"
                type="email"
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
              />
              <textarea
                required
                rows={3}
                placeholder="Ceritakan tantangan operasional UMKM atau instansi Anda..."
                className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
              />
              <button type="submit" className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white">
                Kirim Pesan
              </button>
            </form>
          )
        ) : legalModal === 'privacy' ? (
          <div className="space-y-3 text-sm text-[#77748A] leading-relaxed">
            <p>
              SATURIA menerapkan isolasi data antar-workspace secara ketat. Transaksi kas, daftar pemasok, dan tugas internal hanya dapat diakses oleh anggota terautentikasi sesuai peran pada workspace terkait.
            </p>
            <p>Kata sandi diacak dengan salt dan diolah dengan hash di server menggunakan scrypt sebelum disimpan.</p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-[#77748A] leading-relaxed">
            <p>
              SATURIA disediakan untuk mendukung tata kelola operasional UMKM, organisasi, dan instansi. Pengguna diharapkan menjaga keakuratan data yang dicatat dan hanya mengundang anggota yang berhak mengakses workspace.
            </p>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
