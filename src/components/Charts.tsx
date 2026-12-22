import { useState } from 'react';
import { formatIDR } from '../lib/currency.ts';

export function BarComparisonChart({
  data,
}: {
  data: { label: string; primary: number; secondary: number; primaryName?: string; secondaryName?: string }[];
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-[#EDE9FE] text-sm text-[#77748A]">
        Belum ada catatan keuangan untuk perbandingan grafik.
      </div>
    );
  }

  const maxVal = Math.max(10, ...data.flatMap((d) => [d.primary, d.secondary]));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-5 text-xs font-medium text-[#77748A]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#6D28D9]" />
          <span>{data[0]?.primaryName ?? 'Pemasukan'}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#F97316]" />
          <span>{data[0]?.secondaryName ?? 'Pengeluaran'}</span>
        </span>
      </div>

      <div className="relative h-52 w-full">
        <div className="grid h-44 items-end gap-4 border-b border-[#EDE9FE] pb-2" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
          {data.map((d, idx) => {
            const h1 = Math.max(4, Math.round((d.primary / maxVal) * 100));
            const h2 = Math.max(4, Math.round((d.secondary / maxVal) * 100));
            return (
              <div
                key={d.label}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                className="relative flex h-full items-end justify-center gap-1.5 group"
              >
                {hoverIdx === idx && (
                  <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-lg border border-[#EDE9FE] bg-[#171329] px-2.5 py-1.5 text-[11px] text-white shadow-md tabular-nums">
                    <div>
                      {d.primaryName ?? 'Pemasukan'}: {formatIDR(d.primary)}
                    </div>
                    <div>
                      {d.secondaryName ?? 'Pengeluaran'}: {formatIDR(d.secondary)}
                    </div>
                  </div>
                )}
                <div
                  className="w-5 sm:w-7 rounded-t-md bg-[#6D28D9] transition-all duration-300 group-hover:bg-[#3B0764]"
                  style={{ height: `${h1}%` }}
                />
                <div
                  className="w-5 sm:w-7 rounded-t-md bg-[#F97316] transition-all duration-300 group-hover:bg-orange-600"
                  style={{ height: `${h2}%` }}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-2 grid gap-4 text-center text-xs font-mono text-[#77748A] tabular-nums" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
          {data.map((d) => (
            <span key={d.label} className="truncate">
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CashFlowLineChart({
  data,
}: {
  data: { label: string; value: number }[];
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-[#EDE9FE] text-sm text-[#77748A]">
        Catat transaksi untuk memvisualisasikan arus kas bersih dari waktu ke waktu.
      </div>
    );
  }

  const width = 460;
  const height = 160;
  const padX = 24;
  const padY = 20;
  const vals = data.map((d) => d.value);
  const minVal = Math.min(0, ...vals);
  const maxVal = Math.max(10, ...vals);
  const span = Math.max(1, maxVal - minVal);

  const points = data.map((d, idx) => {
    const x = data.length === 1 ? width / 2 : padX + (idx / (data.length - 1)) * (width - padX * 2);
    const y = height - padY - ((d.value - minVal) / span) * (height - padY * 2);
    return { x, y, ...d };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const area = `${points[0].x},${height - padY} ${polyline} ${points[points.length - 1].x},${height - padY}`;
  const yZero = height - padY - ((0 - minVal) / span) * (height - padY * 2);

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full overflow-visible" role="img" aria-label="Grafik garis arus kas bersih bulanan">
        <defs>
          <linearGradient id="saturiaCashArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((line) => {
          const y = padY + ((height - padY * 2) / 3) * line;
          return <line key={line} x1={padX} y1={y} x2={width - padX} y2={y} stroke="#EDE9FE" strokeWidth="1" />;
        })}
        <line x1={padX} y1={yZero} x2={width - padX} y2={yZero} stroke="#A78BFA" strokeWidth="1" strokeDasharray="5 5" />
        <polygon points={area} fill="url(#saturiaCashArea)" />
        {points.length === 1 ? (
          <line
            x1={padX}
            y1={points[0].y}
            x2={width - padX}
            y2={points[0].y}
            stroke="#6D28D9"
            strokeWidth="3"
            strokeLinecap="round"
          />
        ) : (
          <polyline fill="none" stroke="#6D28D9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={polyline} />
        )}
        {points.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#F97316" stroke="#FFFFFF" strokeWidth="2" />
          </g>
        ))}
      </svg>
      <div className="flex items-center justify-between px-2 text-xs font-mono text-[#77748A] tabular-nums">
        {points.map((p) => (
          <span key={p.label}>
            {p.label}: {formatIDR(p.value)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function HorizontalBreakdownChart({
  items,
  valuePrefix = 'Rp ',
}: {
  items: { label: string; value: number }[];
  valuePrefix?: string;
}) {
  if (items.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-[#EDE9FE] text-sm text-[#77748A]">
        Belum ada entri terkategori.
      </div>
    );
  }

  const max = Math.max(1, ...items.map((i) => i.value));

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const pct = Math.max(4, Math.round((item.value / max) * 100));
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#171329] truncate">{item.label}</span>
              <span className="font-mono font-semibold text-[#171329] tabular-nums">
                {valuePrefix}
                {item.value.toLocaleString('id-ID')}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#FAF9FF] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  idx % 2 === 0 ? 'bg-[#6D28D9]' : 'bg-[#F97316]'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function UserGrowthChart({
  data,
}: {
  data: { label: string; count: number }[];
}) {
  const maxCount = Math.max(1, ...data.map((item) => item.count));

  if (data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-white/20 text-sm text-purple-100/70">
        Grafik pengguna belum tersedia.
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label="Grafik jumlah pengguna baru SATURIA per bulan"
      className="grid h-64 grid-cols-6 items-end gap-2 sm:gap-4"
    >
      {data.map((item) => {
        const height = item.count === 0 ? 4 : Math.max(12, Math.round((item.count / maxCount) * 100));
        return (
          <div key={item.label} className="flex h-full min-w-0 flex-col items-center justify-end gap-2">
            <span className="text-xs font-semibold tabular-nums text-white">{item.count.toLocaleString('id-ID')}</span>
            <div className="flex h-40 w-full items-end rounded-t-lg bg-white/10">
              <div
                className="w-full rounded-t-lg bg-gradient-to-t from-[#6D28D9] to-[#FB923C] transition-[height] duration-500"
                style={{ height: `${height}%` }}
                aria-hidden="true"
              />
            </div>
            <span className="truncate text-[10px] text-purple-100/75 sm:text-xs">{item.label}</span>
          </div>
        );
      })}
    </div>
  );
}
