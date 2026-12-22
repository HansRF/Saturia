import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { Budget, FinancialTransaction, ReceivablePayable, WorkspaceSummary } from '../../types/saturia.ts';
import { BarComparisonChart, CashFlowLineChart, HorizontalBreakdownChart } from '../../components/Charts.tsx';
import { AnimatedNumber, ModalDialog } from '../../components/MotionPrimitives.tsx';
import { formatIDR } from '../../lib/currency.ts';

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

  // Receivable / Payable modal
  const [rpOpen, setRpOpen] = useState(false);
  const [rpKind, setRpKind] = useState<'receivable' | 'payable'>('receivable');
  const [rpParty, setRpParty] = useState('');
  const [rpAmount, setRpAmount] = useState('');
  const [rpDue, setRpDue] = useState('');
  const [rpNotes, setRpNotes] = useState('');

  const canWrite = workspace.permissions.includes('finance:write');

  const loadFinance = useCallback(async () => {
    setLoading(true);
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

  const handleCreateTxn = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/api/workspaces/${workspace.id}/transactions`, {
      method: 'POST',
      body: JSON.stringify({
        type: tType,
        category: tCat,
        amount: Number(tAmount),
        description: tDesc,
        accountName: tAccount,
        date: tDate,
      }),
    });
    setTxnOpen(false);
    setTAmount('');
    setTDesc('');
    loadFinance();
  };

  const handleDeleteTxn = async (id: string) => {
    await apiFetch(`/api/workspaces/${workspace.id}/transactions/${id}`, { method: 'DELETE' });
    loadFinance();
  };

  const handleCreateBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/api/workspaces/${workspace.id}/budgets`, {
      method: 'POST',
      body: JSON.stringify({
        category: bCat,
        limitAmount: Number(bLimit),
        period: new Date().toISOString().slice(0, 7),
      }),
    });
    setBudOpen(false);
    setBCat('');
    loadFinance();
  };

  const handleCreateRp = async (e: React.FormEvent) => {
    e.preventDefault();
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
    loadFinance();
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
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171329]">Manajemen Keuangan</h1>
          <p className="text-sm text-[#77748A]">
            Pemasukan, pengeluaran, anggaran, arus kas, piutang, dan utang nyata yang dihitung dari data workspace.
          </p>
        </div>

        {canWrite && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTxnOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600"
            >
              <Plus className="h-4 w-4" />
              <span>Catat Transaksi</span>
            </button>
            <button
              type="button"
              onClick={() => setBudOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EDE9FE] bg-white px-4 py-2 text-xs font-semibold text-[#3B0764]"
            >
              <span>Tambah Anggaran</span>
            </button>
          </div>
        )}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
          <p className="text-xs font-semibold text-[#77748A]">Total Pemasukan</p>
          <p className="mt-2 font-display text-2xl font-extrabold text-[#16A34A]">
            <AnimatedNumber value={Math.round(data.summary.totalIncome)} prefix="Rp " />
          </p>
        </div>
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
          <p className="text-xs font-semibold text-[#77748A]">Total Pengeluaran</p>
          <p className="mt-2 font-display text-2xl font-extrabold text-[#F97316]">
            <AnimatedNumber value={Math.round(data.summary.totalExpenses)} prefix="Rp " />
          </p>
        </div>
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
          <p className="text-xs font-semibold text-[#77748A]">Arus Kas Bersih</p>
          <p className="mt-2 font-display text-2xl font-extrabold text-[#6D28D9]">
            <AnimatedNumber value={Math.round(data.summary.netCashFlow)} prefix="Rp " />
          </p>
        </div>
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
          <p className="text-xs font-semibold text-[#77748A]">Piutang / Utang Terbuka</p>
          <p className="mt-2 font-mono text-base font-bold text-[#171329] tabular-nums">
            +{formatIDR(data.summary.openReceivables)} / -{formatIDR(data.summary.openPayables)}
          </p>
        </div>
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
      <div className="flex items-center gap-1.5 rounded-2xl border border-[#EDE9FE] bg-white p-1.5 w-fit">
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
                          onClick={() => handleDeleteTxn(t.id)}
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {data.budgets.length === 0 ? (
            <div className="md:col-span-3 rounded-2xl border border-[#EDE9FE] bg-white p-10 text-center text-sm text-[#77748A]">
              Belum ada anggaran kategori yang diatur.
            </div>
          ) : (
            data.budgets.map((b) => {
              const pct = Math.min(100, Math.round((b.spent / Math.max(1, b.limitAmount)) * 100));
              const over = b.spent > b.limitAmount;
              return (
                <div key={b.id} className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs text-[#77748A] font-mono">{b.period}</p>
                      <h3 className="font-display text-base font-bold text-[#171329]">{b.category}</h3>
                    </div>
                    <span className={`font-mono text-xs font-bold ${over ? 'text-[#DC2626]' : 'text-[#6D28D9]'}`}>
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#FAF9FF] overflow-hidden border border-[#EDE9FE]">
                    <div
                      className={`h-full ${over ? 'bg-[#DC2626]' : 'bg-[#6D28D9]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="font-mono text-xs text-[#77748A] tabular-nums">
                    {formatIDR(b.spent)} terpakai dari batas {formatIDR(b.limitAmount)}
                  </p>
                </div>
              );
            })
          )}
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
            <button type="submit" className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white">
              Simpan Transaksi
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Budget Modal */}
      <ModalDialog open={budOpen} title="Tambah Anggaran Kategori" onClose={() => setBudOpen(false)}>
        <form onSubmit={handleCreateBudget} className="space-y-4">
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
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setBudOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white">
              Buat Anggaran
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Receivable / Payable Modal */}
      <ModalDialog open={rpOpen} title="Tambah Piutang atau Utang" onClose={() => setRpOpen(false)}>
        <form onSubmit={handleCreateRp} className="space-y-4">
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
            <button type="submit" className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white">
              Simpan Entri
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
