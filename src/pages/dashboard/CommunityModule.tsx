import { useCallback, useEffect, useState } from 'react';
import { Calendar, Heart, Megaphone, MessageSquare, Plus, Users } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { Community, CommunityEvent, CommunityPost, WorkspaceSummary } from '../../types/saturia.ts';
import { ModalDialog } from '../../components/MotionPrimitives.tsx';
import { useRealtimeRefresh } from '../../lib/realtime.ts';

export function CommunityModule({ workspace }: { workspace: WorkspaceSummary }) {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [selected, setSelected] = useState<Community | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [members, setMembers] = useState<{ id: string; fullName: string; role: string }[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Community Modal
  const [comOpen, setComOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cCat, setCCat] = useState('Pendiri & Pelaku Usaha');
  const [cDesc, setCDesc] = useState('');

  // New Post Form
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postKind, setPostKind] = useState<'discussion' | 'announcement' | 'collaboration'>('discussion');

  // New Event Modal
  const [evtOpen, setEvtOpen] = useState(false);
  const [eTitle, setETitle] = useState('');
  const [eDate, setEDate] = useState('2026-12-28 14:00');
  const [eLoc, setELoc] = useState('Lokakarya Daring');
  const [eCap, setECap] = useState('40');
  const [eDesc, setEDesc] = useState('');

  const loadCommunities = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ communities: Community[] }>('/api/communities');
      setCommunities(res.communities);
      if (res.communities.length > 0 && !selected) {
        const linked = res.communities.find((c) => c.workspaceId === workspace.id) ?? res.communities[0];
        setSelected(linked);
      }
    } finally {
      setLoading(false);
    }
  }, [workspace.id, selected]);

  const loadFeed = useCallback(async (cid: string) => {
    const res = await apiFetch<{
      posts: CommunityPost[];
      events: CommunityEvent[];
      members: { id: string; fullName: string; role: string }[];
    }>(`/api/communities/${cid}/feed`);
    setPosts(res.posts);
    setEvents(res.events);
    setMembers(res.members);
  }, []);

  useEffect(() => {
    loadCommunities();
  }, [loadCommunities]);

  useRealtimeRefresh(loadCommunities, workspace.id);

  useEffect(() => {
    if (selected) loadFeed(selected.id);
  }, [selected, loadFeed]);

  const handleJoin = async (cid: string) => {
    const res = await apiFetch<{ community: Community }>(`/api/communities/${cid}/join`, { method: 'POST' });
    setCommunities((prev) => prev.map((c) => (c.id === cid ? res.community : c)));
    if (selected?.id === cid) setSelected(res.community);
    loadFeed(cid);
  };

  const handleCreateCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ community: Community }>('/api/communities', {
      method: 'POST',
      body: JSON.stringify({
        name: cName,
        category: cCat,
        description: cDesc,
        workspaceId: workspace.type === 'community' ? workspace.id : null,
      }),
    });
    setCommunities((prev) => [res.community, ...prev]);
    setSelected(res.community);
    setComOpen(false);
    setCName('');
    setCDesc('');
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    await apiFetch(`/api/communities/${selected.id}/posts`, {
      method: 'POST',
      body: JSON.stringify({ title: postTitle, body: postBody, kind: postKind }),
    });
    setPostTitle('');
    setPostBody('');
    loadFeed(selected.id);
  };

  const handleLikePost = async (pid: string) => {
    if (!selected) return;
    await apiFetch(`/api/communities/${selected.id}/posts/${pid}/like`, { method: 'POST' });
    loadFeed(selected.id);
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    await apiFetch(`/api/communities/${selected.id}/events`, {
      method: 'POST',
      body: JSON.stringify({
        title: eTitle,
        description: eDesc,
        eventDate: eDate,
        location: eLoc,
        capacity: Number(eCap),
      }),
    });
    setEvtOpen(false);
    setETitle('');
    setEDesc('');
    loadFeed(selected.id);
  };

  const handleRegisterEvent = async (eid: string) => {
    if (!selected) return;
    await apiFetch(`/api/communities/${selected.id}/events/${eid}/register`, { method: 'POST' });
    loadFeed(selected.id);
  };

  const postKindLabels: Record<string, string> = {
    discussion: 'Diskusi',
    announcement: 'Pengumuman',
    collaboration: 'Kolaborasi',
  };

  const roleLabels: Record<string, string> = {
    owner: 'Pemilik',
    admin: 'Admin',
    manager: 'Manajer',
    staff: 'Staf',
    finance: 'Keuangan',
    inventory_staff: 'Staf Inventaris',
    viewer: 'Pengamat',
    community_admin: 'Admin Komunitas',
    member: 'Anggota',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171329]">Komunitas & Kolaborasi</h1>
          <p className="text-sm text-[#77748A]">
            Lingkar profesional, diskusi, pengumuman, permintaan kolaborasi, dan acara komunitas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setComOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600"
        >
          <Plus className="h-4 w-4" />
          <span>Buat Komunitas</span>
        </button>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Community Selector List */}
          <div className="lg:col-span-4 space-y-3">
            {communities.map((c) => {
              const active = selected?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelected(c)}
                  className={`cursor-pointer rounded-2xl border p-4 transition-colors ${
                    active ? 'border-[#6D28D9] bg-white shadow-xs' : 'border-[#EDE9FE] bg-white/75 hover:border-[#8B5CF6]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-[#6D28D9]">{c.category}</p>
                      <h3 className="font-display text-base font-bold text-[#171329]">{c.name}</h3>
                    </div>
                    <span className="font-mono text-xs text-[#77748A] tabular-nums">{c.memberCount} anggota</span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#77748A] line-clamp-2">{c.description}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#16A34A]">
                      {c.joined ? 'Sudah Bergabung' : 'Lingkar Terbuka'}
                    </span>
                    {!c.joined && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleJoin(c.id);
                        }}
                        className="rounded-lg bg-[#EDE9FE] px-3 py-1 text-xs font-semibold text-[#3B0764] hover:bg-[#6D28D9] hover:text-white"
                      >
                        Gabung
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Community Feed & Events */}
          <div className="lg:col-span-8 space-y-6">
            {selected && (
              <>
                <div className="overflow-hidden rounded-2xl border border-[#EDE9FE] bg-white">
                  <div className="h-36 w-full overflow-hidden bg-gradient-to-r from-[#3B0764] to-[#F97316]">
                    {selected.coverUrl && (
                      <img
                        src={selected.coverUrl}
                        alt={selected.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#171329]">{selected.name}</h2>
                      <p className="text-sm text-[#77748A]">{selected.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEvtOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      <span>Buat Acara</span>
                    </button>
                  </div>
                </div>

                {/* New Post Composer */}
                <form onSubmit={handleCreatePost} className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#171329]">Bagikan ke Komunitas</span>
                    <div className="flex items-center gap-1 rounded-xl bg-[#FAF9FF] p-1 border border-[#EDE9FE]">
                      {(['discussion', 'announcement', 'collaboration'] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setPostKind(k)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            postKind === k ? 'bg-[#6D28D9] text-white' : 'text-[#77748A]'
                          }`}
                        >
                          {postKindLabels[k]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    required
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="Judul topik atau ajakan kolaborasi..."
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
                  />
                  <textarea
                    required
                    rows={2}
                    value={postBody}
                    onChange={(e) => setPostBody(e.target.value)}
                    placeholder="Tulis diskusi, pengumuman, atau ajakan kemitraan Anda..."
                    className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
                  />
                  <div className="flex justify-end">
                    <button type="submit" className="rounded-xl bg-[#F97316] px-4 py-2 text-xs font-semibold text-white">
                      Terbitkan Postingan
                    </button>
                  </div>
                </form>

                {/* Upcoming Events */}
                {events.length > 0 && (
                  <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-3">
                    <h3 className="font-display text-base font-bold text-[#171329]">Acara Komunitas</h3>
                    <div className="space-y-3">
                      {events.map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-xl border border-[#EDE9FE] bg-[#FAF9FF] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                        >
                          <div>
                            <p className="font-mono text-xs font-semibold text-[#F97316]">{ev.eventDate}</p>
                            <h4 className="font-display text-sm font-bold text-[#171329]">{ev.title}</h4>
                            <p className="text-xs text-[#77748A]">
                              {ev.location} · {ev.registeredUserIds.length}/{ev.capacity} terdaftar
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRegisterEvent(ev.id)}
                            className={`rounded-xl px-4 py-2 text-xs font-semibold shrink-0 ${
                              ev.registered
                                ? 'border border-[#6D28D9] bg-white text-[#6D28D9]'
                                : 'bg-[#6D28D9] text-white'
                            }`}
                          >
                            {ev.registered ? 'Terdaftar (Batalkan)' : 'Daftar'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Posts Feed */}
                <div className="space-y-3">
                  {posts.map((p) => (
                    <div key={p.id} className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-2">
                      <div className="flex items-center gap-2 text-xs text-[#77748A]">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#6D28D9]">
                          {p.kind === 'announcement' ? (
                            <Megaphone className="h-3.5 w-3.5" />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5" />
                          )}
                          {postKindLabels[p.kind] ?? p.kind}
                        </span>
                        <span>·</span>
                        <span>{p.authorName}</span>
                        <span>·</span>
                        <span>{p.createdAt.slice(0, 10)}</span>
                      </div>
                      <h3 className="font-display text-base font-bold text-[#171329]">{p.title}</h3>
                      <p className="text-sm text-[#77748A] leading-relaxed">{p.body}</p>
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => handleLikePost(p.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#77748A] hover:text-[#F97316]"
                        >
                          <Heart className="h-3.5 w-3.5" />
                          <span className="tabular-nums">{p.likes}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Members */}
                <div className="rounded-2xl border border-[#EDE9FE] bg-white p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Users className="h-4 w-4 text-[#6D28D9]" />
                    <h3 className="font-display text-sm font-bold text-[#171329]">
                      Anggota Aktif ({members.length})
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {members.map((m) => (
                      <span key={m.id} className="text-xs text-[#171329]">
                        <strong>{m.fullName}</strong>{' '}
                        <span className="text-[#77748A]">({roleLabels[m.role] ?? m.role})</span>
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Create Community Modal */}
      <ModalDialog open={comOpen} title="Buat Lingkar Komunitas" onClose={() => setComOpen(false)}>
        <form onSubmit={handleCreateCommunity} className="space-y-3.5">
          <input
            required
            value={cName}
            onChange={(e) => setCName(e.target.value)}
            placeholder="Nama komunitas"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <input
            value={cCat}
            onChange={(e) => setCCat(e.target.value)}
            placeholder="Kategori"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <textarea
            rows={3}
            value={cDesc}
            onChange={(e) => setCDesc(e.target.value)}
            placeholder="Tujuan dan topik pembahasan..."
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setComOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white">
              Buat Komunitas
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Host Event Modal */}
      <ModalDialog open={evtOpen} title="Jadwalkan Acara Komunitas" onClose={() => setEvtOpen(false)}>
        <form onSubmit={handleCreateEvent} className="space-y-3.5">
          <input
            required
            value={eTitle}
            onChange={(e) => setETitle(e.target.value)}
            placeholder="Judul acara"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              value={eDate}
              onChange={(e) => setEDate(e.target.value)}
              placeholder="Tanggal & waktu"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
            <input
              type="number"
              min={5}
              value={eCap}
              onChange={(e) => setECap(e.target.value)}
              placeholder="Kapasitas"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <input
            value={eLoc}
            onChange={(e) => setELoc(e.target.value)}
            placeholder="Lokasi atau tautan siaran langsung"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <textarea
            rows={2}
            value={eDesc}
            onChange={(e) => setEDesc(e.target.value)}
            placeholder="Agenda acara..."
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setEvtOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white">
              Terbitkan Acara
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
