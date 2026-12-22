import { useCallback, useEffect, useState } from 'react';
import { Lightbulb, Sparkles } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { AuthUser, UserProfile, WorkspaceSummary } from '../../types/saturia.ts';
import { BarComparisonChart, HorizontalBreakdownChart } from '../../components/Charts.tsx';
import { formatIDR } from '../../lib/currency.ts';
import { useRealtimeRefresh } from '../../lib/realtime.ts';

interface AnalyticsPayload {
  range: string;
  taskBreakdown: { todo: number; in_progress: number; review: number; completed: number };
  financeSummary: { income: number; expense: number; net: number };
  topProducts: { name: string; units: number; revenue: number }[];
  projectProgress: { id: string; name: string; progress: number; status: string }[];
  smartInsights: { title: string; detail: string; kind: 'positive' | 'attention' | 'neutral' }[];
}

export function AnalyticsModule({
  workspace,
  userPlan,
}: {
  workspace: WorkspaceSummary;
  userPlan?: AuthUser['plan'];
  onUserUpdated?: (user: AuthUser, profile: UserProfile) => void;
}) {
  const [range, setRange] = useState<'7d' | '30d' | '90d' | 'custom'>('30d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ range });
    if (range === 'custom' && fromDate) {
      params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
    }
    try {
      const res = await apiFetch<AnalyticsPayload>(`/api/workspaces/${workspace.id}/analytics?${params.toString()}`);
      setData(res);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : 'Tidak dapat memuat analitik untuk rentang waktu ini.');
    } finally {
      setLoading(false);
    }
  }, [workspace.id, range, fromDate, toDate, userPlan]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  useRealtimeRefresh(loadAnalytics, workspace.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] mb-1">
            <Sparkles className="h-3.5 w-3.5 text-[#F97316]" />
            <span>Rentang data: 7, 30, atau 90 hari</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#171329]">Ringkasan & Wawasan Operasional</h1>
          <p className="text-sm text-[#77748A]">
            Grafik sederhana dari data yang tercatat di {workspace.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-[#EDE9FE] bg-white p-1">
            {(['7d', '30d', '90d', 'custom'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  range === r ? 'bg-[#6D28D9] text-white' : 'text-[#77748A]'
                }`}
              >
                {r === '7d' ? '7 Hari Terakhir' : r === '30d' ? '30 Hari Terakhir' : r === '90d' ? '90 Hari Terakhir' : 'Kustom'}
              </button>
            ))}
          </div>
          {range === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border border-[#EDE9FE] bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border border-[#EDE9FE] bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-[#DC2626]">{error}</div>
      ) : loading || !data ? (
        <div className="h-64 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />
      ) : (
        <>
          <div className="rounded-3xl border border-[#EDE9FE] bg-white p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#171329]">Pemasukan dan pengeluaran</h2>
                <p className="text-xs text-[#77748A]">Perbandingan untuk rentang waktu yang dipilih</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#77748A]">Kas bersih</p>
                <p className="font-display text-lg font-bold text-[#6D28D9]">{formatIDR(data.financeSummary.net)}</p>
              </div>
            </div>
            <BarComparisonChart
              data={[
                {
                  label: 'Periode ini',
                  primary: data.financeSummary.income,
                  secondary: data.financeSummary.expense,
                  primaryName: 'Pemasukan',
                  secondaryName: 'Pengeluaran',
                },
              ]}
            />
          </div>

          {/* Smart Insights Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {data.smartInsights.map((ins) => (
              <div key={ins.title} className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
                <div className="flex items-center gap-2">
                  <Lightbulb
                    className={`h-4 w-4 ${ins.kind === 'attention' ? 'text-[#F97316]' : 'text-[#6D28D9]'}`}
                  />
                  <h2 className="font-display text-sm font-bold text-[#171329]">{ins.title}</h2>
                </div>
                <p className="mt-2 text-xs text-[#77748A] leading-relaxed">{ins.detail}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Task Distribution */}
            <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
              <h2 className="font-display text-base font-bold text-[#171329] mb-4">Rincian Status Tugas</h2>
              <HorizontalBreakdownChart
                valuePrefix=""
                items={[
                  { label: 'Akan Dikerjakan', value: data.taskBreakdown.todo },
                  { label: 'Sedang Berjalan', value: data.taskBreakdown.in_progress },
                  { label: 'Dalam Tinjauan', value: data.taskBreakdown.review },
                  { label: 'Selesai', value: data.taskBreakdown.completed },
                ]}
              />
            </div>

            {/* Project Performance */}
            <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
              <h2 className="font-display text-base font-bold text-[#171329] mb-4">Progres Penyelesaian Proyek</h2>
              <HorizontalBreakdownChart
                valuePrefix=""
                items={data.projectProgress.map((p) => ({ label: `${p.name} (%)`, value: p.progress }))}
              />
            </div>
          </div>

          {/* Unit Item Allocation Performance */}
          {workspace.type === 'business' && (
            <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
              <h2 className="font-display text-base font-bold text-[#171329] mb-4">Distribusi & Alokasi Item Terbanyak</h2>
              {data.topProducts.length === 0 ? (
                <p className="text-sm text-[#77748A]">Belum ada alokasi permintaan item aktif pada rentang tanggal ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#EDE9FE] text-xs text-[#77748A]">
                      <tr>
                        <th className="py-2">Item Katalog</th>
                        <th className="py-2 text-right">Unit Dialokasikan</th>
                        <th className="py-2 text-right">Nilai Operasional</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.topProducts.map((p) => (
                        <tr key={p.name}>
                          <td className="py-2.5 font-medium text-[#171329]">{p.name}</td>
                          <td className="py-2.5 text-right font-mono tabular-nums">{p.units}</td>
                          <td className="py-2.5 text-right font-mono font-bold text-[#6D28D9] tabular-nums">
                            {formatIDR(p.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
