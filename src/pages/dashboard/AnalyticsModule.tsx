import { useCallback, useEffect, useState } from 'react';
import { CalendarRange, Download, FileSpreadsheet, FileText, Lightbulb, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { AuthUser, UserProfile, WorkspaceSummary } from '../../types/saturia.ts';
import { BarComparisonChart, CashFlowLineChart, HorizontalBreakdownChart } from '../../components/Charts.tsx';
import { formatIDR } from '../../lib/currency.ts';
import { useRealtimeRefresh } from '../../lib/realtime.ts';

interface AnalyticsPayload {
  range: string;
  generatedAt?: string;
  periodLabel?: string;
  transactionCount?: number;
  orderCount?: number;
  monthlyFinance?: { month: string; income: number; expense: number; net: number }[];
  taskBreakdown: { todo: number; in_progress: number; review: number; completed: number };
  financeSummary: { income: number; expense: number; net: number };
  topProducts: { name: string; units: number; revenue: number }[];
  inventoryMovements: {
    id: string;
    productName: string;
    type: 'stock_in' | 'stock_out' | 'adjustment';
    quantityDelta: number;
    previousStock: number;
    newStock: number;
    reason: string;
    createdAt: string;
  }[];
  projectProgress: { id: string; name: string; progress: number; status: string }[];
  smartInsights: { title: string; detail: string; kind: 'positive' | 'attention' | 'neutral' }[];
}

function escapeXml(value: string | number) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function downloadTextFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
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
    setError(null);
    const params = new URLSearchParams({ range });
    if (range === 'custom' && fromDate) {
      params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
    }
    try {
      const res = await apiFetch<AnalyticsPayload>(`/api/workspaces/${workspace.id}/analytics?${params.toString()}`);
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tidak dapat memuat analitik untuk rentang waktu ini.');
    } finally {
      setLoading(false);
    }
  }, [workspace.id, range, fromDate, toDate, userPlan]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  useRealtimeRefresh(loadAnalytics, workspace.id);

  const exportExcel = () => {
    if (!data) return;
    const rows = [
      ['SATURIA Laporan Workspace', workspace.name],
      ['Periode', data.periodLabel ?? data.range],
      ['Dihasilkan', data.generatedAt ? new Date(data.generatedAt).toLocaleString('id-ID') : new Date().toLocaleString('id-ID')],
      [],
      ['Ringkasan Keuangan', 'Nilai'],
      ['Pemasukan', data.financeSummary.income],
      ['Pengeluaran', data.financeSummary.expense],
      ['Arus Kas Bersih', data.financeSummary.net],
      [],
      ['Status Tugas', 'Jumlah'],
      ['Akan Dikerjakan', data.taskBreakdown.todo],
      ['Sedang Berjalan', data.taskBreakdown.in_progress],
      ['Dalam Tinjauan', data.taskBreakdown.review],
      ['Selesai', data.taskBreakdown.completed],
      [],
      ['Proyek', 'Progres (%)', 'Status'],
      ...data.projectProgress.map((project) => [project.name, project.progress, project.status]),
      [],
      ['Log Aktivitas Inventaris', 'Jenis', 'Perubahan', 'Stok Sesudah', 'Waktu'],
      ...data.inventoryMovements.map((movement) => [
        movement.productName,
        movement.type === 'stock_in' ? 'Stok Masuk' : movement.type === 'stock_out' ? 'Stok Keluar' : 'Penyesuaian',
        movement.quantityDelta,
        movement.newStock,
        new Date(movement.createdAt).toLocaleString('id-ID'),
      ]),
      [],
      ['Wawasan', 'Keterangan'],
      ...data.smartInsights.map((insight) => [insight.title, insight.detail]),
    ];

    const worksheet = rows
      .map((row) =>
        `<Row>${row.map((cell) => `<Cell><Data ss:Type="${typeof cell === 'number' ? 'Number' : 'String'}">${escapeXml(cell ?? '')}</Data></Cell>`).join('')}</Row>`,
      )
      .join('');
    const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:x="urn:schemas-microsoft-com:office:excel"
xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="Header"><Font ss:Bold="1"/><Interior ss:Color="#EDE9FE" ss:Pattern="Solid"/></Style></Styles>
<Worksheet ss:Name="Laporan"><Table>${worksheet}</Table></Worksheet>
</Workbook>`;
    downloadTextFile(`laporan-${workspace.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.xls`, xml, 'application/vnd.ms-excel');
  };

  const exportPdf = () => {
    if (!data) return;
    const statusRows = [
      ['Akan Dikerjakan', data.taskBreakdown.todo],
      ['Sedang Berjalan', data.taskBreakdown.in_progress],
      ['Dalam Tinjauan', data.taskBreakdown.review],
      ['Selesai', data.taskBreakdown.completed],
    ];
    const reportHtml = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Laporan ${escapeXml(workspace.name)}</title>
          <style>
            @page{size:A4;margin:14mm}
            *{box-sizing:border-box}
            body{font-family:Arial,sans-serif;color:#171329;margin:0;font-size:12px}
            .header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #6d28d9;padding-bottom:14px;margin-bottom:18px}
            h1{font-size:22px;margin:0 0 5px}.meta{color:#77748A;font-size:11px}
            .cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:16px 0}
            .card{border:1px solid #e4e1ec;border-radius:10px;padding:12px}.card b{display:block;font-size:17px;margin-top:7px}
            h2{font-size:14px;margin:20px 0 8px}
            table{width:100%;border-collapse:collapse;margin-top:8px}
            th,td{border:1px solid #ddd;padding:8px;text-align:left;vertical-align:top}
            th{background:#ede9fe;color:#3b0764;font-size:11px}
            td{font-size:11px}
            .insight{border:1px solid #ede9fe;background:#faf9ff;border-left:4px solid #6d28d9;border-radius:8px;padding:9px;margin:7px 0}
            .footer{position:fixed;bottom:-8mm;left:0;right:0;text-align:right;color:#77748A;font-size:9px;border-top:1px solid #ddd;padding-top:6px}
            @media print{.page-break{break-before:page}.footer{position:fixed}}
          </style>
        </head>
        <body>
          <div class="header">
            <div><h1>Laporan Workspace</h1><strong>${escapeXml(workspace.name)}</strong></div>
            <div class="meta" style="text-align:right">SATURIA<br/>${escapeXml(new Date(data.generatedAt ?? Date.now()).toLocaleString('id-ID'))}</div>
          </div>
          <p class="meta">Periode laporan: ${escapeXml(data.periodLabel ?? data.range)}</p>
          <div class="cards">
            <div class="card">Pemasukan<b>${escapeXml(formatIDR(data.financeSummary.income))}</b></div>
            <div class="card">Pengeluaran<b>${escapeXml(formatIDR(data.financeSummary.expense))}</b></div>
            <div class="card">Arus Kas Bersih<b>${escapeXml(formatIDR(data.financeSummary.net))}</b></div>
          </div>
          <h2>Ringkasan Produktivitas</h2>
          <table>
            <thead><tr><th>Status Tugas</th><th>Jumlah</th></tr></thead>
            <tbody>${statusRows.map((row) => `<tr><td>${escapeXml(row[0])}</td><td>${escapeXml(row[1])}</td></tr>`).join('')}</tbody>
          </table>
          <h2>Wawasan</h2>
          ${data.smartInsights.map((insight) => `<div class="insight"><strong>${escapeXml(insight.title)}</strong><br/>${escapeXml(insight.detail)}</div>`).join('')}
          ${data.inventoryMovements.length > 0 ? `
            <div class="page-break">
              <h2>Log Aktivitas Inventaris</h2>
              <table>
                <thead><tr><th>Waktu</th><th>Produk</th><th>Jenis</th><th>Perubahan</th><th>Stok Sesudah</th></tr></thead>
                <tbody>${data.inventoryMovements.map((movement) => `<tr><td>${escapeXml(new Date(movement.createdAt).toLocaleString('id-ID'))}</td><td>${escapeXml(movement.productName)}</td><td>${escapeXml(movement.type === 'stock_in' ? 'Stok Masuk' : movement.type === 'stock_out' ? 'Stok Keluar' : 'Penyesuaian')}</td><td>${escapeXml(movement.quantityDelta)}</td><td>${escapeXml(movement.newStock)}</td></tr>`).join('')}</tbody>
              </table>
            </div>` : ''}
          <div class="footer">Dibuat oleh SATURIA | Dokumen laporan workspace</div>
        </body>
      </html>`;

    const printFrame = document.createElement('iframe');
    printFrame.title = `Laporan ${workspace.name}`;
    printFrame.style.position = 'fixed';
    printFrame.style.right = '0';
    printFrame.style.bottom = '0';
    printFrame.style.width = '0';
    printFrame.style.height = '0';
    printFrame.style.border = '0';
    printFrame.setAttribute('aria-hidden', 'true');
    document.body.appendChild(printFrame);

    const frameDocument = printFrame.contentWindow?.document;
    if (!frameDocument || !printFrame.contentWindow) {
      printFrame.remove();
      return;
    }
    frameDocument.open();
    frameDocument.write(reportHtml);
    frameDocument.close();

    window.setTimeout(() => {
      printFrame.contentWindow?.focus();
      printFrame.contentWindow?.print();
      window.setTimeout(() => printFrame.remove(), 1500);
    }, 300);
  };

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
          {data && (
            <>
              <button
                type="button"
                onClick={exportExcel}
                className="inline-flex items-center gap-2 rounded-xl border border-[#EDE9FE] bg-white px-3.5 py-2 text-xs font-bold text-[#3B0764]"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />
                Unduh Excel
              </button>
              <button
                type="button"
                onClick={exportPdf}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-3.5 py-2 text-xs font-bold text-white"
              >
                <FileText className="h-4 w-4" />
                Unduh PDF
              </button>
            </>
          )}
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

      {!data && error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-[#DC2626]">{error}</div>
      ) : !data ? (
        <div className="h-64 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-[20px] border border-emerald-100 bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#77748A]">Pemasukan</p>
                <TrendingUp className="h-4 w-4 text-[#16A34A]" />
              </div>
              <p className="mt-3 font-display text-xl font-extrabold text-[#16A34A] sm:text-2xl">{formatIDR(data.financeSummary.income)}</p>
            </div>
            <div className="rounded-[20px] border border-orange-100 bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#77748A]">Pengeluaran</p>
                <TrendingDown className="h-4 w-4 text-[#F97316]" />
              </div>
              <p className="mt-3 font-display text-xl font-extrabold text-[#F97316] sm:text-2xl">{formatIDR(data.financeSummary.expense)}</p>
            </div>
            <div className="rounded-[20px] border border-[#DDD6FE] bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#77748A]">Arus Kas Bersih</p>
                <CalendarRange className="h-4 w-4 text-[#6D28D9]" />
              </div>
              <p className={`mt-3 font-display text-xl font-extrabold sm:text-2xl ${data.financeSummary.net >= 0 ? 'text-[#6D28D9]' : 'text-[#DC2626]'}`}>{formatIDR(data.financeSummary.net)}</p>
            </div>
            <div className="rounded-[20px] border border-[#F5C542]/40 bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#77748A]">Aktivitas</p>
                <Sparkles className="h-4 w-4 text-[#A16207]" />
              </div>
              <p className="mt-3 font-display text-xl font-extrabold text-[#171329] sm:text-2xl">{data.transactionCount ?? 0}</p>
              <p className="mt-1 text-[11px] text-[#77748A]">transaksi dalam periode ini</p>
            </div>
          </div>

          <div className="rounded-3xl border border-[#EDE9FE] bg-white p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#171329]">Performa Keuangan</h2>
                <p className="text-xs text-[#77748A]">Pemasukan, pengeluaran, dan arus kas untuk periode laporan</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#77748A]">Kas bersih</p>
                <p className="font-display text-lg font-bold text-[#6D28D9]">{formatIDR(data.financeSummary.net)}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="xl:col-span-5">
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
              <div className="min-w-0 xl:col-span-7">
                <p className="mb-2 text-xs font-bold text-[#77748A]">Arus Kas Bersih Bulanan</p>
                <CashFlowLineChart
                  data={(data.monthlyFinance ?? []).map((month) => ({
                    label: month.month,
                    value: month.net,
                  }))}
                />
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

          {/* Inventory Activity Log */}
          {workspace.type === 'business' && (
            <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
              <h2 className="font-display text-base font-bold text-[#171329] mb-4">Log Aktivitas Inventaris</h2>
              {data.inventoryMovements.length === 0 ? (
                <p className="text-sm text-[#77748A]">Belum ada pergerakan stok pada rentang tanggal ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#EDE9FE] text-xs text-[#77748A]">
                      <tr>
                        <th className="py-2">Waktu</th>
                        <th className="py-2">Produk</th>
                        <th className="py-2">Jenis</th>
                        <th className="py-2 text-right">Perubahan</th>
                        <th className="py-2 text-right">Stok Sesudah</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.inventoryMovements.map((movement) => (
                        <tr key={movement.id}>
                          <td className="py-2.5 text-xs text-[#77748A]">
                            {new Date(movement.createdAt).toLocaleString('id-ID')}
                          </td>
                          <td className="py-2.5 font-medium text-[#171329]">{movement.productName}</td>
                          <td className="py-2.5 text-xs">
                            {movement.type === 'stock_in'
                              ? 'Stok Masuk'
                              : movement.type === 'stock_out'
                                ? 'Stok Keluar'
                                : 'Penyesuaian'}
                          </td>
                          <td className={`py-2.5 text-right font-mono font-bold tabular-nums ${movement.quantityDelta >= 0 ? 'text-[#16A34A]' : 'text-[#F97316]'}`}>
                            {movement.quantityDelta >= 0 ? '+' : ''}{movement.quantityDelta}
                          </td>
                          <td className="py-2.5 text-right font-mono font-bold text-[#6D28D9] tabular-nums">
                            {movement.newStock}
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
