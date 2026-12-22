import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownUp, Package, Plus } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { Product, StockMovement, Supplier, WorkspaceSummary } from '../../types/saturia.ts';
import { AnimatedNumber, ModalDialog } from '../../components/MotionPrimitives.tsx';
import { useRealtimeRefresh } from '../../lib/realtime.ts';

interface InventoryPayload {
  summary: {
    totalProducts: number;
    totalStock: number;
    lowStockProducts: number;
    inventoryValue: number;
  };
  products: Product[];
  movements: StockMovement[];
  suppliers: Supplier[];
}

export function InventoryModule({
  workspace,
  searchQuery,
}: {
  workspace: WorkspaceSummary;
  searchQuery: string;
}) {
  const [data, setData] = useState<InventoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Stock Movement Modal
  const [moveOpen, setMoveOpen] = useState(false);
  const [mProductId, setMProductId] = useState('');
  const [mType, setMType] = useState<'stock_in' | 'stock_out' | 'adjustment'>('stock_in');
  const [mQty, setMQty] = useState('10');
  const [mReason, setMReason] = useState('');

  const canWrite = workspace.permissions.includes('inventory:write');

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<InventoryPayload>(`/api/workspaces/${workspace.id}/inventory`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data inventaris.');
    } finally {
      setLoading(false);
    }
  }, [workspace.id]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  useRealtimeRefresh(loadInventory, workspace.id);

  const handleMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch(`/api/workspaces/${workspace.id}/inventory/movements`, {
        method: 'POST',
        body: JSON.stringify({
          productId: mProductId,
          type: mType,
          quantity: Number(mQty),
          reason: mReason,
        }),
      });
      setMoveOpen(false);
      setMReason('');
      loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat pergerakan stok.');
    }
  };

  if (loading) {
    return <div className="h-64 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />;
  }

  if (!data) {
    return <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-[#DC2626]">{error}</div>;
  }

  const categories = Array.from(new Set(data.products.map((p) => p.category)));
  const q = searchQuery.toLowerCase();
  const visibleProducts = data.products.filter((p) => {
    if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
    if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q)) return false;
    return true;
  });

  const supplierName = (id: string | null) => data.suppliers.find((s) => s.id === id)?.name ?? 'Belum tersedia';

  const movementLabels: Record<string, string> = {
    stock_in: 'Stok Masuk',
    stock_out: 'Stok Keluar',
    adjustment: 'Penyesuaian',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171329]">Manajemen Inventaris</h1>
          <p className="text-sm text-[#77748A]">
            Pantau stok, penyesuaian masuk/keluar, pemetaan pemasok, dan notifikasi stok menipis.
          </p>
        </div>

        {canWrite && data.products.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMProductId(data.products[0].id);
              setMType('stock_in');
              setMQty('10');
              setMoveOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" />
            <span>Catat Pergerakan Stok</span>
          </button>
        )}
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-[#DC2626]">{error}</div>}

      {/* Inventory KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
          <p className="text-xs font-semibold text-[#77748A]">Total Produk</p>
          <p className="mt-2 font-display text-2xl font-extrabold text-[#171329]">
            <AnimatedNumber value={data.summary.totalProducts} />
          </p>
        </div>
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
          <p className="text-xs font-semibold text-[#77748A]">Total Unit Stok</p>
          <p className="mt-2 font-display text-2xl font-extrabold text-[#6D28D9]">
            <AnimatedNumber value={data.summary.totalStock} />
          </p>
        </div>
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
          <p className="text-xs font-semibold text-[#77748A]">SKU Stok Menipis</p>
          <p className="mt-2 font-display text-2xl font-extrabold text-[#F97316]">
            <AnimatedNumber value={data.summary.lowStockProducts} />
          </p>
        </div>
        <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
          <p className="text-xs font-semibold text-[#77748A]">Valuasi Modal Stok</p>
          <p className="mt-2 font-display text-2xl font-extrabold text-[#171329]">
            <AnimatedNumber value={Math.round(data.summary.inventoryValue)} prefix="Rp " />
          </p>
        </div>
      </div>

      {/* Category Filter */}
      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
              categoryFilter === 'all' ? 'border-[#6D28D9] bg-[#EDE9FE] text-[#3B0764]' : 'border-[#EDE9FE] bg-white text-[#77748A]'
            }`}
          >
            Semua Kategori
          </button>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategoryFilter(c)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                categoryFilter === c ? 'border-[#6D28D9] bg-[#EDE9FE] text-[#3B0764]' : 'border-[#EDE9FE] bg-white text-[#77748A]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {/* Stock List Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#EDE9FE] bg-white">
        {visibleProducts.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#77748A]">
            <Package className="mx-auto mb-2 h-8 w-8 text-[#8B5CF6]" />
            Belum ada item inventaris. Tambahkan produk di Manajemen Bisnis untuk melacak stok di sini.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#EDE9FE] bg-[#FAF9FF] text-xs font-semibold text-[#77748A]">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Pemasok</th>
                <th className="px-4 py-3 text-right">Tersedia</th>
                <th className="px-4 py-3 text-right">Batas Min</th>
                <th className="px-4 py-3">Status Stok</th>
                <th className="px-4 py-3 text-right">Penyesuaian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleProducts.map((p) => {
                const isLow = p.stock <= p.minStock;
                return (
                  <tr key={p.id} className="hover:bg-[#FAF9FF]/60">
                    <td className="px-4 py-3 font-mono text-xs text-[#77748A]">{p.sku}</td>
                    <td className="px-4 py-3 font-semibold text-[#171329]">{p.name}</td>
                    <td className="px-4 py-3 text-xs text-[#77748A]">{p.category}</td>
                    <td className="px-4 py-3 text-xs text-[#77748A]">{supplierName(p.supplierId)}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">{p.stock}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#77748A] tabular-nums">{p.minStock}</td>
                    <td className="px-4 py-3">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>Stok Menipis</span>
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-[#16A34A]">Aman</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => {
                            setMProductId(p.id);
                            setMType('stock_in');
                            setMQty('10');
                            setMoveOpen(true);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#6D28D9] hover:underline"
                        >
                          <ArrowDownUp className="h-3.5 w-3.5" />
                          <span>Sesuaikan</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Stock Movement History */}
      <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
        <h2 className="font-display text-base font-bold text-[#171329] mb-4">Buku Besar Pergerakan Stok</h2>
        {data.movements.length === 0 ? (
          <p className="text-sm text-[#77748A]">Belum ada pergerakan stok yang tercatat.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.movements.slice(0, 15).map((m) => (
              <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-[#171329]">{m.productName}</p>
                  <p className="text-xs text-[#77748A]">
                    {movementLabels[m.type] ?? m.type} · {m.reason}
                  </p>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <p className={`font-bold ${m.quantityDelta >= 0 ? 'text-[#16A34A]' : 'text-[#F97316]'}`}>
                    {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta} unit
                  </p>
                  <p className="text-[#77748A]">
                    {m.previousStock} → {m.newStock}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Movement Modal */}
      <ModalDialog open={moveOpen} title="Catat Pergerakan Stok" onClose={() => setMoveOpen(false)}>
        <form onSubmit={handleMovement} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Produk</label>
            <select
              value={mProductId}
              onChange={(e) => setMProductId(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3 py-2 text-sm"
            >
              {data.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Saat ini: {p.stock})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Tipe Pergerakan</label>
              <select
                value={mType}
                onChange={(e) => setMType(e.target.value as 'stock_in' | 'stock_out' | 'adjustment')}
                className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3 py-2 text-sm"
              >
                <option value="stock_in">Stok Masuk</option>
                <option value="stock_out">Stok Keluar</option>
                <option value="adjustment">Penyesuaian Jumlah Pasti</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {mType === 'adjustment' ? 'Jumlah Stok Baru' : 'Jumlah'}
              </label>
              <input
                type="number"
                min={mType === 'adjustment' ? 0 : 1}
                required
                value={mQty}
                onChange={(e) => setMQty(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Alasan / Referensi</label>
            <input
              required
              value={mReason}
              onChange={(e) => setMReason(e.target.value)}
              placeholder="cth. Pengiriman restok pemasok atau stok opname"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setMoveOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white">
              Terapkan Pembaruan Stok
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
