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

  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const width = 640;
  const height = 260;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 42;
  const vals = data.map((d) => d.value);
  const rawMin = Math.min(0, ...vals);
  const rawMax = Math.max(10, ...vals);
  const padding = Math.max(10, (rawMax - rawMin) * 0.12);
  const minVal = rawMin - padding;
  const maxVal = rawMax + padding;
  const span = Math.max(1, maxVal - minVal);

  const points = data.map((d, idx) => {
    const chartWidth = width - padLeft - padRight;
    const chartHeight = height - padTop - padBottom;
    const x = data.length === 1 ? padLeft + chartWidth / 2 : padLeft + (idx / (data.length - 1)) * chartWidth;
    const y = padTop + chartHeight - ((d.value - minVal) / span) * chartHeight;
    return { x, y, ...d };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const chartBottom = height - padBottom;
  const area = data.length === 1
    ? `${points[0].x - 8},${chartBottom} ${points[0].x + 8},${chartBottom} ${points[0].x + 8},${points[0].y} ${points[0].x - 8},${points[0].y}`
    : `${points[0].x},${chartBottom} ${polyline} ${points[points.length - 1].x},${chartBottom}`;
  const yTicks = Array.from({ length: 5 }, (_, idx) => {
    const ratio = idx / 4;
    const value = minVal + span * (1 - ratio);
    const y = padTop + ((height - padTop - padBottom) * ratio);
    return { value, y };
  });

  return (
    <div className="relative space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[300px] w-full overflow-visible sm:h-[340px] lg:h-[380px]"
        role="img"
        aria-label="Grafik garis arus kas bersih bulanan"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="saturiaCashArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.30" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.02" />
          </linearGradient>
          <filter id="saturiaPointShadow" x="-100%" y="-100%" width="300%" height="300%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#6D28D9" floodOpacity="0.28" />
          </filter>
        </defs>

        {yTicks.map((tick, idx) => (
          <g key={`y-${idx}`}>
            <line
              x1={padLeft}
              y1={tick.y}
              x2={width - padRight}
              y2={tick.y}
              className="cash-grid-line"
              stroke="#E5E7EB"
              strokeWidth="1"
            />
            <text
              x={padLeft - 10}
              y={tick.y + 4}
              textAnchor="end"
              className="cash-axis-label"
              fill="#8A8799"
              fontSize="11"
            >
              {tick.value === 0 ? '0' : formatIDR(Math.round(tick.value))}
            </text>
          </g>
        ))}

        {points.map((point, idx) => (
          <g key={`x-${point.label}`}>
            <text
              x={point.x}
              y={height - 12}
              textAnchor="middle"
              className="cash-axis-label"
              fill="#8A8799"
              fontSize="11"
            >
              {point.label}
            </text>
            <rect
              x={point.x - Math.max(18, (width - padLeft - padRight) / Math.max(1, points.length) / 2)}
              y={padTop}
              width={Math.max(36, (width - padLeft - padRight) / Math.max(1, points.length))}
              height={height - padTop - padBottom}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(idx)}
            />
          </g>
        ))}

        {points.length === 1 ? (
          <line
            x1={padLeft}
            y1={points[0].y}
            x2={width - padRight}
            y2={points[0].y}
            stroke="#7C3AED"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        ) : (
          <>
            <polygon points={area} fill="url(#saturiaCashArea)" />
            <polyline
              fill="none"
              stroke="#7C3AED"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polyline}
            />
          </>
        )}

        {points.map((point, idx) => (
          <g key={`point-${point.label}`}>
            {hoverIdx === idx && (
              <line
                x1={point.x}
                y1={padTop}
                x2={point.x}
                y2={chartBottom}
                stroke="#F5C542"
                strokeWidth="1.5"
                strokeDasharray="4 5"
              />
            )}
            <circle
              cx={point.x}
              cy={point.y}
              r={hoverIdx === idx ? 7 : 5}
              fill="#F97316"
              stroke="#FFFFFF"
              strokeWidth="3"
              filter="url(#saturiaPointShadow)"
            />
            {hoverIdx === idx && (
              <g>
                <rect
                  x={Math.min(width - 172, Math.max(padLeft, point.x - 78))}
                  y={Math.max(padTop, point.y - 58)}
                  width="156"
                  height="42"
                  rx="10"
                  className="cash-tooltip"
                  fill="#171329"
                />
                <text
                  x={Math.min(width - 164, Math.max(padLeft + 8, point.x - 70))}
                  y={Math.max(padTop + 16, point.y - 42)}
                  fill="#FFFFFF"
                  fontSize="10"
                  fontWeight="700"
                >
                  {point.label}
                </text>
                <text
                  x={Math.min(width - 164, Math.max(padLeft + 8, point.x - 70))}
                  y={Math.max(padTop + 30, point.y - 28)}
                  fill="#F5C542"
                  fontSize="11"
                  fontWeight="800"
                >
                  {formatIDR(point.value)}
                </text>
              </g>
            )}
          </g>
        ))}
      </svg>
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
