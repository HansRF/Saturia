import { useCallback, useEffect, useState } from 'react';
import { Building2, Package, Plus, ShoppingCart, Trash2, Truck, Users } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import { useRealtimeRefresh } from '../../lib/realtime.ts';
import type {
  BusinessProfile,
  Customer,
  Order,
  OrderStatus,
  Product,
  Supplier,
  WorkspaceSummary,
} from '../../types/saturia.ts';
import { ConfirmDialog, ModalDialog } from '../../components/MotionPrimitives.tsx';
import { formatIDR } from '../../lib/currency.ts';

type BizTab = 'orders' | 'products' | 'customers' | 'suppliers' | 'profile';

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Menunggu',
  processing: 'Diproses',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

export function BusinessModule({
  workspace,
  searchQuery,
}: {
  workspace: WorkspaceSummary;
  searchQuery: string;
}) {
  const [tab, setTab] = useState<BizTab>('orders');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Product modal
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pCat, setPCat] = useState('Barang Ritel');
  const [pPrice, setPPrice] = useState('25');
  const [pCost, setPCost] = useState('12');
  const [pStock, setPStock] = useState('20');
  const [pMinStock, setPMinStock] = useState('5');
  const [pDesc, setPDesc] = useState('');
  const [deleteProd, setDeleteProd] = useState<Product | null>(null);

  // Order modal
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [oCustomerId, setOCustomerId] = useState('');
  const [oProductId, setOProductId] = useState('');
  const [oQty, setOQty] = useState('1');
  const [oStatus, setOStatus] = useState<OrderStatus>('pending');
  const [oNotes, setONotes] = useState('');

  // Customer modal
  const [custModalOpen, setCustModalOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cCompany, setCCompany] = useState('');

  // Supplier modal
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [sName, setSName] = useState('');
  const [sContact, setSContact] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sCat, setSCat] = useState('Pemasok Bahan');
  const [sLead, setSLead] = useState('7');

  const canWriteProducts = workspace.permissions.includes('products:write');
  const canWriteOrders = workspace.permissions.includes('orders:write');
  const canManageBiz = workspace.permissions.includes('business:manage');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, oRes, cRes, sRes, bpRes] = await Promise.all([
        apiFetch<{ products: Product[] }>(`/api/workspaces/${workspace.id}/products`),
        apiFetch<{ orders: Order[] }>(`/api/workspaces/${workspace.id}/orders`),
        apiFetch<{ customers: Customer[] }>(`/api/workspaces/${workspace.id}/customers`),
        apiFetch<{ suppliers: Supplier[] }>(`/api/workspaces/${workspace.id}/suppliers`),
        apiFetch<{ businessProfile: BusinessProfile | null }>(`/api/workspaces/${workspace.id}/business-profile`),
      ]);
      setProducts(pRes.products);
      setOrders(oRes.orders);
      setCustomers(cRes.customers);
      setSuppliers(sRes.suppliers);
      setProfile(
        bpRes.businessProfile ?? {
          workspaceId: workspace.id,
          businessName: workspace.name,
          category: workspace.industry,
          description: workspace.description,
          logoUrl: '',
          coverUrl: '',
          contactEmail: '',
          contactPhone: '',
          address: '',
          operatingHours: '',
          isPublic: false,
          updatedAt: new Date().toISOString(),
        },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data bisnis.');
    } finally {
      setLoading(false);
    }
  }, [workspace.id, workspace.name, workspace.industry, workspace.description]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useRealtimeRefresh(loadData, workspace.id);

  const openNewProduct = () => {
    setEditingProd(null);
    setPName('');
    setPSku('');
    setPCat('Barang Ritel');
    setPPrice('25');
    setPCost('12');
    setPStock('20');
    setPMinStock('5');
    setPDesc('');
    setProdModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProd(p);
    setPName(p.name);
    setPSku(p.sku);
    setPCat(p.category);
    setPPrice(String(p.price));
    setPCost(String(p.cost));
    setPStock(String(p.stock));
    setPMinStock(String(p.minStock));
    setPDesc(p.description);
    setProdModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const body = {
      name: pName,
      sku: pSku,
      category: pCat,
      price: Number(pPrice),
      cost: Number(pCost),
      stock: Number(pStock),
      minStock: Number(pMinStock),
      description: pDesc,
    };
    if (editingProd) {
      const res = await apiFetch<{ product: Product }>(`/api/workspaces/${workspace.id}/products/${editingProd.id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setProducts((prev) => prev.map((p) => (p.id === editingProd.id ? res.product : p)));
    } else {
      const res = await apiFetch<{ product: Product }>(`/api/workspaces/${workspace.id}/products`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setProducts((prev) => [res.product, ...prev]);
    }
    setProdModalOpen(false);
  };

  const handleDeleteProduct = async () => {
    if (!deleteProd) return;
    await apiFetch(`/api/workspaces/${workspace.id}/products/${deleteProd.id}`, { method: 'DELETE' });
    setProducts((prev) => prev.filter((p) => p.id !== deleteProd.id));
    setDeleteProd(null);
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{ order: Order }>(`/api/workspaces/${workspace.id}/orders`, {
        method: 'POST',
        body: JSON.stringify({
          customerId: oCustomerId || null,
          items: [{ productId: oProductId, quantity: Number(oQty) }],
          status: oStatus,
          notes: oNotes,
        }),
      });
      setOrders((prev) => [res.order, ...prev]);
      setOrderModalOpen(false);
      setFeedback(`Pesanan ${res.order.orderNumber} tercatat dan inventaris diperbarui.`);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat pesanan.');
    }
  };

  const handleOrderStatus = async (order: Order, status: OrderStatus) => {
    setError(null);
    try {
      const res = await apiFetch<{ order: Order }>(`/api/workspaces/${workspace.id}/orders/${order.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      setFeedback(`Pesanan ${order.orderNumber} diperbarui menjadi ${ORDER_STATUS_LABELS[status]}.`);
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tidak dapat memperbarui pesanan.');
    }
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ customer: Customer }>(`/api/workspaces/${workspace.id}/customers`, {
      method: 'POST',
      body: JSON.stringify({ name: cName, email: cEmail, phone: cPhone, company: cCompany }),
    });
    setCustomers((prev) => [res.customer, ...prev]);
    setCustModalOpen(false);
    setCName('');
    setCEmail('');
    setCPhone('');
    setCCompany('');
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ supplier: Supplier }>(`/api/workspaces/${workspace.id}/suppliers`, {
      method: 'POST',
      body: JSON.stringify({
        name: sName,
        contactName: sContact,
        email: sEmail,
        phone: sPhone,
        category: sCat,
        leadTimeDays: Number(sLead),
      }),
    });
    setSuppliers((prev) => [res.supplier, ...prev]);
    setSupModalOpen(false);
    setSName('');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const res = await apiFetch<{ businessProfile: BusinessProfile }>(
      `/api/workspaces/${workspace.id}/business-profile`,
      {
        method: 'PUT',
        body: JSON.stringify(profile),
      },
    );
    setProfile(res.businessProfile);
    setFeedback('Profil bisnis tersimpan.');
  };

  const q = searchQuery.toLowerCase();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171329]">Operasional & Rantai Pasok</h1>
          <p className="text-sm text-[#77748A]">
            Pencatatan permintaan kerja dengan sinkronisasi stok, katalog item, pelanggan, pemasok, dan profil usaha.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canWriteOrders && products.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setOProductId(products[0]?.id ?? '');
                setOCustomerId(customers[0]?.id ?? '');
                setOQty('1');
                setOStatus('pending');
                setOrderModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600"
            >
              <Plus className="h-4 w-4" />
              <span>Catat Permintaan Kerja</span>
            </button>
          )}
          {canWriteProducts && (
            <button
              type="button"
              onClick={openNewProduct}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B0764]"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Item Katalog</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#EDE9FE] bg-white p-1.5 w-fit">
        {(
          [
            { id: 'orders', label: 'Permintaan Kerja', icon: ShoppingCart },
            { id: 'products', label: 'Katalog Item', icon: Package },
            { id: 'customers', label: 'Pelanggan', icon: Users },
            { id: 'suppliers', label: 'Pemasok', icon: Truck },
            { id: 'profile', label: 'Profil Unit', icon: Building2 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active ? 'bg-[#6D28D9] text-white' : 'text-[#77748A] hover:text-[#171329]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-[#DC2626]">{error}</div>}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-[#16A34A]">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="h-64 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />
      ) : (
        <>
          {/* ORDERS */}
          {tab === 'orders' && (
            <div className="overflow-x-auto rounded-2xl border border-[#EDE9FE] bg-white">
              {orders.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#77748A]">
                  Belum ada pesanan. Tambahkan produk terlebih dahulu, lalu buat pesanan pertama Anda.
                </div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#EDE9FE] bg-[#FAF9FF] text-xs font-semibold text-[#77748A]">
                    <tr>
                      <th className="px-4 py-3">No. Permintaan</th>
                      <th className="px-4 py-3">Pelanggan</th>
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3 text-right">Total Nilai</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Tanggal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders
                      .filter(
                        (o) =>
                          !q ||
                          o.orderNumber.toLowerCase().includes(q) ||
                          o.customerName.toLowerCase().includes(q),
                      )
                      .map((o) => (
                        <tr key={o.id} className="hover:bg-[#FAF9FF]/60">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-[#3B0764]">{o.orderNumber}</td>
                          <td className="px-4 py-3 font-medium text-[#171329]">{o.customerName}</td>
                          <td className="px-4 py-3 text-xs text-[#77748A]">
                            {o.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                            {formatIDR(o.totalAmount)}
                          </td>
                          <td className="px-4 py-3">
                            {canWriteOrders ? (
                              <select
                                value={o.status}
                                onChange={(e) => handleOrderStatus(o, e.target.value as OrderStatus)}
                                className="rounded-lg border border-[#EDE9FE] bg-white px-2.5 py-1 text-xs font-semibold"
                              >
                                <option value="pending">Menunggu</option>
                                <option value="processing">Diproses</option>
                                <option value="completed">Selesai</option>
                                <option value="cancelled">Dibatalkan</option>
                              </select>
                            ) : (
                              <span className="text-xs font-semibold">{ORDER_STATUS_LABELS[o.status]}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-[#77748A] tabular-nums">
                            {o.createdAt.slice(0, 10)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* PRODUCTS */}
          {tab === 'products' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.length === 0 ? (
                <div className="sm:col-span-3 rounded-2xl border border-[#EDE9FE] bg-white p-10 text-center text-sm text-[#77748A]">
                  Belum ada produk di katalog.
                </div>
              ) : (
                products
                  .filter((p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
                  .map((p) => (
                    <div key={p.id} className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-[11px] text-[#77748A]">
                            {p.sku} · {p.category}
                          </p>
                          <h3 className="mt-1 font-display text-base font-bold text-[#171329]">{p.name}</h3>
                        </div>
                        <span className="font-mono text-base font-bold text-[#6D28D9] tabular-nums">{formatIDR(p.price)}</span>
                      </div>
                      <p className="text-xs text-[#77748A] line-clamp-2">{p.description}</p>
                      <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                        <span className="font-mono tabular-nums">
                          Stok: <strong>{p.stock}</strong> unit
                        </span>
                        {canWriteProducts && (
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => openEditProduct(p)}
                              className="font-semibold text-[#6D28D9] hover:underline"
                            >
                              Ubah
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteProd(p)}
                              className="text-[#DC2626]"
                              aria-label={`Hapus ${p.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}

          {/* CUSTOMERS */}
          {tab === 'customers' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                {canWriteOrders && (
                  <button
                    type="button"
                    onClick={() => setCustModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah Mitra Penerima</span>
                  </button>
                )}
              </div>
              <div className="overflow-x-auto rounded-2xl border border-[#EDE9FE] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#EDE9FE] bg-[#FAF9FF] text-xs font-semibold text-[#77748A]">
                    <tr>
                      <th className="px-4 py-3">Mitra Penerima</th>
                      <th className="px-4 py-3">Instansi / Unit</th>
                      <th className="px-4 py-3">Kontak</th>
                      <th className="px-4 py-3 text-right">Permintaan</th>
                      <th className="px-4 py-3 text-right">Total Alokasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {customers.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-semibold text-[#171329]">{c.name}</td>
                        <td className="px-4 py-3 text-xs text-[#77748A]">{c.company || 'Belum tersedia'}</td>
                        <td className="px-4 py-3 text-xs text-[#77748A]">
                          {c.email} · {c.phone}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{c.orderCount ?? 0}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                          {formatIDR(c.totalSpent ?? 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SUPPLIERS */}
          {tab === 'suppliers' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSupModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Pemasok</span>
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {suppliers.map((s) => (
                  <div key={s.id} className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base font-bold text-[#171329]">{s.name}</h3>
                      <span className="font-mono text-xs text-[#F97316] tabular-nums">{s.leadTimeDays} hr kirim</span>
                    </div>
                    <p className="text-xs text-[#6D28D9] font-medium">{s.category}</p>
                    <p className="text-xs text-[#77748A]">
                      Kontak: {s.contactName} · {s.email} · {s.phone}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BUSINESS PROFILE */}
          {tab === 'profile' && profile && (
            <form onSubmit={handleSaveProfile} className="max-w-2xl rounded-2xl border border-[#EDE9FE] bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#171329]">Profil Unit & Kemitraan</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Nama Bisnis</label>
                  <input
                    value={profile.businessName}
                    onChange={(e) => setProfile({ ...profile, businessName: e.target.value })}
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Kategori</label>
                  <input
                    value={profile.category}
                    onChange={(e) => setProfile({ ...profile, category: e.target.value })}
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Deskripsi</label>
                <textarea
                  rows={3}
                  value={profile.description}
                  onChange={(e) => setProfile({ ...profile, description: e.target.value })}
                  className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Email Kontak</label>
                  <input
                    value={profile.contactEmail}
                    onChange={(e) => setProfile({ ...profile, contactEmail: e.target.value })}
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Telepon Kontak</label>
                  <input
                    value={profile.contactPhone}
                    onChange={(e) => setProfile({ ...profile, contactPhone: e.target.value })}
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Alamat / Area Layanan</label>
                  <input
                    value={profile.address}
                    onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Jam Operasional</label>
                  <input
                    value={profile.operatingHours}
                    onChange={(e) => setProfile({ ...profile, operatingHours: e.target.value })}
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              {canManageBiz && (
                <button
                  type="submit"
                  className="rounded-xl bg-[#F97316] px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600"
                >
                  Simpan Profil Bisnis
                </button>
              )}
            </form>
          )}
        </>
      )}

      {/* Product Modal */}
      <ModalDialog
        open={prodModalOpen}
        title={editingProd ? 'Ubah Produk' : 'Tambah Produk'}
        onClose={() => setProdModalOpen(false)}
      >
        <form onSubmit={handleSaveProduct} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="Nama produk"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
            <input
              value={pSku}
              onChange={(e) => setPSku(e.target.value)}
              placeholder="SKU (opsional)"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <input
            value={pCat}
            onChange={(e) => setPCat(e.target.value)}
            placeholder="Kategori"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Harga (Rupiah)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={pPrice}
                onChange={(e) => setPPrice(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Modal (Rupiah)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={pCost}
                onChange={(e) => setPCost(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] px-3 py-2 text-sm"
              />
            </div>
            {!editingProd && (
              <div>
                <label className="block text-[11px] font-semibold mb-1">Stok Awal</label>
                <input
                  type="number"
                  min={0}
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="w-full rounded-xl border border-[#EDE9FE] px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-[11px] font-semibold mb-1">Batas Min</label>
              <input
                type="number"
                min={0}
                value={pMinStock}
                onChange={(e) => setPMinStock(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <textarea
            rows={2}
            value={pDesc}
            onChange={(e) => setPDesc(e.target.value)}
            placeholder="Deskripsi"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setProdModalOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white">
              Simpan Produk
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Order Modal */}
      <ModalDialog
        open={orderModalOpen}
        title="Catat Permintaan Kerja & Alokasi Stok"
        subtitle="Stok inventaris otomatis berkurang dalam transaksi atomik."
        onClose={() => setOrderModalOpen(false)}
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Mitra Penerima</label>
            <select
              value={oCustomerId}
              onChange={(e) => setOCustomerId(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3 py-2 text-sm"
            >
              <option value="">Penerima Langsung</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold mb-1">Produk</label>
              <select
                required
                value={oProductId}
                onChange={(e) => setOProductId(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3 py-2 text-sm"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatIDR(p.price)} · {p.stock} tersedia)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Jumlah</label>
              <input
                type="number"
                min={1}
                required
                value={oQty}
                onChange={(e) => setOQty(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Status Awal</label>
            <select
              value={oStatus}
              onChange={(e) => setOStatus(e.target.value as OrderStatus)}
              className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3 py-2 text-sm"
            >
              <option value="pending">Menunggu</option>
              <option value="processing">Diproses</option>
              <option value="completed">Selesai (Otomatis catat pendapatan)</option>
            </select>
          </div>
          <input
            value={oNotes}
            onChange={(e) => setONotes(e.target.value)}
            placeholder="Catatan pengiriman atau faktur..."
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setOrderModalOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white">
              Kirim Pesanan
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Customer Modal */}
      <ModalDialog open={custModalOpen} title="Tambah Pelanggan" onClose={() => setCustModalOpen(false)}>
        <form onSubmit={handleSaveCustomer} className="space-y-3">
          <input
            required
            value={cName}
            onChange={(e) => setCName(e.target.value)}
            placeholder="Nama lengkap pelanggan"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <input
            value={cCompany}
            onChange={(e) => setCCompany(e.target.value)}
            placeholder="Perusahaan / Organisasi"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="email"
              value={cEmail}
              onChange={(e) => setCEmail(e.target.value)}
              placeholder="Email"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
            <input
              value={cPhone}
              onChange={(e) => setCPhone(e.target.value)}
              placeholder="Telepon"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setCustModalOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white">
              Simpan Pelanggan
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Supplier Modal */}
      <ModalDialog open={supModalOpen} title="Tambah Pemasok" onClose={() => setSupModalOpen(false)}>
        <form onSubmit={handleSaveSupplier} className="space-y-3">
          <input
            required
            value={sName}
            onChange={(e) => setSName(e.target.value)}
            placeholder="Nama pemasok"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              value={sContact}
              onChange={(e) => setSContact(e.target.value)}
              placeholder="Narahubung"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
            <input
              value={sCat}
              onChange={(e) => setSCat(e.target.value)}
              placeholder="Kategori"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <input
              value={sEmail}
              onChange={(e) => setSEmail(e.target.value)}
              placeholder="Email"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
            <input
              value={sPhone}
              onChange={(e) => setSPhone(e.target.value)}
              placeholder="Telepon"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              value={sLead}
              onChange={(e) => setSLead(e.target.value)}
              placeholder="Hari kirim"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setSupModalOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white">
              Simpan Pemasok
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteProd)}
        title="Hapus Produk"
        message={`Hapus "${deleteProd?.name ?? ''}" dari katalog bisnis ini?`}
        confirmLabel="Hapus Produk"
        destructive
        onConfirm={handleDeleteProduct}
        onCancel={() => setDeleteProd(null)}
      />
    </div>
  );
}
