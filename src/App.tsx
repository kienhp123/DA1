import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { SAMPLE_DATA } from './data/sampleData';
import {
  Member,
  NavSection,
  Project,
  Task,
  TaskStatus,
  WorkspaceData,
} from './types';
import {
  generateId,
  getTodayISO,
  validateWorkspaceImport,
} from './utils/formatters';
import { DashboardView } from './components/DashboardView';
import {
  ConfirmModal,
  MemberModal,
  ProjectModal,
  TaskModal,
} from './components/Modals';
import { ProjectsView } from './components/ProjectsView';
import { ProjectWorkspaceView } from './components/ProjectWorkspaceView';
import { Sidebar } from './components/Sidebar';
import { TasksWorkspace } from './components/TasksWorkspace';
import { TeamView } from './components/TeamView';
import { TopBar } from './components/TopBar';

const STORAGE_KEY = 'hoanggia_shipdesign_v1';

function loadInitialData(): WorkspaceData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SAMPLE_DATA;
    const parsed = JSON.parse(raw);
    const check = validateWorkspaceImport(parsed);
    if (check.valid && check.data) {
      return check.data;
    }
    return SAMPLE_DATA;
  } catch {
    return SAMPLE_DATA;
  }
}

interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceData>(loadInitialData);
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [tasksInitialMemberFilter, setTasksInitialMemberFilter] =
    useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modal states
  const [taskModalState, setTaskModalState] = useState<{
    open: boolean;
    task: Task | null;
    defaultProjectId?: string;
    defaultStatus?: TaskStatus;
  }>({ open: false, task: null });

  const [projectModalState, setProjectModalState] = useState<{
    open: boolean;
    project: Project | null;
  }>({ open: false, project: null });

  const [memberModalState, setMemberModalState] = useState<{
    open: boolean;
    member: Member | null;
  }>({ open: false, member: null });

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    tone: 'danger' | 'primary';
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'Xác nhận',
    tone: 'danger',
    onConfirm: () => {},
  });

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), type, text });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist to localStorage automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore storage quota errors silently
    }
  }, [workspace]);

  const selectedProject = useMemo(
    () =>
      selectedProjectId
        ? workspace.projects.find((p) => p.id === selectedProjectId) || null
        : null,
    [workspace.projects, selectedProjectId]
  );

  // Navigation
  const handleNavigate = (section: NavSection, projectId: string | null = null) => {
    setActiveSection(section);
    setSelectedProjectId(projectId);
    if (section !== 'tasks') {
      setTasksInitialMemberFilter('all');
    }
  };

  const handleOpenProject = (projectId: string) => {
    setActiveSection('projects');
    setSelectedProjectId(projectId);
  };

  const handleJumpToTasksWithMember = (memberId: string) => {
    setTasksInitialMemberFilter(memberId);
    setSelectedProjectId(null);
    setActiveSection('tasks');
  };

  // TopBar Primary Action
  const handlePrimaryAction = () => {
    if (activeSection === 'projects' && !selectedProjectId) {
      setProjectModalState({ open: true, project: null });
    } else if (activeSection === 'team') {
      setMemberModalState({ open: true, member: null });
    } else {
      setTaskModalState({
        open: true,
        task: null,
        defaultProjectId: selectedProjectId || undefined,
      });
    }
  };

  /* ------------------------------- Task CRUD ------------------------------- */
  const handleChangeTaskStatus = (taskId: string, nextStatus: TaskStatus) => {
    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, status: nextStatus } : t
      ),
    }));
  };

  const handleSaveTask = (payload: Omit<Task, 'id'>, existingId?: string) => {
    if (existingId) {
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === existingId ? { ...payload, id: existingId } : t
        ),
      }));
      showToast('Đã cập nhật thông tin công việc.');
    } else {
      const newTask: Task = { ...payload, id: generateId('task') };
      setWorkspace((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));
      showToast('Đã tạo công việc mới.');
    }
    setTaskModalState({ open: false, task: null });
  };

  const handleRequestDeleteTask = (task: Task) => {
    setTaskModalState({ open: false, task: null });
    setConfirmState({
      open: true,
      title: 'Xóa công việc này?',
      description: `Bạn có chắc muốn xóa công việc "${task.title}"? Hành động này không thể hoàn tác.`,
      confirmLabel: 'Xóa công việc',
      tone: 'danger',
      onConfirm: () => {
        setWorkspace((prev) => ({
          ...prev,
          tasks: prev.tasks.filter((t) => t.id !== task.id),
        }));
        setConfirmState((s) => ({ ...s, open: false }));
        showToast('Đã xóa công việc.');
      },
    });
  };

  /* ------------------------------ Project CRUD ----------------------------- */
  const handleSaveProject = (
    payload: Omit<Project, 'id'>,
    existingId?: string
  ) => {
    if (existingId) {
      setWorkspace((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === existingId ? { ...payload, id: existingId } : p
        ),
      }));
      showToast('Đã cập nhật thông tin dự án.');
    } else {
      const newProj: Project = { ...payload, id: generateId('proj') };
      setWorkspace((prev) => ({
        ...prev,
        projects: [...prev.projects, newProj],
      }));
      showToast('Đã tạo dự án mới.');
    }
    setProjectModalState({ open: false, project: null });
  };

  const handleRequestDeleteProject = (project: Project) => {
    const taskCount = workspace.tasks.filter(
      (t) => t.projectId === project.id
    ).length;

    setConfirmState({
      open: true,
      title: 'Xóa dự án?',
      description:
        taskCount > 0
          ? `Dự án "${project.name}" hiện đang có ${taskCount} công việc liên quan. Khi xóa dự án, toàn bộ ${taskCount} công việc này cũng sẽ bị xóa.`
          : `Bạn có chắc muốn xóa dự án "${project.name}"?`,
      confirmLabel: 'Xóa dự án',
      tone: 'danger',
      onConfirm: () => {
        setWorkspace((prev) => ({
          ...prev,
          projects: prev.projects.filter((p) => p.id !== project.id),
          tasks: prev.tasks.filter((t) => t.projectId !== project.id),
        }));
        if (selectedProjectId === project.id) {
          setSelectedProjectId(null);
        }
        setConfirmState((s) => ({ ...s, open: false }));
        showToast('Đã xóa dự án và các công việc liên quan.');
      },
    });
  };

  /* ------------------------------ Member CRUD ------------------------------ */
  const handleSaveMember = (
    payload: Omit<Member, 'id'>,
    existingId?: string
  ) => {
    if (existingId) {
      setWorkspace((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === existingId ? { ...payload, id: existingId } : m
        ),
      }));
      showToast('Đã cập nhật hồ sơ nhân sự.');
    } else {
      const newMember: Member = { ...payload, id: generateId('mem') };
      setWorkspace((prev) => ({
        ...prev,
        members: [...prev.members, newMember],
      }));
      showToast('Đã thêm nhân sự mới.');
    }
    setMemberModalState({ open: false, member: null });
  };

  const handleRequestDeleteMember = (member: Member) => {
    const assignedCount = workspace.tasks.filter(
      (t) => t.assigneeId === member.id
    ).length;

    setConfirmState({
      open: true,
      title: 'Xóa nhân sự khỏi danh sách?',
      description:
        assignedCount > 0
          ? `${member.name} đang phụ trách ${assignedCount} công việc. Nếu xóa, các công việc này sẽ chuyển về trạng thái "Chưa phân công".`
          : `Bạn có chắc muốn xóa "${member.name}" khỏi danh sách nhân sự?`,
      confirmLabel: 'Xóa nhân sự',
      tone: 'danger',
      onConfirm: () => {
        setWorkspace((prev) => ({
          ...prev,
          members: prev.members.filter((m) => m.id !== member.id),
          tasks: prev.tasks.map((t) =>
            t.assigneeId === member.id ? { ...t, assigneeId: '' } : t
          ),
          projects: prev.projects.map((p) =>
            p.managerId === member.id ? { ...p, managerId: '' } : p
          ),
        }));
        setConfirmState((s) => ({ ...s, open: false }));
        showToast('Đã xóa nhân sự khỏi danh sách.');
      },
    });
  };

  /* ------------------------ JSON Export / Import / Reset ------------------- */
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hoanggia-thiet-ke-tau-thuy-${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Đã xuất tệp sao lưu JSON thành công.');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = validateWorkspaceImport(parsed);
      if (!result.valid || !result.data) {
        showToast(result.error || 'Tệp JSON không hợp lệ.', 'error');
        return;
      }
      setWorkspace(result.data);
      setSelectedProjectId(null);
      showToast(
        `Đã nhập thành công ${result.data.projects.length} dự án, ${result.data.tasks.length} công việc.`
      );
    } catch {
      showToast('Không thể đọc tệp JSON. Vui lòng kiểm tra lại định dạng tệp.', 'error');
    }
  };

  const handleRequestResetSample = () => {
    setConfirmState({
      open: true,
      title: 'Khôi phục dữ liệu mẫu ban đầu?',
      description:
        'Thao tác này sẽ thay thế toàn bộ dự án, công việc và nhân sự hiện tại bằng 3 dự án, 5 nhân sự và 12 công việc mẫu.',
      confirmLabel: 'Khôi phục dữ liệu mẫu',
      tone: 'primary',
      onConfirm: () => {
        setWorkspace(SAMPLE_DATA);
        setSelectedProjectId(null);
        setConfirmState((s) => ({ ...s, open: false }));
        showToast('Đã khôi phục dữ liệu mẫu.');
      },
    });
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        selectedProjectId={selectedProjectId}
        projects={workspace.projects}
        tasks={workspace.tasks}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={handleNavigate}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onRequestReset={handleRequestResetSample}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeSection={activeSection}
          selectedProject={selectedProject}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={handleNavigate}
          onPrimaryAction={handlePrimaryAction}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1360px]">
            {activeSection === 'overview' && (
              <DashboardView
                projects={workspace.projects}
                members={workspace.members}
                tasks={workspace.tasks}
                onChangeTaskStatus={handleChangeTaskStatus}
                onEditTask={(task) => setTaskModalState({ open: true, task })}
                onCreateTask={() => setTaskModalState({ open: true, task: null })}
                onOpenProject={handleOpenProject}
                onJumpToTasksWithMember={handleJumpToTasksWithMember}
              />
            )}

            {activeSection === 'tasks' && (
              <div className="space-y-5">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    Quản lý công việc
                  </h1>
                  <p className="mt-1 text-sm text-slate-500">
                    Chuyển đổi linh hoạt giữa bảng Kanban kéo-thả và Ma trận theo Dự án hoặc Nhân sự.
                  </p>
                </div>

                <TasksWorkspace
                  key={`global-tasks-${tasksInitialMemberFilter}`}
                  tasks={workspace.tasks}
                  projects={workspace.projects}
                  members={workspace.members}
                  initialAssigneeFilter={tasksInitialMemberFilter}
                  onChangeTaskStatus={handleChangeTaskStatus}
                  onEditTask={(task) => setTaskModalState({ open: true, task })}
                  onCreateTask={(defaults) =>
                    setTaskModalState({
                      open: true,
                      task: null,
                      defaultProjectId: defaults?.projectId,
                      defaultStatus: defaults?.status,
                    })
                  }
                  onOpenProject={handleOpenProject}
                />
              </div>
            )}

            {activeSection === 'projects' && !selectedProject && (
              <ProjectsView
                projects={workspace.projects}
                members={workspace.members}
                tasks={workspace.tasks}
                onCreateProject={() =>
                  setProjectModalState({ open: true, project: null })
                }
                onEditProject={(project) =>
                  setProjectModalState({ open: true, project })
                }
                onDeleteProject={handleRequestDeleteProject}
                onOpenProject={handleOpenProject}
              />
            )}

            {activeSection === 'projects' && selectedProject && (
              <ProjectWorkspaceView
                project={selectedProject}
                projects={workspace.projects}
                members={workspace.members}
                tasks={workspace.tasks}
                onBack={() => setSelectedProjectId(null)}
                onEditProject={(project) =>
                  setProjectModalState({ open: true, project })
                }
                onDeleteProject={handleRequestDeleteProject}
                onChangeTaskStatus={handleChangeTaskStatus}
                onEditTask={(task) => setTaskModalState({ open: true, task })}
                onCreateTask={(defaults) =>
                  setTaskModalState({
                    open: true,
                    task: null,
                    defaultProjectId: defaults?.projectId || selectedProject.id,
                    defaultStatus: defaults?.status,
                  })
                }
              />
            )}

            {activeSection === 'team' && (
              <TeamView
                members={workspace.members}
                projects={workspace.projects}
                tasks={workspace.tasks}
                onAddMember={() => setMemberModalState({ open: true, member: null })}
                onEditMember={(member) =>
                  setMemberModalState({ open: true, member })
                }
                onDeleteMember={handleRequestDeleteMember}
                onViewMemberTasks={handleJumpToTasksWithMember}
              />
            )}
          </div>
        </main>
      </div>

      {/* Modals */}
      <TaskModal
        open={taskModalState.open}
        task={taskModalState.task}
        projects={workspace.projects}
        members={workspace.members}
        defaultProjectId={taskModalState.defaultProjectId}
        defaultStatus={taskModalState.defaultStatus}
        onClose={() => setTaskModalState({ open: false, task: null })}
        onSave={handleSaveTask}
        onDelete={handleRequestDeleteTask}
      />

      <ProjectModal
        open={projectModalState.open}
        project={projectModalState.project}
        members={workspace.members}
        onClose={() => setProjectModalState({ open: false, project: null })}
        onSave={handleSaveProject}
      />

      <MemberModal
        open={memberModalState.open}
        member={memberModalState.member}
        onClose={() => setMemberModalState({ open: false, member: null })}
        onSave={handleSaveMember}
      />

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        tone={confirmState.tone}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
        onConfirm={confirmState.onConfirm}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-lg border px-4 py-3 text-xs font-medium shadow-lg ${
            toast.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-slate-200 bg-white text-slate-800'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          )}
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-1 rounded p-0.5 text-slate-400 hover:text-slate-700"
            aria-label="Đóng thông báo"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
