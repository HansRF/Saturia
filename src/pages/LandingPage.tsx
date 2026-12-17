import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  Globe,
  Handshake,
  Layers,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
  Wallet,
  Menu,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { FEATURE_TIERS } from '../lib/tiers.ts';
import type { MarketplaceListing, SubscriptionPlan } from '../types/saturia.ts';
import { EcosystemScene3D } from '../components/EcosystemScene3D.tsx';
import { StatsScene3D, type StatPillarDatum } from '../components/StatsScene3D.tsx';
import { ModalDialog, RevealBlock, TiltCard3D } from '../components/MotionPrimitives.tsx';
import { SaturiaLogo } from '../components/SaturiaLogo.tsx';

export type AuthRouteMode = 'login' | 'register' | 'forgot' | 'reset' | 'verify';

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
      'Saat volume kerja naik, tim produksi, gudang, dan keuangan sering berbeda catatan—mengakibatkan selisih stok dan keterlambatan kirim.',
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
      'Usaha skala besar rentan terhadap kebocoran hak akses—staf gudang dapat mengubah laporan kas atau cabang sulit diawasi serentak.',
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

const MODULE_DESCRIPTIONS_3D: Record<string, { headline: string; solve: string }> = {
  Produktivitas: {
    headline: 'Papan Kanban, Target & Pelacakan Waktu',
    solve: 'Menjaga tim UMKM hingga instansi tetap fokus pada tenggat tanpa mencampur tugas pribadi dan organisasi.',
  },
  Operasional: {
    headline: 'Alur Kerja Unit, Pemasok & Pemenuhan',
    solve: 'Menghubungkan permintaan kerja dengan mitra pemasok serta pelacakan status pemenuhan yang rapi.',
  },
  Keuangan: {
    headline: 'Buku Kas, Anggaran & Piutang/Utang',
    solve: 'Menghilangkan kebiasaan kas tercampur dan memberi visibilitas real-time terhadap batas anggaran.',
  },
  Inventaris: {
    headline: 'Buku Besar Stok & Peringatan Minimum',
    solve: 'Menghitung otomatis pergerakan barang masuk/keluar dan mencegah kekosongan bahan baku mendadak.',
  },
  'Jejaring Mitra': {
    headline: 'Direktori Kemitraan & Sinergi Pasok',
    solve: 'Mempertemukan UMKM dengan pemasok, pendamping teknis, dan program kolaborasi instansi (non jual-beli).',
  },
  Komunitas: {
    headline: 'Forum Pembinaan, Pengumuman & Lokakarya',
    solve: 'Wadah resmi bagi asosiasi UMKM, koperasi, dan instansi untuk menyelenggarakan pelatihan serta diskusi.',
  },
};

const ECOSYSTEM_MODULES = [
  {
    id: 'Produktivitas',
    title: 'Workspace Produktivitas',
    icon: Layers,
    spanClass: 'lg:col-span-7',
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
    spanClass: 'lg:col-span-5',
    summary:
      'Kelola profil unit kerja, daftar pemasok, mitra penerima, dan pemenuhan pesanan kerja secara terintegrasi.',
    details: [
      'Pemetaan pemasok lengkap dengan catatan waktu kirim (lead time) dan kategori pasok.',
      'Siklus pemenuhan kerja transparan (Menunggu, Diproses, Selesai, Dibatalkan).',
      'Profil unit terverifikasi yang dapat tampil di Jejaring Kolaborasi Mitra.',
    ],
    accent: 'orange',
  },
  {
    id: 'Keuangan',
    title: 'Tata Kelola Keuangan',
    icon: Wallet,
    spanClass: 'lg:col-span-4',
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
    spanClass: 'lg:col-span-4',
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
    id: 'Jejaring Mitra',
    title: 'Jejaring Kolaborasi Mitra',
    icon: Handshake,
    spanClass: 'lg:col-span-4',
    summary:
      'Direktori kemitraan B2B, pengadaan kolektif, dan pendampingan teknis antar-UMKM serta instansi—bukan etalase jual-beli ritel.',
    details: [
      'Fokus pada kemitraan bahan baku, sinergi distribusi, dan program pendampingan.',
      'Pengajuan proposal kolaborasi terstruktur antar-workspace.',
      'Status verifikasi organisasi yang dikelola langsung oleh admin platform.',
    ],
    accent: 'purple',
  },
  {
    id: 'Komunitas',
    title: 'Komunitas & Pembinaan Instansi',
    icon: Users,
    spanClass: 'lg:col-span-5',
    summary:
      'Bangun forum binaan, publikasikan pengumuman resmi, dan kelola pendaftaran lokakarya pengembangan kapasitas.',
    details: [
      'Diskusi tematik serta papan pengumuman terverifikasi.',
      'Manajemen agenda pelatihan dengan kuota peserta dan pendaftaran satu klik.',
      'Kontrol peran khusus Admin Komunitas dan Anggota.',
    ],
    accent: 'orange',
  },
  {
    id: 'Analitik',
    title: 'Statistik 3D & Wawasan Cerdas',
    icon: BarChart3,
    spanClass: 'lg:col-span-7',
    summary:
      'Visualisasi statistik interaktif 3D dan 2D lintas rentang waktu untuk membaca kesehatan operasional tanpa menebak-nebak.',
    details: [
      'KPI adaptif sesuai tipe Workspace Personal, Bisnis/UMKM, Organisasi, atau Komunitas.',
      'Wawasan berbasis aturan transparan yang dihitung dari data workspace nyata.',
      'Pilar statistik 3D interaktif untuk memetakan progres tugas, arus kas, dan stok.',
    ],
    accent: 'purple',
  },
];

const FAQS = [
  {
    q: 'Apakah seluruh fitur dan tingkatan skala di SATURIA benar-benar gratis?',
    a: 'Ya. Untuk mendukung pertumbuhan UMKM Kecil, Menengah, Besar, hingga Korporasi dan Instansi dalam ekosistem ini, seluruh 4 skala kapabilitas di SATURIA dapat digunakan secara gratis tanpa biaya berlangganan dan tanpa kunci fitur.',
  },
  {
    q: 'Mengapa SATURIA tidak difokuskan sebagai platform jual-beli / e-commerce?',
    a: 'Fokus utama SATURIA adalah membantu menyelesaikan persoalan operasional nyata di belakang layar—seperti kas yang tercampur, stok yang selisih, koordinasi tim lintas divisi, dan tata kelola audit—serta menghubungkan jejaring kemitraan rantai pasok yang sehat.',
  },
  {
    q: 'Bagaimana cara kerja konsep "Satu Akun, Banyak Workspace"?',
    a: 'Anda cukup masuk dengan satu akun SATURIA, lalu dapat membuat ruang kerja terpisah untuk kebutuhan Personal, UMKM/Usaha, Organisasi/Instansi, maupun Komunitas Binaan. Data keuangan, tugas, stok, dan hak akses tiap ruang kerja terisolasi sepenuhnya.',
  },
  {
    q: 'Bagaimana keamanan pembagian tugas antaranggota tim dijaga?',
    a: 'SATURIA menerapkan Role-Based Access Control (RBAC) di sisi server. Anda dapat menunjuk Pemilik, Manajer, Staf Keuangan, Staf Inventaris, atau Pengamat di tiap workspace sehingga setiap anggota hanya mengakses modul sesuai tanggung jawabnya.',
  },
];

const KIND_LABELS: Record<'all' | 'product' | 'service' | 'business', string> = {
  all: 'Semua Mitra',
  product: 'Pasokan Bahan',
  service: 'Pendampingan',
  business: 'Unit Terverifikasi',
};

export function LandingPage({ onNavigateAuth, onEnterApp, isAuthenticated }: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeModule3D, setActiveModule3D] = useState<string>('Produktivitas');
  const [selectedModuleModal, setSelectedModuleModal] = useState<(typeof ECOSYSTEM_MODULES)[number] | null>(null);

  // Interactive 3D Statistics & Case Study Lab
  const [activeScaleId, setActiveScaleId] = useState<CaseScaleId>('umkm_kecil');
  const [selectedPillarId, setSelectedPillarId] = useState<string>('kas');
  const activeScale = SCALE_CASE_STUDIES.find((s) => s.id === activeScaleId) ?? SCALE_CASE_STUDIES[0];
  const activePillar = activeScale.pillars.find((p) => p.id === selectedPillarId) ?? activeScale.pillars[0];

  // Jejaring Mitra Directory
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [marketQuery, setMarketQuery] = useState('');
  const [marketKind, setMarketKind] = useState<'all' | 'product' | 'service' | 'business'>('all');
  const [marketCategory, setMarketCategory] = useState('all');
  const [loadingMarket, setLoadingMarket] = useState(true);

  // Modal Kolaborasi Mitra
  const [inquiryListing, setInquiryListing] = useState<MarketplaceListing | null>(null);
  const [inqName, setInqName] = useState('');
  const [inqEmail, setInqEmail] = useState('');
  const [inqMessage, setInqMessage] = useState('');
  const [inqSubmitting, setInqSubmitting] = useState(false);
  const [inqFeedback, setInqFeedback] = useState<string | null>(null);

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
    setLoadingMarket(true);
    const params = new URLSearchParams();
    if (marketQuery.trim()) params.set('q', marketQuery.trim());
    if (marketKind !== 'all') params.set('kind', marketKind);
    if (marketCategory !== 'all') params.set('category', marketCategory);

    apiFetch<{ listings: MarketplaceListing[]; categories: string[] }>(`/api/marketplace/listings?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setListings(res.listings);
        setCategories(res.categories);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingMarket(false);
      });
    return () => {
      active = false;
    };
  }, [marketQuery, marketKind, marketCategory]);

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryListing) return;
    setInqSubmitting(true);
    setInqFeedback(null);
    try {
      await apiFetch('/api/marketplace/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          listingId: inquiryListing.id,
          senderName: inqName,
          senderEmail: inqEmail,
          message: inqMessage,
          inquiryType: 'collaboration',
        }),
      });
      setInqFeedback('Proposal kolaborasi terkirim! Pengelola workspace mitra telah menerima notifikasi.');
      setInqName('');
      setInqEmail('');
      setInqMessage('');
    } catch (err) {
      setInqFeedback(err instanceof Error ? err.message : 'Gagal mengirim proposal kolaborasi.');
    } finally {
      setInqSubmitting(false);
    }
  };

  const active3DDesc = MODULE_DESCRIPTIONS_3D[activeModule3D] ?? MODULE_DESCRIPTIONS_3D.Produktivitas;

  return (
    <div className="min-h-screen bg-[#FAF9FF] text-[#171329]">
      {/* Header Sticky 3 Zona — Strict Top Bar Contract */}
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
            <a href="#statistik-3d" className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0">
              Statistik 3D
            </a>
            <a href="#features" className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0">
              Modul
            </a>
            <a href="#solutions" className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0">
              Skala Kasus
            </a>
            <a href="#mitra" className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0">
              Jejaring Mitra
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
              { label: 'Statistik 3D', href: '#statistik-3d' },
              { label: 'Modul', href: '#features' },
              { label: 'Skala Kasus', href: '#solutions' },
              { label: 'Jejaring Mitra', href: '#mitra' },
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
                Rapikan arus kas, kendalikan stok gudang, selaraskan tugas tim lintas divisi, dan bangun kolaborasi antarunit dari satu akun terpadu—dirancang khusus membantu UMKM Kecil, Menengah, Besar, hingga Korporasi & Instansi tanpa biaya sewa.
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
                  href="#statistik-3d"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#DDD6FE] bg-white px-6 py-3.5 text-sm font-semibold text-[#3B0764] hover:border-[#6D28D9] hover:bg-[#FAF9FF] transition-colors whitespace-nowrap shrink-0"
                >
                  Lihat Statistik Dampak 3D
                </a>
              </div>

              {/* Zero-pill inline metadata */}
              <div className="pt-4 border-t border-[#EDE9FE] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#77748A]">
                <span>Satu Akun · Banyak Workspace</span>
                <span aria-hidden="true">·</span>
                <span>Bukan Platform Jual-Beli</span>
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
                        Modul Aktif: {activeModule3D}
                      </p>
                      <p className="font-display text-sm font-bold text-[#171329]">{active3DDesc.headline}</p>
                    </div>
                    <p className="text-xs text-[#77748A] sm:max-w-xs sm:text-right leading-snug">
                      {active3DDesc.solve}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {['Produktivitas', 'Operasional', 'Keuangan', 'Inventaris', 'Jejaring Mitra', 'Komunitas'].map((mod) => {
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

      {/* BAGIAN 01: LAB STATISTIK 3D INTERAKTIF & STUDI KASUS SKALA USAHA */}
      <section id="statistik-3d" className="py-16 lg:py-24 bg-[#171329] text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-20 h-[420px] w-[420px] rounded-full bg-[#6D28D9]/25 blur-3xl"
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#FB923C]">01. Laboratorium Statistik 3D & Penyelesaian Kasus</p>
              <h2
                className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                Eksplorasi dampak terukur di setiap skala organisasi dalam panggung 3D interaktif.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-purple-100/80">
                Pilih skala organisasi di bawah untuk melihat bagaimana arsitektur SATURIA mengubah masalah klasik—seperti kebocoran kas, selisih stok, dan silo departemen—menjadi alur kerja yang tertib.
              </p>
            </div>

            {/* Interactive Scale Selector */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 p-1.5 w-fit">
              {SCALE_CASE_STUDIES.map((sc) => {
                const active = sc.id === activeScaleId;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setActiveScaleId(sc.id);
                      setSelectedPillarId(sc.pillars[0].id);
                    }}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#F97316] text-white shadow-xs'
                        : 'text-purple-100/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3D Visualization + Case Breakdown Split */}
          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 rounded-3xl border border-white/15 bg-[#20183B] p-4 sm:p-5 flex flex-col justify-between">
              <StatsScene3D
                title={`Statistik Dampak: ${activeScale.label}`}
                subtitle="Klik atau arahkan kursor ke pilar 3D untuk meninjau indikator penyelesaian kasus"
                pillars={activeScale.pillars}
                selectedPillarId={selectedPillarId}
                onSelectPillar={(id) => setSelectedPillarId(id)}
                darkBackdrop
                heightClass="h-[310px] sm:h-[360px]"
              />
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between rounded-3xl border border-white/15 bg-white/[0.04] p-6 sm:p-7 space-y-6">
              <div className="space-y-4">
                <span className="inline-block font-mono text-xs font-semibold text-[#FB923C]">
                  {activeScale.badge}
                </span>
                <h3 className="font-display text-2xl font-bold text-white leading-snug">
                  {activeScale.headline}
                </h3>

                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-purple-200/70">
                      Tantangan Lapangan
                    </p>
                    <p className="mt-1 text-sm text-purple-100/85 leading-relaxed">{activeScale.painPoint}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FB923C]">
                      Mekanisme Penyelesaian SATURIA
                    </p>
                    <p className="mt-1 text-sm text-white leading-relaxed">{activeScale.mechanism}</p>
                  </div>
                </div>
              </div>

              {/* Active 3D Pillar Inspector Box */}
              {activePillar && (
                <div className="rounded-2xl border border-white/15 bg-[#171329] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-purple-200">{activePillar.label}</span>
                    <span
                      className="font-mono text-lg font-extrabold tabular-nums"
                      style={{ color: activePillar.colorHex }}
                    >
                      {activePillar.displayValue}
                    </span>
                  </div>
                  <p className="text-xs text-purple-100/80 leading-relaxed">{activePillar.detail}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                <p className="text-xs text-purple-200/75">{activeScale.outcomeSummary}</p>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('register', activeScale.tierPlan)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2.5 text-xs font-semibold text-white hover:bg-orange-600 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Terapkan Mode {activeScale.label}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BAGIAN 02: ARSITEKTUR 7 MODUL TERPADU (ASYMMETRIC BENTO GRID) */}
      <section id="features" className="py-16 lg:py-24 bg-white border-b border-[#EDE9FE]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="max-w-2xl">
            <p className="text-sm font-semibold text-[#F97316]">02. Arsitektur Ekosistem Terpadu</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#171329]">
              Tujuh modul fungsional yang saling terhubung di balik layar.
            </h2>
            <p className="mt-3 text-base text-[#77748A]">
              Setiap modul dirancang untuk menyederhanakan kerja harian—tanpa bahasa teknis yang membingungkan dan tanpa fitur komersial yang mengganggu fokus tim.
            </p>
          </RevealBlock>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-12">
            {ECOSYSTEM_MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              const isOrange = mod.accent === 'orange';
              return (
                <RevealBlock key={mod.id} delay={idx * 0.04} className={mod.spanClass}>
                  <TiltCard3D className="h-full rounded-2xl border border-[#EDE9FE] bg-[#FAF9FF]/70 p-6 hover:border-[#8B5CF6] hover:bg-white transition-colors flex flex-col justify-between">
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
                Tingkatan terstruktur untuk setiap fase pertumbuhan—semuanya 100% gratis.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#77748A]">
                Pilih profil kapabilitas yang paling sesuai dengan kasus Anda saat ini, mulai dari UMKM Kecil hingga tata kelola Korporasi & Instansi, tanpa biaya langganan.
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

      {/* BAGIAN 04: JEJARING KOLABORASI & DIREKTORI MITRA (NON JUAL-BELI) */}
      <section id="mitra" className="py-16 lg:py-24 bg-white border-y border-[#EDE9FE]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-semibold text-[#F97316]">04. Jejaring Kolaborasi & Direktori Mitra</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#171329]">
                Temukan mitra rantai pasok, pendamping teknis, dan sinergi instansi.
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-[#77748A]">
                Ruang kolaborasi antar-workspace untuk pengadaan bahan baku bersama, program pendampingan UMKM, serta pertukaran kapasitas produksi—bukan etalase jual-beli ritel.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#77748A]" />
                <input
                  type="search"
                  value={marketQuery}
                  onChange={(e) => setMarketQuery(e.target.value)}
                  placeholder="Cari mitra atau program..."
                  className="w-56 rounded-xl border border-[#EDE9FE] bg-[#FAF9FF] pl-9 pr-3 py-2 text-sm text-[#171329] placeholder:text-[#77748A] focus:border-[#6D28D9] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 rounded-xl bg-[#FAF9FF] p-1 border border-[#EDE9FE]">
                {(['all', 'product', 'service', 'business'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setMarketKind(k)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      marketKind === k ? 'bg-[#6D28D9] text-white' : 'text-[#77748A] hover:text-[#171329]'
                    }`}
                  >
                    {KIND_LABELS[k]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {categories.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMarketCategory('all')}
                className={`rounded-lg px-3 py-1 text-xs font-medium border transition-colors ${
                  marketCategory === 'all'
                    ? 'border-[#F97316] bg-[#FFEDD5] text-[#171329]'
                    : 'border-[#EDE9FE] bg-white text-[#77748A] hover:text-[#171329]'
                }`}
              >
                Semua Bidang
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMarketCategory(cat)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium border transition-colors ${
                    marketCategory === cat
                      ? 'border-[#F97316] bg-[#FFEDD5] text-[#171329]'
                      : 'border-[#EDE9FE] bg-white text-[#77748A] hover:text-[#171329]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {loadingMarket ? (
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-80 rounded-2xl border border-[#EDE9FE] bg-[#FAF9FF] animate-pulse" />
              ))}
            </div>
          ) : listings.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-[#EDE9FE] bg-[#FAF9FF] p-10 text-center">
              <p className="text-sm font-medium text-[#171329]">Tidak ada entri kemitraan yang sesuai filter.</p>
              <button
                type="button"
                onClick={() => {
                  setMarketQuery('');
                  setMarketKind('all');
                  setMarketCategory('all');
                }}
                className="mt-3 text-sm font-semibold text-[#6D28D9] hover:underline"
              >
                Atur ulang filter
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {listings.map((item) => (
                <div
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#EDE9FE] bg-white hover:border-[#8B5CF6] transition-colors"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-[#EDE9FE] to-[#FFEDD5]">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[#6D28D9]">
                        <Handshake className="h-10 w-10" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#77748A]">
                        <span className="font-medium text-[#6D28D9]">{KIND_LABELS[item.kind]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                        {item.verified && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Terverifikasi
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-2 font-display text-base font-bold text-[#171329] leading-snug">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#77748A]">
                        {item.sellerName} · {item.location}
                      </p>
                      <p className="mt-2.5 text-sm text-[#77748A] line-clamp-2">{item.description}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#3B0764]">{item.priceLabel}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setInqFeedback(null);
                          setInquiryListing(item);
                        }}
                        className="rounded-lg bg-[#FFEDD5] px-3 py-1.5 text-xs font-semibold text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        Ajukan Sinergi
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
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
                SATURIA menyatukan produktivitas, operasional rantai pasok, akuntabilitas kas & inventaris, serta kolaborasi komunitas bagi UMKM Kecil, Menengah, Besar, hingga Korporasi & Instansi.
              </p>
            </div>
            <div>
              <h4 className="font-display text-sm font-semibold text-white">Navigasi</h4>
              <ul className="mt-3 space-y-2 text-sm text-purple-100/75">
                <li><a href="#statistik-3d" className="hover:text-white">Statistik 3D</a></li>
                <li><a href="#features" className="hover:text-white">Modul Ekosistem</a></li>
                <li><a href="#solutions" className="hover:text-white">Skala Kasus</a></li>
                <li><a href="#mitra" className="hover:text-white">Jejaring Mitra</a></li>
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

      {/* Modal Pengajuan Kolaborasi Mitra */}
      <ModalDialog
        open={Boolean(inquiryListing)}
        title={`Ajukan Sinergi: ${inquiryListing?.title ?? ''}`}
        subtitle={`Terhubung langsung dengan ${inquiryListing?.sellerName ?? ''}`}
        onClose={() => setInquiryListing(null)}
      >
        <form onSubmit={handleInquirySubmit} className="space-y-4">
          {inqFeedback && (
            <div className="rounded-xl border border-[#EDE9FE] bg-[#FAF9FF] p-3 text-sm text-[#3B0764]">
              {inqFeedback}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-[#171329] mb-1">Nama Anda / Penanggung Jawab</label>
            <input
              required
              value={inqName}
              onChange={(e) => setInqName(e.target.value)}
              placeholder="Budi Santoso"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#171329] mb-1">Alamat Email Instansi / Usaha</label>
            <input
              type="email"
              required
              value={inqEmail}
              onChange={(e) => setInqEmail(e.target.value)}
              placeholder="budi@organisasi.id"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#171329] mb-1">Rencana Kolaborasi / Kebutuhan Pasok</label>
            <textarea
              required
              rows={3}
              value={inqMessage}
              onChange={(e) => setInqMessage(e.target.value)}
              placeholder="Jelaskan kebutuhan bahan baku, program pendampingan, atau kolaborasi lintas unit..."
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm focus:border-[#6D28D9] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setInquiryListing(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-[#171329]"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={inqSubmitting}
              className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
            >
              {inqSubmitting ? 'Mengirim...' : 'Kirim Proposal Sinergi'}
            </button>
          </div>
        </form>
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
            <p>Kata sandi diacak dengan salt dan di-hash di server menggunakan scrypt sebelum disimpan.</p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-[#77748A] leading-relaxed">
            <p>
              SATURIA disediakan terbuka untuk mendukung tata kelola operasional UMKM, organisasi, dan instansi. Pengguna diharapkan menjaga keakuratan data pencatatan serta menggunakan Jejaring Mitra secara profesional untuk kolaborasi yang saling menguatkan.
            </p>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
