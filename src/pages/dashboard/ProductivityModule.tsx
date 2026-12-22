import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  FolderKanban,
  ListTodo,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type {
  Project,
  Task,
  TaskPriority,
  TaskStatus,
  WorkspaceMemberItem,
  WorkspaceSummary,
} from '../../types/saturia.ts';
import { ConfirmDialog, ModalDialog } from '../../components/MotionPrimitives.tsx';
import { useRealtimeRefresh } from '../../lib/realtime.ts';

type ProdTab = 'kanban' | 'tasks' | 'projects' | 'calendar';

const STATUS_COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: 'todo', label: 'Akan Dikerjakan' },
  { id: 'in_progress', label: 'Sedang Berjalan' },
  { id: 'review', label: 'Tinjauan' },
  { id: 'completed', label: 'Selesai' },
];

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
  urgent: 'Mendesak',
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'Akan Dikerjakan',
  in_progress: 'Sedang Berjalan',
  review: 'Tinjauan',
  completed: 'Selesai',
};

const PROJECT_STATUS_LABELS: Record<string, string> = {
  active: 'Aktif',
  completed: 'Selesai',
  on_hold: 'Ditunda',
};

export function ProductivityModule({
  workspace,
  searchQuery,
}: {
  workspace: WorkspaceSummary;
  searchQuery: string;
}) {
  const [tab, setTab] = useState<ProdTab>('kanban');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<WorkspaceMemberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Task modals
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [tTitle, setTTitle] = useState('');
  const [tDesc, setTDesc] = useState('');
  const [tStatus, setTStatus] = useState<TaskStatus>('todo');
  const [tPriority, setTPriority] = useState<TaskPriority>('medium');
  const [tProjectId, setTProjectId] = useState('');
  const [tAssigneeId, setTAssigneeId] = useState('');
  const [tDueDate, setTDueDate] = useState('');
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<Task | null>(null);

  // Task Detail (comments & attachments)
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [commentText, setCommentText] = useState('');
  const [attachName, setAttachName] = useState('');

  // Project modal
  const [projModalOpen, setProjModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteProjectTarget, setDeleteProjectTarget] = useState<Project | null>(null);
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pDeadline, setPDeadline] = useState('');
  const [pDept, setPDept] = useState('');


  // Kanban drag state
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [projectFilter, setProjectFilter] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [savingProject, setSavingProject] = useState(false);
  const [savingComment, setSavingComment] = useState(false);
  const [savingAttachment, setSavingAttachment] = useState(false);
  const taskSubmitLock = useRef(false);
  const projectSubmitLock = useRef(false);
  const commentSubmitLock = useRef(false);
  const attachmentSubmitLock = useRef(false);

  const canWriteTasks = workspace.permissions.includes('tasks:write');
  const canWriteProjects = workspace.permissions.includes('projects:write');

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [tRes, pRes, mRes] = await Promise.all([
        apiFetch<{ tasks: Task[] }>(`/api/workspaces/${workspace.id}/tasks`),
        apiFetch<{ projects: Project[] }>(`/api/workspaces/${workspace.id}/projects`),
        apiFetch<{ members: WorkspaceMemberItem[] }>(`/api/workspaces/${workspace.id}/members`),
      ]);
      setTasks(tRes.tasks);
      setProjects(pRes.projects);
      setMembers(mRes.members);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data produktivitas.');
    } finally {
      setLoading(false);
    }
  }, [workspace.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useRealtimeRefresh(loadAll, workspace.id);

  const openNewTask = (status: TaskStatus = 'todo') => {
    setEditingTask(null);
    setTTitle('');
    setTDesc('');
    setTStatus(status);
    setTPriority('medium');
    setTProjectId(projects[0]?.id ?? '');
    setTAssigneeId(members[0]?.userId ?? '');
    setTDueDate('');
    setTaskModalOpen(true);
  };

  const openEditTask = (t: Task) => {
    setEditingTask(t);
    setTTitle(t.title);
    setTDesc(t.description);
    setTStatus(t.status);
    setTPriority(t.priority);
    setTProjectId(t.projectId ?? '');
    setTAssigneeId(t.assigneeId ?? '');
    setTDueDate(t.dueDate);
    setTaskModalOpen(true);
  };

  const syncProjectProgress = (nextTasks: Task[]) => {
    setProjects((prev) =>
      prev.map((project) => {
        const projectTasks = nextTasks.filter((task) => task.projectId === project.id);
        if (projectTasks.length === 0) return project.progress === 0 ? project : { ...project, progress: 0, status: 'active' };
        const completed = projectTasks.filter((task) => task.status === 'completed').length;
        const progress = Math.round((completed / projectTasks.length) * 100);
        const status = progress >= 100 ? 'completed' : project.status === 'completed' ? 'active' : project.status;
        return project.progress === progress && project.status === status
          ? project
          : { ...project, progress, status };
      }),
    );
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (taskSubmitLock.current) return;
    taskSubmitLock.current = true;
    setSavingTask(true);
    const payload = {
      title: tTitle,
      description: tDesc,
      status: tStatus,
      priority: tPriority,
      projectId: tProjectId || null,
      assigneeId: tAssigneeId || null,
      dueDate: tDueDate,
    };
    try {
      if (editingTask) {
        const res = await apiFetch<{ task: Task }>(`/api/workspaces/${workspace.id}/tasks/${editingTask.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setTasks((prev) => {
          const nextTasks = prev.map((t) => (t.id === editingTask.id ? res.task : t));
          syncProjectProgress(nextTasks);
          return nextTasks;
        });
      } else {
        const res = await apiFetch<{ task: Task }>(`/api/workspaces/${workspace.id}/tasks`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setTasks((prev) => {
          const nextTasks = prev.some((task) => task.id === res.task.id) ? prev : [res.task, ...prev];
          syncProjectProgress(nextTasks);
          return nextTasks;
        });
      }
      setTaskModalOpen(false);
    } finally {
      taskSubmitLock.current = false;
      setSavingTask(false);
    }
  };

  const handleMoveTaskStatus = async (taskId: string, nextStatus: TaskStatus) => {
    setTasks((prev) => {
      const nextTasks = prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t));
      syncProjectProgress(nextTasks);
      return nextTasks;
    });
    try {
      await apiFetch(`/api/workspaces/${workspace.id}/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
    } catch {
      loadAll();
    }
  };

  const handleDeleteTask = async () => {
    if (!deleteTaskTarget) return;
    await apiFetch(`/api/workspaces/${workspace.id}/tasks/${deleteTaskTarget.id}`, { method: 'DELETE' });
    setTasks((prev) => {
      const nextTasks = prev.filter((t) => t.id !== deleteTaskTarget.id);
      syncProjectProgress(nextTasks);
      return nextTasks;
    });
    setDeleteTaskTarget(null);
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailTask || !commentText.trim()) return;
    if (commentSubmitLock.current) return;
    commentSubmitLock.current = true;
    setSavingComment(true);
    try {
      const res = await apiFetch<{ task: Task }>(
        `/api/workspaces/${workspace.id}/tasks/${detailTask.id}/comments`,
        {
          method: 'POST',
          body: JSON.stringify({ body: commentText }),
        },
      );
      setDetailTask(res.task);
      setTasks((prev) => prev.map((t) => (t.id === res.task.id ? res.task : t)));
      setCommentText('');
    } finally {
      commentSubmitLock.current = false;
      setSavingComment(false);
    }
  };

  const handleAddAttachment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailTask || !attachName.trim()) return;
    if (attachmentSubmitLock.current) return;
    attachmentSubmitLock.current = true;
    setSavingAttachment(true);
    const nextAttachments = [
      ...detailTask.attachments,
      { id: `att_${Date.now()}`, name: attachName.trim(), sizeLabel: 'Lampiran', url: '#' },
    ];
    try {
      const res = await apiFetch<{ task: Task }>(`/api/workspaces/${workspace.id}/tasks/${detailTask.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ attachments: nextAttachments }),
      });
      setDetailTask(res.task);
      setTasks((prev) => prev.map((t) => (t.id === res.task.id ? res.task : t)));
      setAttachName('');
    } finally {
      attachmentSubmitLock.current = false;
      setSavingAttachment(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (projectSubmitLock.current) return;
    projectSubmitLock.current = true;
    setSavingProject(true);
    try {
      if (editingProject) {
        const res = await apiFetch<{ project: Project }>(
          `/api/workspaces/${workspace.id}/projects/${editingProject.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ name: pName, description: pDesc, deadline: pDeadline, department: pDept }),
          },
        );
        setProjects((prev) => prev.map((project) => (project.id === res.project.id ? res.project : project)));
      } else {
        const res = await apiFetch<{ project: Project }>(`/api/workspaces/${workspace.id}/projects`, {
          method: 'POST',
          body: JSON.stringify({ name: pName, description: pDesc, deadline: pDeadline, department: pDept }),
        });
        setProjects((prev) => prev.some((project) => project.id === res.project.id) ? prev : [res.project, ...prev]);
      }
      setProjModalOpen(false);
      setEditingProject(null);
      setPName('');
      setPDesc('');
      setPDeadline('');
      setPDept('');
    } finally {
      projectSubmitLock.current = false;
      setSavingProject(false);
    }
  };

  const openEditProject = (project: Project) => {
    setEditingProject(project);
    setPName(project.name);
    setPDesc(project.description);
    setPDeadline(project.deadline);
    setPDept(project.department ?? '');
    setProjModalOpen(true);
  };

  const handleDeleteProject = async () => {
    if (!deleteProjectTarget) return;
    await apiFetch(`/api/workspaces/${workspace.id}/projects/${deleteProjectTarget.id}`, { method: 'DELETE' });
    setProjects((prev) => prev.filter((project) => project.id !== deleteProjectTarget.id));
    setTasks((prev) =>
      prev.map((task) =>
        task.projectId === deleteProjectTarget.id ? { ...task, projectId: null } : task,
      ),
    );
    setDeleteProjectTarget(null);
  };


  const filteredTasks = tasks.filter((t) => {
    if (projectFilter && t.projectId !== projectFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
  });

  const memberName = (id: string | null) => members.find((m) => m.userId === id)?.fullName ?? 'Belum Ditugaskan';

  // Simple current-month calendar days
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-2xl border border-[#EDE9FE] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#171329]">Workspace Produktivitas</h1>
          <p className="text-sm text-[#77748A]">
            Tugas, Kanban seret & lepas, proyek, kalender tenggat, target, dan pelacakan waktu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canWriteTasks && (
            <button
              type="button"
              onClick={() => openNewTask('todo')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Tugas</span>
            </button>
          )}
          {canWriteProjects && (
            <button
              type="button"
              onClick={() => {
                setEditingProject(null);
                setPName('');
                setPDesc('');
                setPDeadline('');
                setPDept('');
                setProjModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EDE9FE] bg-white px-4 py-2 text-xs font-semibold text-[#3B0764] hover:border-[#6D28D9]"
            >
              <Plus className="h-4 w-4" />
              <span>Proyek Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-[#EDE9FE] bg-white p-1.5 sm:w-fit">
        {(
          [
            { id: 'kanban', label: 'Papan Kanban', icon: FolderKanban },
            { id: 'tasks', label: 'Daftar Tugas', icon: ListTodo },
            { id: 'projects', label: 'Proyek', icon: CheckCircle2 },
            { id: 'calendar', label: 'Kalender', icon: Calendar },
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

      {projects.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-[#EDE9FE] bg-white p-2">
          <span className="shrink-0 px-2 text-xs font-semibold text-[#77748A]">Proyek</span>
          <button
            type="button"
            onClick={() => setProjectFilter('')}
            className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold ${
              !projectFilter ? 'bg-[#6D28D9] text-white' : 'text-[#77748A] hover:bg-[#FAF9FF]'
            }`}
          >
            Semua
          </button>
          {projects.map((project) => (
            <button
              key={project.id}
              type="button"
              onClick={() => setProjectFilter(project.id)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                projectFilter === project.id ? 'bg-[#EDE9FE] text-[#3B0764]' : 'text-[#77748A] hover:bg-[#FAF9FF]'
              }`}
            >
              {project.name}
            </button>
          ))}
        </div>
      )}

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-[#DC2626]">{error}</div>}

      {loading ? (
        <div className="h-64 rounded-2xl border border-[#EDE9FE] bg-white animate-pulse" />
      ) : (
        <>
          {/* KANBAN BOARD */}
          {tab === 'kanban' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {STATUS_COLUMNS.map((col) => {
                const colTasks = filteredTasks.filter((t) => t.status === col.id);
                return (
                  <div
                    key={col.id}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragTaskId && canWriteTasks) {
                        handleMoveTaskStatus(dragTaskId, col.id);
                        setDragTaskId(null);
                      }
                    }}
                    className="flex flex-col rounded-2xl border border-[#EDE9FE] bg-white p-4 min-h-[360px]"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                      <span className="font-display text-sm font-bold text-[#171329]">{col.label}</span>
                      <span className="font-mono text-xs font-semibold text-[#6D28D9] tabular-nums">
                        {colTasks.length}
                      </span>
                    </div>

                    <div className="space-y-3 flex-1">
                      {colTasks.map((t) => (
                        <div
                          key={t.id}
                          draggable={canWriteTasks}
                          onDragStart={() => setDragTaskId(t.id)}
                          className="rounded-xl border border-[#EDE9FE] bg-[#FAF9FF] p-3.5 hover:border-[#8B5CF6] transition-colors cursor-grab active:cursor-grabbing"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setDetailTask(t)}
                              className="text-left text-sm font-semibold text-[#171329] hover:text-[#6D28D9]"
                            >
                              {t.title}
                            </button>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#77748A]">
                            {t.projectId && (
                              <span className="rounded-md bg-[#EDE9FE] px-1.5 py-0.5 font-semibold text-[#3B0764]">
                                {projects.find((p) => p.id === t.projectId)?.name ?? 'Proyek'}
                              </span>
                            )}
                            <span
                              className={`font-semibold ${
                                t.priority === 'urgent'
                                  ? 'text-[#DC2626]'
                                  : t.priority === 'high'
                                    ? 'text-[#F97316]'
                                    : 'text-[#6D28D9]'
                              }`}
                            >
                              {PRIORITY_LABELS[t.priority]}
                            </span>
                            {t.dueDate && (
                              <>
                                <span>·</span>
                                <span className="font-mono tabular-nums">{t.dueDate}</span>
                              </>
                            )}
                            <span>·</span>
                            <span>{memberName(t.assigneeId)}</span>
                          </div>
                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
                            <div className="flex items-center gap-2 text-[11px] text-[#77748A]">
                              <span className="inline-flex items-center gap-1">
                                <MessageSquare className="h-3 w-3" />
                                {t.comments.length}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Paperclip className="h-3 w-3" />
                                {t.attachments.length}
                              </span>
                            </div>
                            {canWriteTasks && (
                              <select
                                aria-label={`Ubah status ${t.title}`}
                                value={t.status}
                                onChange={(e) => handleMoveTaskStatus(t.id, e.target.value as TaskStatus)}
                                className="rounded-lg border border-[#EDE9FE] bg-white px-2 py-1 text-[11px] font-medium text-[#171329]"
                              >
                                {STATUS_COLUMNS.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.label}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>
                      ))}

                      {colTasks.length === 0 && (
                        <p className="py-8 text-center text-xs text-[#77748A]">Lepas tugas di sini</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TASKS TABLE */}
          {tab === 'tasks' && (
            <div className="overflow-x-auto rounded-2xl border border-[#EDE9FE] bg-white">
              {filteredTasks.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm font-medium text-[#171329]">Belum ada tugas di workspace ini.</p>
                  {canWriteTasks && (
                    <button
                      type="button"
                      onClick={() => openNewTask('todo')}
                      className="mt-3 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Buat Tugas Pertama
                    </button>
                  )}
                </div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#EDE9FE] bg-[#FAF9FF] text-xs font-semibold text-[#77748A]">
                    <tr>
                      <th className="px-4 py-3">Tugas</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Prioritas</th>
                      <th className="px-4 py-3">Penanggung Jawab</th>
                      <th className="px-4 py-3">Tenggat</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTasks.map((t) => (
                      <tr key={t.id} className="hover:bg-[#FAF9FF]/60">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setDetailTask(t)}
                            className="font-semibold text-[#171329] hover:text-[#6D28D9] text-left"
                          >
                            {t.title}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-[#6D28D9]">
                          {STATUS_LABELS[t.status]}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#171329]">{PRIORITY_LABELS[t.priority]}</td>
                        <td className="px-4 py-3 text-xs text-[#77748A]">{memberName(t.assigneeId)}</td>
                        <td className="px-4 py-3 font-mono text-xs text-[#77748A] tabular-nums">{t.dueDate || 'Belum tersedia'}</td>
                        <td className="px-4 py-3 text-right">
                          {canWriteTasks && (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditTask(t)}
                                className="text-xs font-semibold text-[#6D28D9] hover:underline"
                              >
                                Ubah
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTaskTarget(t)}
                                className="text-[#DC2626] hover:opacity-75"
                                aria-label={`Hapus ${t.title}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* PROJECTS */}
          {tab === 'projects' && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {projects.length === 0 ? (
                <div className="md:col-span-3 rounded-2xl border border-[#EDE9FE] bg-white p-10 text-center">
                  <p className="text-sm text-[#77748A]">Belum ada proyek yang dibuat.</p>
                </div>
              ) : (
                projects.map((p) => (
                  <div key={p.id} className="rounded-2xl border border-[#EDE9FE] bg-white p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#6D28D9]">{PROJECT_STATUS_LABELS[p.status] ?? p.status}</p>
                        <h3 className="mt-1 font-display text-base font-bold text-[#171329]">{p.name}</h3>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#F97316] tabular-nums">{p.progress}%</span>
                    </div>
                    <div className="flex items-center">
                      <span className="inline-flex max-w-full items-center rounded-lg border border-[#DDD6FE] bg-[#FAF9FF] px-2.5 py-1 text-[11px] font-semibold text-[#3B0764]">
                        Departemen: {p.department?.trim() || 'Umum'}
                      </span>
                    </div>
                    <p className="text-xs text-[#77748A] leading-relaxed">{p.description}</p>
                    {(() => {
                      const projectTasks = tasks.filter((task) => task.projectId === p.id);
                      const completed = projectTasks.filter((task) => task.status === 'completed').length;
                      return (
                        <div className="grid grid-cols-3 gap-2">
                          <div className="rounded-xl bg-[#FAF9FF] p-2.5 text-center">
                            <p className="text-[10px] text-[#77748A]">Tugas</p>
                            <p className="mt-1 text-sm font-bold text-[#171329]">{projectTasks.length}</p>
                          </div>
                          <div className="rounded-xl bg-[#FAF9FF] p-2.5 text-center">
                            <p className="text-[10px] text-[#77748A]">Selesai</p>
                            <p className="mt-1 text-sm font-bold text-[#16A34A]">{completed}</p>
                          </div>
                          <div className="rounded-xl bg-[#FAF9FF] p-2.5 text-center">
                            <p className="text-[10px] text-[#77748A]">Dikerjakan</p>
                            <p className="mt-1 text-sm font-bold text-[#F97316]">
                              {projectTasks.filter((task) => task.status === 'in_progress').length}
                            </p>
                          </div>
                        </div>
                      );
                    })()}
                    <div className="h-2 w-full rounded-full bg-[#EDE9FE] overflow-hidden">
                      <div className="h-full bg-[#6D28D9] transition-all" style={{ width: `${p.progress}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#77748A] pt-1">
                      <span>Tenggat: {p.deadline || 'Fleksibel'}</span>
                      {canWriteProjects && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditProject(p)}
                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#EDE9FE] bg-white px-2 text-[11px] font-semibold text-[#6D28D9]"
                          >
                            <Pencil className="h-3 w-3" />
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteProjectTarget(p)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#DC2626] hover:bg-red-50"
                            aria-label={`Hapus proyek ${p.name}`}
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

          {/* CALENDAR */}
          {tab === 'calendar' && (
            <div className="rounded-2xl border border-[#EDE9FE] bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-bold text-[#171329]">
                  Jadwal {now.toLocaleString('id-ID', { month: 'long', year: 'numeric' })}
                </h2>
                <span className="text-xs text-[#77748A]">Tenggat tugas & proyek</span>
              </div>
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                  const dateStr = `${monthPrefix}-${String(day).padStart(2, '0')}`;
                  const dayTasks = tasks.filter((t) => t.dueDate === dateStr);
                  const dayProjs = projects.filter((p) => p.deadline === dateStr);
                  return (
                    <div
                      key={day}
                      className="min-h-[84px] rounded-xl border border-[#EDE9FE] bg-[#FAF9FF]/50 p-2 text-xs"
                    >
                      <span className="font-mono font-semibold text-[#77748A] tabular-nums">{day}</span>
                      <div className="mt-1 space-y-1">
                        {dayTasks.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setDetailTask(t)}
                            className="block w-full truncate rounded-md bg-[#EDE9FE] px-1.5 py-0.5 text-left text-[10px] font-semibold text-[#3B0764]"
                          >
                            {t.title}
                          </button>
                        ))}
                        {dayProjs.map((p) => (
                          <div
                            key={p.id}
                            className="truncate rounded-md bg-[#FFEDD5] px-1.5 py-0.5 text-[10px] font-semibold text-[#F97316]"
                          >
                            {p.name}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </>
      )}

      {/* Task Create/Edit Modal */}
      <ModalDialog
        open={taskModalOpen}
        title={editingTask ? 'Ubah Tugas' : 'Buat Tugas Baru'}
        onClose={() => setTaskModalOpen(false)}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#171329] mb-1">Judul</label>
            <input
              required
              value={tTitle}
              onChange={(e) => setTTitle(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#171329] mb-1">Deskripsi</label>
            <textarea
              rows={2}
              value={tDesc}
              onChange={(e) => setTDesc(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Status</label>
              <select
                value={tStatus}
                onChange={(e) => setTStatus(e.target.value as TaskStatus)}
                className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3 py-2 text-sm"
              >
                {STATUS_COLUMNS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Prioritas</label>
              <select
                value={tPriority}
                onChange={(e) => setTPriority(e.target.value as TaskPriority)}
                className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3 py-2 text-sm"
              >
                <option value="low">Rendah</option>
                <option value="medium">Sedang</option>
                <option value="high">Tinggi</option>
                <option value="urgent">Mendesak</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Proyek</label>
              <select
                value={tProjectId}
                onChange={(e) => setTProjectId(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3 py-2 text-sm"
              >
                <option value="">Tanpa proyek</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Penanggung Jawab</label>
              <select
                value={tAssigneeId}
                onChange={(e) => setTAssigneeId(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] bg-white px-3 py-2 text-sm"
              >
                <option value="">Belum Ditugaskan</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#171329] mb-1">Tenggat Waktu</label>
              <input
                type="date"
                value={tDueDate}
                onChange={(e) => setTDueDate(e.target.value)}
                className="w-full rounded-xl border border-[#EDE9FE] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setTaskModalOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" disabled={savingTask} className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
              {savingTask ? 'Menyimpan...' : editingTask ? 'Simpan Perubahan' : 'Buat Tugas'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Task Detail Modal (Comments & Attachments) */}
      <ModalDialog
        open={Boolean(detailTask)}
        title={detailTask?.title ?? ''}
        subtitle={
          detailTask
            ? `Prioritas: ${PRIORITY_LABELS[detailTask.priority]}`
            : ''
        }
        onClose={() => setDetailTask(null)}
      >
        {detailTask && (
          <div className="space-y-5">
            <p className="text-sm text-[#77748A]">{detailTask.description || 'Tidak ada deskripsi.'}</p>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-[#171329] mb-2">Lampiran ({detailTask.attachments.length})</p>
              <div className="space-y-1.5 mb-2">
                {detailTask.attachments.map((a) => (
                  <div key={a.id} className="flex items-center justify-between rounded-lg bg-[#FAF9FF] px-3 py-1.5 text-xs">
                    <span className="font-medium text-[#171329]">{a.name}</span>
                    <span className="text-[#77748A]">{a.sizeLabel}</span>
                  </div>
                ))}
              </div>
              {canWriteTasks && (
                <form onSubmit={handleAddAttachment} className="flex gap-2">
                  <input
                    value={attachName}
                    onChange={(e) => setAttachName(e.target.value)}
                    placeholder="Tambahkan nama berkas lampiran (cth. brief-v2.pdf)"
                    className="flex-1 rounded-xl border border-[#EDE9FE] px-3 py-1.5 text-xs"
                  />
                  <button type="submit" disabled={savingAttachment} className="rounded-xl bg-[#EDE9FE] px-3 py-1.5 text-xs font-semibold text-[#3B0764] disabled:opacity-60">
                    {savingAttachment ? 'Menambahkan...' : 'Lampirkan'}
                  </button>
                </form>
              )}
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-[#171329] mb-2">Komentar ({detailTask.comments.length})</p>
              <div className="space-y-2 max-h-40 overflow-y-auto mb-3">
                {detailTask.comments.map((c) => (
                  <div key={c.id} className="rounded-xl bg-[#FAF9FF] p-3 text-xs">
                    <p className="font-semibold text-[#171329]">{c.authorName}</p>
                    <p className="mt-0.5 text-[#77748A]">{c.body}</p>
                  </div>
                ))}
              </div>
              {canWriteTasks && (
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Tulis komentar..."
                    className="flex-1 rounded-xl border border-[#EDE9FE] px-3 py-1.5 text-xs"
                  />
                  <button type="submit" disabled={savingComment} className="rounded-xl bg-[#6D28D9] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
                    {savingComment ? 'Mengirim...' : 'Kirim'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Project Modal */}
      <ModalDialog
        open={projModalOpen}
        title={editingProject ? 'Ubah Proyek' : 'Buat Proyek Baru'}
        onClose={() => {
          setProjModalOpen(false);
          setEditingProject(null);
        }}
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <input
            required
            value={pName}
            onChange={(e) => setPName(e.target.value)}
            placeholder="Nama proyek"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <textarea
            rows={2}
            value={pDesc}
            onChange={(e) => setPDesc(e.target.value)}
            placeholder="Tujuan & ruang lingkup proyek"
            className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              value={pDeadline}
              onChange={(e) => setPDeadline(e.target.value)}
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
            <input
              value={pDept}
              onChange={(e) => setPDept(e.target.value)}
              placeholder="Departemen (opsional)"
              className="w-full rounded-xl border border-[#EDE9FE] px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setProjModalOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Batal
            </button>
            <button type="submit" disabled={savingProject} className="rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {savingProject ? 'Menyimpan...' : editingProject ? 'Simpan Perubahan' : 'Buat Proyek'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTaskTarget)}
        title="Hapus Tugas"
        message={`Hapus "${deleteTaskTarget?.title ?? ''}" dari workspace ini?`}
        confirmLabel="Hapus Tugas"
        destructive
        onConfirm={handleDeleteTask}
        onCancel={() => setDeleteTaskTarget(null)}
      />
      <ConfirmDialog
        open={Boolean(deleteProjectTarget)}
        title="Hapus Proyek"
        message={`Hapus proyek "${deleteProjectTarget?.name ?? ''}"? Tugas akan tetap ada dan dilepas dari proyek ini.`}
        confirmLabel="Hapus Proyek"
        destructive
        onConfirm={handleDeleteProject}
        onCancel={() => setDeleteProjectTarget(null)}
      />
    </div>
  );
}
