import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  CircleDollarSign,
  Plus,
  ReceiptText,
  Trash2,
  WalletCards,
} from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { Budget, FinancialTransaction, ReceivablePayable, WorkspaceSummary } from '../../types/saturia.ts';
import { BarComparisonChart, CashFlowLineChart, HorizontalBreakdownChart } from '../../components/Charts.tsx';
import { AnimatedNumber, ConfirmDialog, ModalDialog } from '../../components/MotionPrimitives.tsx';
import { formatIDR } from '../../lib/currency.ts';
import { useRealtimeRefresh } from '../../lib/realtime.ts';

interface FinancePayload {
  summary: {
    totalIncome: number;
    totalExpenses: number;
    netCashFlow: number;
    openReceivables: number;
    openPayables: number;
  };
  transactions: FinancialTransaction[];
  budgets: (Budget & { spent: number })[];
  receivablesPayables: ReceivablePayable[];
  monthlyComparison: { month: string; income: number; expense: number; net: number }[];
  expenseCategories: { category: string; amount: number }[];
}

export function FinanceModule({
  workspace,
  searchQuery,
}: {
  workspace: WorkspaceSummary;
  searchQuery: string;
}) {
  const [data, setData] = useState<FinancePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'transactions' | 'budgets' | 'receivables'>('transactions');

  // Transaction modal
  const [txnOpen, setTxnOpen] = useState(false);
  const [tType, setTType] = useState<'income' | 'expense'>('income');
  const [tCat, setTCat] = useState('Penjualan');
  const [tAmount, setTAmount] = useState('');
  const [tDesc, setTDesc] = useState('');
  const [tAccount, setTAccount] = useState('Rekening Utama');
  const [tDate, setTDate] = useState(new Date().toISOString().slice(0, 10));

  // Budget modal
  const [budOpen, setBudOpen] = useState(false);
  const [bCat, setBCat] = useState('');
  const [bLimit, setBLimit] = useState('1000');
  const [bPeriod, setBPeriod] = useState(new Date().toISOString().slice(0, 7));

  // Receivable / Payable modal
  const [rpOpen, setRpOpen] = useState(false);
  const [rpKind, setRpKind] = useState<'receivable' | 'payable'>('receivable');
  const [rpParty, setRpParty] = useState('');
  const [rpAmount, setRpAmount] = useState('');
  const [rpDue, setRpDue] = useState('');
  const [rpNotes, setRpNotes] = useState('');
  const [savingTxn, setSavingTxn] = useState(false);
  const txnSubmitLock = useRef(false);
  const [savingBudget, setSavingBudget] = useState(false);
  const budgetSubmitLock = useRef(false);
  const [savingRp, setSavingRp] = useState(false);
  const rpSubmitLock = useRef(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [deleteTxnTarget, setDeleteTxnTarget] = useState<FinancialTransaction | null>(null);
  const [deleteBudgetTarget, setDeleteBudgetTarget] = useState<(Budget & { spent: number }) | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canWrite = workspace.permissions.includes('finance:write');

  const loadFinance = useCallback(async () => {
    setError(null);
    try {
      const res = await apiFetch<FinancePayload>(`/api/workspaces/${workspace.id}/finance`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat catatan keuangan.');
    } finally {
      setLoading(false);
    }
  }, [workspace.id]);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  useRealtimeRefresh(loadFinance, workspace.id);

  useEffect(() => {
    let cancelled = false;
    const syncFinance = () => {
      if (!cancelled && document.visibilityState === 'visible') {
        void loadFinance();
      }
    };

    const intervalId = window.setInterval(syncFinance, 10000);
    window.addEventListener('focus', syncFinance);
    document.addEventListener('visibilitychange', syncFinance);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncFinance);
      document.removeEventListener('visibilitychange', syncFinance);
    };
  }, [loadFinance]);

  const handleCreateTxn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (txnSubmitLock.current) return;
    txnSubmitLock.current = true;
    setSavingTxn(true);
    setSubmitError(null);
    const idempotencyKey = crypto.randomUUID();
    try {
      await apiFetch(`/api/workspaces/${workspace.id}/transactions`, {
        method: 'POST',
        body: JSON.stringify({
          type: tType,
          category: tCat,
          amount: Number(tAmount),
          description: tDesc,
          accountName: tAccount,
          date: tDate,
          idempotencyKey,
        }),
      });
      setTxnOpen(false);
      setTAmount('');
      setTDesc('');
      await loadFinance();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      txnSubmitLock.current = false;
      setSavingTxn(false);
    }
  };

  const handleDeleteTxn = async (id: string) => {
    if (deleting) return;
    setDeleting(true);
    setSubmitError(null);
    try {
      await apiFetch(`/api/workspaces/${workspace.id}/transactions/${id}`, { method: 'DELETE' });
      setData((current) =>
        current
          ? {
              ...current,
              transactions: current.transactions.filter((transaction) => transaction.id !== id),
            }
          : current,
      );
      setDeleteTxnTarget(null);
      void loadFinance();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menghapus transaksi.');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (budgetSubmitLock.current) return;
    budgetSubmitLock.current = true;
    setSavingBudget(true);
    setSubmitError(null);
    try {
      await apiFetch(`/api/workspaces/${workspace.id}/budgets`, {
        method: 'POST',
        body: JSON.stringify({
          category: bCat,
          limitAmount: Number(bLimit),
          period: bPeriod,
        }),
      });
      setBudOpen(false);
      setBCat('');
      setBLimit('1000');
      setBPeriod(new Date().toISOString().slice(0, 7));
      await loadFinance();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan anggaran.');
    } finally {
      budgetSubmitLock.current = false;
      setSavingBudget(false);
    }
  };

  const handleDeleteBudget = async (id: string) => {
    if (deleting) return;
    setDeleting(true);
    setSubmitError(null);
    try {
      await apiFetch(`/api/workspaces/${workspace.id}/budgets/${id}`, { method: 'DELETE' });
      setData((current) =>
        current
          ? {
              ...current,
              budgets: current.budgets.filter((budget) => budget.id !== id),
            }
          : current,
      );
      setDeleteBudgetTarget(null);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menghapus anggaran.');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateRp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rpSubmitLock.current) return;
    rpSubmitLock.current = true;
    setSavingRp(true);
    setSubmitError(null);
    try {
      await apiFetch(`/api/workspaces/${workspace.id}/receivables-payables`, {
        method: 'POST',
        body: JSON.stringify({
          kind: rpKind,
          counterparty: rpParty,
          amount: Number(rpAmount),
          dueDate: rpDue,
          notes: rpNotes,
        }),
      });
      setRpOpen(false);
      setRpParty('');
      setRpAmount('');
      setRpNotes('');
      await loadFinance();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan piutang atau utang.');
    } finally {
      rpSubmitLock.current = false;
      setSavingRp(false);
    }
  };

  const handleSettleRp = async (id: string) => {
    await apiFetch(`/api/workspaces/${workspace.id}/receivables-payables/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'settled' }),
    });
    loadFinance();
  };

  if (loading) {
    return <div className="h-64 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />;
  }

  if (!data) {
    return <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-[#DC2626]">{error}</div>;
  }

  const q = searchQuery.toLowerCase();
  const visibleTxns = data.transactions.filter(
    (t) => !q || t.category.toLowerCase().includes(q) || t.description.toLowerCase().includes(q),
  );

  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-[24px] border border-[#EDE9FE] bg-white p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-full bg-[#F5C542]/15 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-[#6D28D9]">Ringkasan Keuangan</p>
            <h1 className="font-display text-2xl font-bold text-[#171329]">Manajemen Keuangan</h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#77748A]">
              Catat uang masuk dan keluar, tetapkan batas pengeluaran, lalu pantau tagihan yang belum lunas dalam satu tempat.
            </p>
          </div>

          {canWrite && (
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setSubmitError(null);
                  setTType('income');
                  setTCat('Penjualan');
                  setTxnOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-green-900/10"
              >
                <ArrowDownRight className="h-4 w-4" />
                <span>Tambah Pemasukan</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubmitError(null);
                  setTType('expense');
                  setTCat('');
                  setTxnOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-orange-900/10"
              >
                <ArrowUpRight className="h-4 w-4" />
                <span>Tambah Pengeluaran</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-[20px] border border-emerald-100 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold text-[#77748A]">Pemasukan</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
              <ArrowDownRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-display text-xl font-extrabold text-[#16A34A] sm:text-2xl">
            <AnimatedNumber value={Math.round(data.summary.totalIncome)} prefix="Rp " />
          </p>
          <p className="mt-1 text-[11px] leading-snug text-[#77748A]">Uang yang sudah diterima</p>
        </div>
        <div className="rounded-[20px] border border-orange-100 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold text-[#77748A]">Pengeluaran</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-[#F97316]">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-display text-xl font-extrabold text-[#F97316] sm:text-2xl">
            <AnimatedNumber value={Math.round(data.summary.totalExpenses)} prefix="Rp " />
          </p>
          <p className="mt-1 text-[11px] leading-snug text-[#77748A]">Uang yang sudah dibayarkan</p>
        </div>
        <div className="rounded-[20px] border border-[#DDD6FE] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold text-[#77748A]">Saldo Bersih</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D28D9]">
              <WalletCards className="h-4 w-4" />
            </span>
          </div>
          <p className={`mt-3 font-display text-xl font-extrabold sm:text-2xl ${data.summary.netCashFlow >= 0 ? 'text-[#6D28D9]' : 'text-[#DC2626]'}`}>
            <AnimatedNumber value={Math.round(data.summary.netCashFlow)} prefix="Rp " />
          </p>
          <p className="mt-1 text-[11px] leading-snug text-[#77748A]">Pemasukan dikurangi pengeluaran</p>
        </div>
        <div className="rounded-[20px] border border-[#F5C542]/35 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold text-[#77748A]">Piutang dan Utang</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#A16207]">
              <CircleDollarSign className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-lg font-extrabold text-[#171329] tabular-nums sm:text-xl">
            {formatIDR(data.summary.openReceivables)}
          </p>
          <p className="mt-1 text-[11px] text-[#77748A]">Akan diterima: {formatIDR(data.summary.openReceivables)}</p>
          <p className="mt-0.5 text-[11px] text-[#77748A]">Harus dibayar: {formatIDR(data.summary.openPayables)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-[24px] border border-[#EDE9FE] bg-white p-4 sm:grid-cols-3 sm:p-5">
        <button
          type="button"
          onClick={() => setTab('transactions')}
          className="group flex items-start gap-3 rounded-2xl bg-[#FAF9FF] p-4 text-left transition hover:bg-[#F3F0FF]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#6D28D9] shadow-sm">
            <ReceiptText className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-bold text-[#171329]">1. Catat transaksi</span>
            <span className="mt-1 block text-xs leading-relaxed text-[#77748A]">Pemasukan menambah kas. Pengeluaran mengurangi kas dan dapat menghitung anggaran.</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('budgets')}
          className="group flex items-start gap-3 rounded-2xl bg-[#FAF9FF] p-4 text-left transition hover:bg-[#FFF7E8]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#F97316] shadow-sm">
            <CircleDollarSign className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-bold text-[#171329]">2. Tetapkan anggaran</span>
            <span className="mt-1 block text-xs leading-relaxed text-[#77748A]">Batasi pengeluaran per kategori pada bulan tertentu agar pemakaian mudah dipantau.</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('receivables')}
          className="group flex items-start gap-3 rounded-2xl bg-[#FAF9FF] p-4 text-left transition hover:bg-[#F3F0FF]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#A16207] shadow-sm">
            <WalletCards className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-bold text-[#171329]">3. Lacak tagihan</span>
            <span className="mt-1 block text-xs leading-relaxed text-[#77748A]">Piutang adalah uang yang akan diterima. Utang adalah uang yang harus dibayar.</span>
          </span>
        </button>
      </div>

      {/* Interactive Financial Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
          <h2 className="font-display text-sm font-bold text-[#171329] mb-3">Pemasukan vs. Pengeluaran</h2>
          <BarComparisonChart
            data={data.monthlyComparison.map((m) => ({
              label: m.month,
              primary: m.income,
              secondary: m.expense,
              primaryName: 'Pemasukan',
              secondaryName: 'Pengeluaran',
            }))}
          />
        </div>
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
          <h2 className="font-display text-sm font-bold text-[#171329] mb-3">Arus Kas Bersih Bulanan</h2>
          <CashFlowLineChart
            data={data.monthlyComparison.map((m) => ({
              label: m.month,
              value: m.net,
            }))}
          />
        </div>
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
          <h2 className="font-display text-sm font-bold text-[#171329] mb-3">Kategori Pengeluaran</h2>
          <HorizontalBreakdownChart
            items={data.expenseCategories.map((c) => ({ label: c.category, value: c.amount }))}
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex w-full items-center gap-1.5 overflow-x-auto rounded-[18px] border border-[#EDE9FE] bg-white p-1.5 sm:w-fit">
        {(
          [
            { id: 'transactions', label: 'Riwayat Transaksi' },
            { id: 'budgets', label: 'Anggaran' },
            { id: 'receivables', label: 'Piutang & Utang' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              tab === item.id ? 'bg-[#6D28D9] text-white' : 'text-[#77748A] hover:text-[#171329]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'transactions' && (
        <div className="overflow-x-auto rounded-2xl border border-[#EDE9FE] bg-white">
          {visibleTxns.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#77748A]">
              Belum ada transaksi keuangan yang tercatat di workspace ini.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EDE9FE] bg-[#FAF9FF] text-xs font-semibold text-[#77748A]">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Tipe</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Deskripsi</th>
                  <th className="px-4 py-3">Akun / Kas</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleTxns.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FAF9FF]/60">
                    <td className="px-4 py-3 font-mono text-xs text-[#77748A] tabular-nums">{t.date}</td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span className={t.type === 'income' ? 'text-[#16A34A]' : 'text-[#F97316]'}>
                        {t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#171329]">{t.category}</td>
                    <td className="px-4 py-3 text-xs text-[#77748A]">{t.description || 'Belum tersedia'}</td>
                    <td className="px-4 py-3 text-xs text-[#77748A]">{t.accountName}</td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${
                        t.type === 'income' ? 'text-[#16A34A]' : 'text-[#171329]'
                      }`}
                    >
                      {t.type === 'income' ? '+' : '-'}{formatIDR(t.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => setDeleteTxnTarget(t)}
                          className="text-[#DC2626] hover:opacity-75"
                          aria-label="Hapus transaksi"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'budgets' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#DDD6FE] bg-[#FAF9FF] p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-bold text-[#3B0764]">Cara kerja anggaran</p>
                <p className="mt-1 text-xs leading-relaxed text-[#77748A]">
                  Anggaran membatasi pengeluaran untuk kategori tertentu pada bulan yang dipilih. Hanya transaksi pengeluaran dengan nama kategori yang sama yang dihitung sebagai realisasi anggaran.
                </p>
              </div>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => setBudOpen(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#6D28D9] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Anggaran
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {data.budgets.length === 0 ? (
              <div className="md:col-span-3 rounded-2xl border border-[#EDE9FE] bg-white p-10 text-center">
                <p className="text-sm font-semibold text-[#171329]">Belum ada anggaran kategori</p>
                <p className="mt-1 text-xs text-[#77748A]">
                  Tambahkan batas bulanan, lalu catat pengeluaran dengan kategori yang sama agar pemakaian anggaran terhitung otomatis.
                </p>
              </div>
            ) : (
              data.budgets.map((b) => {
                const pct = Math.min(100, Math.round((b.spent / Math.max(1, b.limitAmount)) * 100));
                const over = b.spent > b.limitAmount;
                const remaining = b.limitAmount - b.spent;
                const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
                  new Date(`${b.period}-01T00:00:00`),
                );
                return (
                  <div key={b.id} className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold capitalize text-[#77748A]">{monthLabel}</p>
                        <h3 className="mt-1 font-display text-base font-bold text-[#171329]">{b.category}</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2 py-1 font-mono text-xs font-bold ${over ? 'bg-red-50 text-[#DC2626]' : 'bg-[#EDE9FE] text-[#6D28D9]'}`}>
                          {pct}% dipakai
                        </span>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => setDeleteBudgetTarget(b)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#DC2626] hover:bg-red-50"
                            aria-label={`Hapus anggaran ${b.category}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#EDE9FE] bg-[#FAF9FF]">
                      <div
                        className={`h-full ${over ? 'bg-[#DC2626]' : pct >= 80 ? 'bg-[#F5C542]' : 'bg-[#6D28D9]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="text-[#77748A]">Sudah dipakai</p>
                        <p className="mt-1 font-mono font-bold text-[#171329] tabular-nums">{formatIDR(b.spent)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[#77748A]">{over ? 'Melewati batas' : 'Sisa anggaran'}</p>
                        <p className={`mt-1 font-mono font-bold tabular-nums ${over ? 'text-[#DC2626]' : 'text-[#16A34A]'}`}>
                          {formatIDR(Math.abs(remaining))}
                        </p>
                      </div>
                    </div>
                    <p className="border-t border-slate-100 pt-3 text-xs text-[#77748A]">
                      Batas bulanan <strong className="text-[#171329]">{formatIDR(b.limitAmount)}</strong>
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'receivables' && (
        <div className="space-y-4">
          {canWrite && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setRpOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Piutang / Utang</span>
              </button>
            </div>
          )}
          <div className="overflow-x-auto rounded-2xl border border-[#EDE9FE] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EDE9FE] bg-[#FAF9FF] text-xs font-semibold text-[#77748A]">
                <tr>
                  <th className="px-4 py-3">Tipe</th>
                  <th className="px-4 py-3">Pihak Terkait</th>
                  <th className="px-4 py-3">Jatuh Tempo</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.receivablesPayables.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 text-xs font-semibold text-[#6D28D9]">
                      {r.kind === 'receivable' ? 'Piutang' : 'Utang'}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#171329]">{r.counterparty}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#77748A] tabular-nums">{r.dueDate}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                      {formatIDR(r.amount)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span className={r.status === 'settled' ? 'text-[#16A34A]' : 'text-[#F97316]'}>
                        {r.status === 'settled' ? 'Lunas' : 'Belum Lunas'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canWrite && r.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => handleSettleRp(r.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A] hover:underline"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Tandai Lunas</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Transaction Modal */}
      <ModalDialog open={txnOpen} title="Catat Transaksi" onClose={() => setTxnOpen(false)}>
        <form onSubmit={handleCreateTxn} className="space-y-4">
          {submitError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-[#DC2626]">
              {submitError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            {(['income', 'expense'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTType(t)}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  tType === t ? 'border-[#6D28D9] bg-[#EDE9FE] text-[#3B0764]' : 'border-[#EDE9FE] text-[#77748A]'
                }`}
              >
                {t === 'income' ? 'Pemasukan' : 'Pengeluaran'}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              value={tCat}
              onChange={(e) => setTCat(e.target.value)}
              placeholder="Kategori"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={tAmount}
              onChange={(e) => setTAmount(e.target.value)}
              placeholder="Jumlah (Rupiah)"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              value={tAccount}
              onChange={(e) => setTAccount(e.target.value)}
              placeholder="Nama rekening / kas"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
            <input
              type="date"
              value={tDate}
              onChange={(e) => setTDate(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <input
            value={tDesc}
            onChange={(e) => setTDesc(e.target.value)}
            placeholder="Deskripsi"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setTxnOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" disabled={savingTxn} className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
              {savingTxn ? 'Menyimpan...' : 'Simpan Sekali'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Budget Modal */}
      <ModalDialog open={budOpen} title="Tambah Anggaran Kategori" onClose={() => setBudOpen(false)}>
        <form onSubmit={handleCreateBudget} className="space-y-4">
          {submitError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-[#DC2626]">
              {submitError}
            </div>
          )}
          <div className="rounded-xl border border-[#DDD6FE] bg-[#FAF9FF] p-3 text-xs leading-relaxed text-[#77748A]">
            Buat satu anggaran untuk satu kategori pengeluaran. Pencocokan memakai nama kategori persis; contoh, gunakan kategori <strong className="text-[#3B0764]">Kemasan & Logistik</strong> pada transaksi pengeluaran agar terhitung dalam anggaran yang sama.
          </div>
          {data.expenseCategories.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold text-[#171329]">Kategori yang sudah pernah digunakan</p>
              <div className="flex flex-wrap gap-2">
                {data.expenseCategories.map((item) => (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => setBCat(item.category)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                      bCat === item.category
                        ? 'border-[#6D28D9] bg-[#EDE9FE] text-[#3B0764]'
                        : 'border-[#EDE9FE] text-[#77748A] hover:border-[#8B5CF6]'
                    }`}
                  >
                    {item.category}
                  </button>
                ))}
              </div>
            </div>
          )}
          <input
            required
            value={bCat}
            onChange={(e) => setBCat(e.target.value)}
            placeholder="Kategori pengeluaran (cth. Kemasan & Logistik)"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <input
            type="number"
            min="1"
            required
            value={bLimit}
            onChange={(e) => setBLimit(e.target.value)}
            placeholder="Batas bulanan (Rupiah)"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm font-mono"
          />
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#171329]" htmlFor="budget-period">
              Bulan anggaran
            </label>
            <input
              id="budget-period"
              type="month"
              required
              value={bPeriod}
              onChange={(e) => setBPeriod(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setBudOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" disabled={savingBudget} className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
              {savingBudget ? 'Menyimpan...' : 'Buat Anggaran'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Receivable / Payable Modal */}
      <ModalDialog open={rpOpen} title="Tambah Piutang atau Utang" onClose={() => setRpOpen(false)}>
        <form onSubmit={handleCreateRp} className="space-y-4">
          {submitError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-[#DC2626]">
              {submitError}
            </div>
          )}
          <select
            value={rpKind}
            onChange={(e) => setRpKind(e.target.value as 'receivable' | 'payable')}
            className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3.5 py-2 text-sm"
          >
            <option value="receivable">Piutang (Tagihan yang harus Anda terima)</option>
            <option value="payable">Utang (Tagihan yang harus Anda bayar)</option>
          </select>
          <input
            required
            value={rpParty}
            onChange={(e) => setRpParty(e.target.value)}
            placeholder="Nama pihak terkait"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min="1"
              required
              value={rpAmount}
              onChange={(e) => setRpAmount(e.target.value)}
              placeholder="Jumlah (Rupiah)"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm font-mono"
            />
            <input
              type="date"
              value={rpDue}
              onChange={(e) => setRpDue(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <input
            value={rpNotes}
            onChange={(e) => setRpNotes(e.target.value)}
            placeholder="Nomor faktur atau catatan"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setRpOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" disabled={savingRp} className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
              {savingRp ? 'Menyimpan...' : 'Simpan Sekali'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTxnTarget)}
        title="Hapus transaksi?"
        message={
          deleteTxnTarget
            ? `${deleteTxnTarget.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} sebesar ${formatIDR(deleteTxnTarget.amount)} akan dihapus permanen dan ringkasan keuangan akan diperbarui.`
            : ''
        }
        confirmLabel={deleting ? 'Menghapus...' : 'Hapus Transaksi'}
        destructive
        onCancel={() => {
          if (!deleting) setDeleteTxnTarget(null);
        }}
        onConfirm={() => {
          if (deleteTxnTarget) void handleDeleteTxn(deleteTxnTarget.id);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteBudgetTarget)}
        title="Hapus anggaran?"
        message={
          deleteBudgetTarget
            ? `Anggaran kategori ${deleteBudgetTarget.category} untuk periode ${deleteBudgetTarget.period} akan dihapus. Transaksi yang sudah dicatat tidak akan dihapus.`
            : ''
        }
        confirmLabel={deleting ? 'Menghapus...' : 'Hapus Anggaran'}
        destructive
        onCancel={() => {
          if (!deleting) setDeleteBudgetTarget(null);
        }}
        onConfirm={() => {
          if (deleteBudgetTarget) void handleDeleteBudget(deleteBudgetTarget.id);
        }}
      />
    </div>
  );
}
