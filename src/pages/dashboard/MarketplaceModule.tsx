import { useCallback, useEffect, useState } from 'react';
import { Check, Handshake, Plus, Search, ShieldCheck, Store, X } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { AuthUser, MarketplaceInquiry, MarketplaceListing, WorkspaceSummary } from '../../types/saturia.ts';
import { ModalDialog } from '../../components/MotionPrimitives.tsx';
import { useRealtimeRefresh } from '../../lib/realtime.ts';

export function MarketplaceModule({
  user,
  workspace,
  searchQuery,
}: {
  user: AuthUser;
  workspace: WorkspaceSummary;
  searchQuery: string;
}) {
  const [tab, setTab] = useState<'browse' | 'inquiries'>('browse');
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [inquiries, setInquiries] = useState<MarketplaceInquiry[]>([]);
  const [kindFilter, setKindFilter] = useState<'all' | 'product' | 'service' | 'business'>('all');
  const [localQuery, setLocalQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Send Collaboration Proposal modal
  const [selectedListing, setSelectedListing] = useState<MarketplaceListing | null>(null);
  const [inqType, setInqType] = useState<'purchase' | 'service' | 'collaboration'>('collaboration');
  const [inqMsg, setInqMsg] = useState('');
  const [inqFeedback, setInqFeedback] = useState<string | null>(null);

  // Publish Capacity / Partner Profile modal
  const [pubOpen, setPubOpen] = useState(false);
  const [pubKind, setPubKind] = useState<'product' | 'service' | 'business'>('product');
  const [pubTitle, setPubTitle] = useState('');
  const [pubCat, setPubCat] = useState('Pasokan Bahan & Sarana');
  const [pubScheme, setPubScheme] = useState('Kemitraan Pasok Bahan');
  const [pubLoc, setPubLoc] = useState('Nasional / Daring');
  const [pubDesc, setPubDesc] = useState('');

  const canPublish = workspace.permissions.includes('marketplace:write');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const q = (localQuery || searchQuery).trim();
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (kindFilter !== 'all') params.set('kind', kindFilter);

      const [lRes, iRes] = await Promise.all([
        apiFetch<{ listings: MarketplaceListing[] }>(`/api/marketplace/listings?${params.toString()}`),
        apiFetch<{ inquiries: MarketplaceInquiry[] }>(`/api/workspaces/${workspace.id}/inquiries`),
      ]);
      setListings(lRes.listings);
      setInquiries(iRes.inquiries);
    } finally {
      setLoading(false);
    }
  }, [workspace.id, kindFilter, localQuery, searchQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useRealtimeRefresh(loadData, workspace.id);

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing) return;
    await apiFetch('/api/marketplace/inquiries', {
      method: 'POST',
      body: JSON.stringify({
        listingId: selectedListing.id,
        senderName: user.fullName,
        senderEmail: user.email,
        senderWorkspaceName: workspace.name,
        message: inqMsg,
        inquiryType: inqType,
      }),
    });
    setInqFeedback('Proposal sinergi terkirim! Workspace mitra telah menerima notifikasi.');
    setInqMsg('');
    loadData();
  };

  const handleInquiryDecision = async (id: string, status: 'accepted' | 'declined' | 'replied') => {
    await apiFetch(`/api/workspaces/${workspace.id}/inquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadData();
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(`/api/workspaces/${workspace.id}/marketplace/listings`, {
      method: 'POST',
      body: JSON.stringify({
        kind: pubKind,
        title: pubTitle,
        category: pubCat,
        priceLabel: pubScheme,
        location: pubLoc,
        description: pubDesc,
      }),
    });
    setPubOpen(false);
    setPubTitle('');
    setPubDesc('');
    loadData();
  };

  const kindLabels: Record<string, string> = {
    all: 'Semua',
    product: 'Pasokan Bahan',
    service: 'Pendampingan',
    business: 'Unit Terverifikasi',
  };

  const inqTypeLabels: Record<string, string> = {
    purchase: 'Pengadaan Kolektif',
    service: 'Pendampingan Teknis',
    collaboration: 'Sinergi Rantai Pasok',
  };

  const inqStatusLabels: Record<string, string> = {
    new: 'Baru',
    accepted: 'Disepakati',
    declined: 'Ditolak',
    replied: 'Ditanggapi',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171329]">Jejaring Kolaborasi & Direktori Mitra</h1>
          <p className="text-sm text-[#77748A]">
            Kemitraan rantai pasok bahan baku, pengadaan kolektif antar-UMKM, dan pendampingan teknis instansi bukan etalase jual beli ritel.
          </p>
        </div>

        {canPublish && (
          <button
            type="button"
            onClick={() => setPubOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" />
            <span>Publikasikan Profil Mitra</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 rounded-2xl border border-[#EDE9FE] bg-white p-1.5">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'browse' ? 'bg-[#6D28D9] text-white' : 'text-[#77748A]'
            }`}
          >
            Direktori Mitra & Pasokan
          </button>
          <button
            type="button"
            onClick={() => setTab('inquiries')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'inquiries' ? 'bg-[#6D28D9] text-white' : 'text-[#77748A]'
            }`}
          >
            Proposal Sinergi Masuk ({inquiries.length})
          </button>
        </div>

        {tab === 'browse' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#77748A]" />
              <input
                value={localQuery}
                onChange={(e) => setLocalQuery(e.target.value)}
                placeholder="Cari mitra, bahan, pendamping..."
                className="w-56 rounded-xl border border-[#EDE9FE] bg-white pl-9 pr-3 py-1.5 text-sm"
              />
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-[#EDE9FE] bg-white p-1">
              {(['all', 'product', 'service', 'business'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    kindFilter === k ? 'bg-[#EDE9FE] text-[#3B0764]' : 'text-[#77748A]'
                  }`}
                >
                  {kindLabels[k]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />
      ) : tab === 'browse' ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((item) => (
            <div key={item.id} className="flex flex-col overflow-hidden rounded-2xl border border-[#EDE9FE] bg-white">
              <div className="aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-[#EDE9FE] to-[#FFEDD5]">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-[#6D28D9]">
                    <Store className="h-10 w-10" />
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#77748A]">
                    <span className="font-semibold text-[#6D28D9]">{kindLabels[item.kind] ?? item.kind}</span>
                    <span>·</span>
                    <span>{item.category}</span>
                    {item.verified && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
                          <ShieldCheck className="h-3.5 w-3.5" /> Terverifikasi
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-[#171329]">{item.title}</h3>
                  <p className="mt-1 text-xs text-[#77748A]">
                    {item.sellerName} · {item.location}
                  </p>
                  <p className="mt-2 text-sm text-[#77748A] line-clamp-2">{item.description}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 gap-2">
                  <span className="text-xs font-semibold text-[#3B0764]">{item.priceLabel}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setInqFeedback(null);
                      setInqType(item.kind === 'service' ? 'service' : 'collaboration');
                      setSelectedListing(item);
                    }}
                    className="rounded-lg bg-[#FFEDD5] px-3 py-1.5 text-xs font-semibold text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors shrink-0"
                  >
                    Ajukan Sinergi
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {inquiries.length === 0 ? (
            <div className="rounded-2xl border border-[#EDE9FE] bg-white p-10 text-center text-sm text-[#77748A]">
              Belum ada proposal kolaborasi masuk untuk {workspace.name}.
            </div>
          ) : (
            inquiries.map((inq) => (
              <div
                key={inq.id}
                className="rounded-2xl border border-[#EDE9FE] bg-white p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#77748A]">
                    <span className="font-semibold text-[#6D28D9]">
                      {inqTypeLabels[inq.inquiryType] ?? inq.inquiryType}
                    </span>
                    <span>·</span>
                    <span className="font-semibold text-[#F97316]">
                      {inqStatusLabels[inq.status] ?? inq.status}
                    </span>
                    <span>·</span>
                    <span>{inq.createdAt.slice(0, 10)}</span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-[#171329]">{inq.listingTitle}</h3>
                  <p className="mt-1 text-xs text-[#77748A]">
                    Dari: <strong>{inq.senderName}</strong> ({inq.senderEmail})
                    {inq.senderWorkspaceName ? ` · ${inq.senderWorkspaceName}` : ''}
                  </p>
                  <p className="mt-2 text-sm text-[#171329]">{inq.message}</p>
                </div>
                {inq.status === 'new' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleInquiryDecision(inq.id, 'accepted')}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Check className="h-3.5 w-3.5" /> Sepakati
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInquiryDecision(inq.id, 'declined')}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-[#DC2626]"
                    >
                      <X className="h-3.5 w-3.5" /> Tolak
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Send Collaboration Proposal Modal */}
      <ModalDialog
        open={Boolean(selectedListing)}
        title={`Ajukan Sinergi: ${selectedListing?.title ?? ''}`}
        subtitle={`Dikirim dari workspace ${workspace.name}`}
        onClose={() => setSelectedListing(null)}
      >
        <form onSubmit={handleSendInquiry} className="space-y-4">
          {inqFeedback && (
            <div className="rounded-xl bg-emerald-50 p-3 text-sm text-[#16A34A]">{inqFeedback}</div>
          )}
          <select
            value={inqType}
            onChange={(e) => setInqType(e.target.value as 'purchase' | 'service' | 'collaboration')}
            className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3.5 py-2 text-sm"
          >
            <option value="collaboration">Kemitraan Pasok & Sinergi Unit</option>
            <option value="service">Permintaan Pendampingan Teknis</option>
            <option value="purchase">Pengadaan Kolektif Bahan Baku</option>
          </select>
          <textarea
            required
            rows={3}
            value={inqMsg}
            onChange={(e) => setInqMsg(e.target.value)}
            placeholder="Jelaskan kebutuhan bahan baku, jadwal distribusi, atau ruang lingkup pendampingan..."
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setSelectedListing(null)} className="rounded-xl border px-4 py-2 text-sm">
              Tutup
            </button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white">
              <Handshake className="h-4 w-4" />
              <span>Kirim Proposal Sinergi</span>
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Publish Partner Capacity Modal */}
      <ModalDialog open={pubOpen} title="Publikasikan ke Jejaring Mitra SATURIA" onClose={() => setPubOpen(false)}>
        <form onSubmit={handlePublish} className="space-y-3.5">
          <select
            value={pubKind}
            onChange={(e) => setPubKind(e.target.value as 'product' | 'service' | 'business')}
            className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3.5 py-2 text-sm"
          >
            <option value="product">Kapasitas Pasokan Bahan & Sarana Unit</option>
            <option value="service">Program Pendampingan Teknis UMKM</option>
            <option value="business">Profil Sentra / Unit Terverifikasi</option>
          </select>
          <input
            required
            value={pubTitle}
            onChange={(e) => setPubTitle(e.target.value)}
            placeholder="Judul kapasitas atau program kemitraan"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              value={pubCat}
              onChange={(e) => setPubCat(e.target.value)}
              placeholder="Bidang / Sektor"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
            <input
              value={pubScheme}
              onChange={(e) => setPubScheme(e.target.value)}
              placeholder="Skema (cth. Kemitraan Pasok)"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <input
            value={pubLoc}
            onChange={(e) => setPubLoc(e.target.value)}
            placeholder="Lokasi atau jangkauan kolaborasi"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <textarea
            rows={3}
            value={pubDesc}
            onChange={(e) => setPubDesc(e.target.value)}
            placeholder="Jelaskan kebutuhan atau kapasitas yang dapat disinergikan bersama..."
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setPubOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white">
              Publikasikan
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
