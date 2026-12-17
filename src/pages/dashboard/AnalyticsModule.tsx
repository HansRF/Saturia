import { useEffect, useMemo, useState } from 'react';
import { Lightbulb, Sparkles } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { AuthUser, UserProfile, WorkspaceSummary } from '../../types/saturia.ts';
import { HorizontalBreakdownChart } from '../../components/Charts.tsx';
import { StatsScene3D, type StatPillarDatum } from '../../components/StatsScene3D.tsx';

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
  const [selectedPillarId, setSelectedPillarId] = useState<string>('tasks');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ range });
    if (range === 'custom' && fromDate) {
      params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
    }
    apiFetch<AnalyticsPayload>(`/api/workspaces/${workspace.id}/analytics?${params.toString()}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setData(null);
          setError(err instanceof Error ? err.message : 'Tidak dapat memuat analitik untuk rentang waktu ini.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspace.id, range, fromDate, toDate, userPlan]);

  const livePillars: StatPillarDatum[] = useMemo(() => {
    if (!data) return [];
    const totalTasks =
      data.taskBreakdown.todo +
      data.taskBreakdown.in_progress +
      data.taskBreakdown.review +
      data.taskBreakdown.completed;
    const taskRate = totalTasks > 0 ? Math.round((data.taskBreakdown.completed / totalTasks) * 100) : 65;

    const avgProject =
      data.projectProgress.length > 0
        ? Math.round(data.projectProgress.reduce((s, p) => s + p.progress, 0) / data.projectProgress.length)
        : 70;

    const { income, expense } = data.financeSummary;
    const cashMargin =
      income > 0
        ? Math.max(15, Math.min(98, Math.round(((income - expense) / income) * 100)))
        : expense > 0
          ? 28
          : 72;

    const attentionCount = data.smartInsights.filter((i) => i.kind === 'attention').length;
    const readiness = Math.max(25, Math.min(98, Math.round((taskRate + avgProject + cashMargin) / 3) - attentionCount * 5));

    return [
      {
        id: 'tasks',
        label: 'Penyelesaian Tugas Unit',
        shortLabel: 'Eksekusi Tugas',
        value: Math.max(18, taskRate),
        displayValue: totalTasks > 0 ? `${taskRate}% (${data.taskBreakdown.completed}/${totalTasks})` : 'Siap Diisi',
        problemSolved: 'Mengurai antrean kerja yang menumpuk tanpa penanggung jawab.',
        detail: `${data.taskBreakdown.in_progress} tugas sedang dikerjakan dan ${data.taskBreakdown.review} menunggu tinjauan tim.`,
        colorHex: '#6D28D9',
      },
      {
        id: 'projects',
        label: 'Progres Proyek Lintas Bagian',
        shortLabel: 'Proyek Aktif',
        value: Math.max(20, avgProject),
        displayValue: `${avgProject}% rata-rata`,
        problemSolved: 'Menjaga milestone tiap unit tetap sinkron tanpa laporan manual berulang.',
        detail: `${data.projectProgress.length} inisiatif proyek aktif tercatat pada ${workspace.name}.`,
        colorHex: '#8B5CF6',
      },
      {
        id: 'finance',
        label: 'Kesehatan Arus Kas Unit',
        shortLabel: 'Kesehatan Kas',
        value: cashMargin,
        displayValue: income > 0 ? `${cashMargin}% margin` : 'Terpantau',
        problemSolved: 'Memisahkan arus kas operasional agar tidak tercampur dana pribadi.',
        detail: `Pemasukan periode $${income.toLocaleString('id-ID')} dibanding pengeluaran $${expense.toLocaleString('id-ID')}.`,
        colorHex: '#F97316',
      },
      {
        id: 'readiness',
        label: 'Indeks Kesiapan Operasional',
        shortLabel: 'Kesiapan Unit',
        value: readiness,
        displayValue: `${readiness} / 100`,
        problemSolved: 'Membaca sinyal dini stok menipis & beban tim sebelum menghambat layanan.',
        detail:
          attentionCount > 0
            ? `${attentionCount} poin perlu perhatian segera terdeteksi di wawasan cerdas.`
            : 'Seluruh indikator operasional berada pada zona stabil.',
        colorHex: '#FB923C',
      },
    ];
  }, [data, workspace.name]);

  const activePillar = livePillars.find((p) => p.id === selectedPillarId) ?? livePillars[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] mb-1">
            <Sparkles className="h-3.5 w-3.5 text-[#F97316]" />
            <span>Semua Rentang Terbuka Gratis</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#171329]">Analitik 3D & Wawasan Operasional</h1>
          <p className="text-sm text-[#77748A]">
            Visualisasi statistik 3D interaktif dan diagnostik berbasis data nyata untuk {workspace.name}.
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
          {/* Interactive 3D Telemetry Stage inside Dashboard */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 rounded-3xl border border-[#EDE9FE] bg-[#171329] p-5 sm:p-6 text-white">
            <div className="lg:col-span-8">
              <StatsScene3D
                title={`Panggung Statistik 3D — ${workspace.name}`}
                subtitle="Klik atau arahkan kursor ke setiap pilar 3D untuk membaca solusi operasional workspace"
                pillars={livePillars}
                selectedPillarId={selectedPillarId}
                onSelectPillar={setSelectedPillarId}
                heightClass="h-[320px] sm:h-[360px]"
                darkBackdrop
              />
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#251B47] p-5">
              {activePillar && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#FB923C]">{activePillar.shortLabel}</span>
                    <span
                      className="font-mono text-sm font-bold tabular-nums"
                      style={{ color: activePillar.colorHex }}
                    >
                      {activePillar.displayValue}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-white">{activePillar.label}</h2>
                  <p className="text-xs leading-relaxed text-purple-100/85">{activePillar.detail}</p>
                  <div className="rounded-xl border border-white/10 bg-[#171329]/80 p-3.5">
                    <p className="text-[11px] font-semibold text-[#FB923C]">Masalah yang Diselesaikan</p>
                    <p className="mt-1 text-xs leading-relaxed text-purple-100/85">{activePillar.problemSolved}</p>
                  </div>
                </div>
              )}

              <div className="border-t border-white/10 pt-3 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-purple-200/70">Kas Bersih Periode</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-white tabular-nums">
                    ${data.financeSummary.net.toLocaleString('id-ID')}
                  </p>
                </div>
                <div>
                  <p className="text-purple-200/70">Proyek Terpantau</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-[#FB923C] tabular-nums">
                    {data.projectProgress.length} unit
                  </p>
                </div>
              </div>
            </div>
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
                            ${p.revenue.toLocaleString('id-ID')}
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
