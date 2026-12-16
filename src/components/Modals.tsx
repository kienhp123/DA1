import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  Member,
  Priority,
  Project,
  Task,
  TaskStatus,
  TaskTemplate,
} from '../types';
import {
  getTodayISO,
  inferLogicalTaskCode,
  inferProjectCode,
  isTaskCodeMatchingProject,
  MEMBER_COLORS,
  normalizeCodeSegment,
  PRIORITIES,
  TASK_STATUSES,
} from '../utils/formatters';

/* -------------------------------------------------------------------------- */
/*                                 Task Modal                                 */
/* -------------------------------------------------------------------------- */

interface TaskModalProps {
  open: boolean;
  task: Task | null;
  projects: Project[];
  members: Member[];
  tasks?: Task[];
  taskTemplates?: TaskTemplate[];
  defaultProjectId?: string;
  defaultStatus?: TaskStatus;
  defaultTaskCode?: string;
  defaultTitle?: string;
  defaultNotes?: string;
  readOnly?: boolean;
  isAdmin?: boolean;
  onOpenCatalog?: () => void;
  onClose: () => void;
  onSave: (payload: Omit<Task, 'id'>, existingId?: string) => void;
  onDelete?: (task: Task) => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  open,
  task,
  projects,
  members,
  tasks = [],
  taskTemplates = [],
  defaultProjectId,
  defaultStatus,
  defaultTaskCode,
  defaultTitle,
  defaultNotes,
  readOnly = false,
  isAdmin = false,
  onOpenCatalog,
  onClose,
  onSave,
  onDelete,
}) => {
  const [taskCode, setTaskCode] = useState('');
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState<Priority>('Trung bình');
  const [status, setStatus] = useState<TaskStatus>('Cần làm');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [isEditing, setIsEditing] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const titleInputRef = useRef<HTMLInputElement>(null);

  const suggestCodeForProject = (targetProjId: string, currentTitle = '') => {
    const proj = projects.find((p) => p.id === targetProjId);
    const used = new Set<string>();
    tasks
      .filter((t) => t.projectId === targetProjId && (!task || t.id !== task.id))
      .forEach((t) => {
        if (t.taskCode) used.add(t.taskCode.trim().toUpperCase());
      });
    return inferLogicalTaskCode(currentTitle, used, proj?.code);
  };

  useEffect(() => {
    if (!open) return;
    setError('');
    setPickerOpen(false);
    setPickerSearch('');
    if (task) {
      setTaskCode(task.taskCode || '');
      setTitle(task.title);
      setProjectId(task.projectId);
      setAssigneeId(task.assigneeId);
      setPriority(task.priority);
      setStatus(task.status);
      setDueDate(task.dueDate);
      setNotes(task.notes);
      // On mobile (<640px), open existing tasks in clean detail mode with explicit "Sửa" & "Quay lại" buttons
      const isMobile =
        typeof window !== 'undefined' && window.innerWidth < 640;
      setIsEditing(!readOnly && !isMobile);
    } else {
      const initialProjId = defaultProjectId || projects[0]?.id || '';
      const proj = projects.find((p) => p.id === initialProjId);
      const used = new Set<string>();
      tasks
        .filter((t) => t.projectId === initialProjId)
        .forEach((t) => {
          if (t.taskCode) used.add(t.taskCode.trim().toUpperCase());
        });
      setProjectId(initialProjId);
      setTaskCode(
        defaultTaskCode ||
          (proj?.code ? inferLogicalTaskCode(defaultTitle || '', used, proj.code) : '')
      );
      setTitle(defaultTitle || '');
      setAssigneeId(members[0]?.id || '');
      setPriority('Trung bình');
      setStatus(defaultStatus || 'Cần làm');
      setDueDate(getTodayISO());
      setNotes(defaultNotes || '');
      setIsEditing(!readOnly);
    }
  }, [
    open,
    task,
    defaultProjectId,
    defaultStatus,
    defaultTaskCode,
    defaultTitle,
    defaultNotes,
    projects,
    members,
    tasks,
    readOnly,
  ]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === projectId),
    [projects, projectId]
  );

  const projectTemplates = useMemo(
    () => taskTemplates.filter((tpl) => tpl.projectId === projectId),
    [taskTemplates, projectId]
  );

  const filteredTemplates = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return projectTemplates;
    return projectTemplates.filter(
      (tpl) =>
        tpl.code.toLowerCase().includes(q) ||
        tpl.title.toLowerCase().includes(q) ||
        tpl.notes.toLowerCase().includes(q)
    );
  }, [projectTemplates, pickerSearch]);

  if (!open) return null;

  const fieldsDisabled = readOnly || !isEditing;

  const handleEnterEditMode = () => {
    if (readOnly) return;
    setIsEditing(true);
    window.setTimeout(() => {
      titleInputRef.current?.focus();
    }, 50);
  };

  const handleCancelEditOrBack = () => {
    if (task && isEditing && typeof window !== 'undefined' && window.innerWidth < 640) {
      // Revert unsaved edits back to original task values and return to mobile detail view
      setTaskCode(task.taskCode || '');
      setTitle(task.title);
      setProjectId(task.projectId);
      setAssigneeId(task.assigneeId);
      setPriority(task.priority);
      setStatus(task.status);
      setDueDate(task.dueDate);
      setNotes(task.notes);
      setError('');
      setPickerOpen(false);
      setIsEditing(false);
      return;
    }
    onClose();
  };

  const handleProjectChange = (nextProjectId: string) => {
    const prevProj = projects.find((p) => p.id === projectId);
    setProjectId(nextProjectId);
    setPickerOpen(false);
    setPickerSearch('');
    if (
      !task &&
      (!taskCode.trim() || isTaskCodeMatchingProject(taskCode, prevProj?.code))
    ) {
      setTaskCode(suggestCodeForProject(nextProjectId, title));
    }
  };

  const handleSelectTemplate = (tpl: TaskTemplate) => {
    if (tpl.projectId) {
      setProjectId(tpl.projectId);
    }
    setTaskCode(tpl.code);
    setTitle(tpl.title);
    setNotes(tpl.notes);
    setPickerOpen(false);
    setPickerSearch('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (fieldsDisabled) return;
    if (!title.trim()) {
      setError('Vui lòng nhập tên công việc.');
      return;
    }
    if (!projectId) {
      setError('Vui lòng chọn dự án cho công việc này.');
      return;
    }
    onSave(
      {
        taskCode: taskCode.trim().toUpperCase(),
        title: title.trim(),
        projectId,
        assigneeId,
        priority,
        status,
        dueDate,
        notes: notes.trim(),
      },
      task?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="relative z-10 flex h-[100dvh] sm:h-auto sm:max-h-[90dvh] w-full sm:max-w-lg flex-col rounded-none sm:rounded-xl border-0 sm:border border-slate-200 bg-white shadow-xl"
      >
        {/* Sticky Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex sm:hidden items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại</span>
            </button>
            <h2
              id="task-modal-title"
              className="truncate text-sm sm:text-base font-semibold text-slate-900"
            >
              {readOnly
                ? 'Chi tiết công việc (Chỉ xem)'
                : !task
                ? 'Tạo công việc mới'
                : isEditing
                ? 'Chỉnh sửa công việc'
                : 'Chi tiết công việc'}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!readOnly && task && !isEditing && (
              <button
                type="button"
                onClick={handleEnterEditMode}
                className="inline-flex sm:hidden items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Sửa</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Đóng hộp thoại"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Form + Sticky Footer */}
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            {/* Project + Assignee Row (Project drives catalog & task code prefix) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Dự án <span className="text-rose-600">*</span>
                </label>
                <select
                  value={projectId}
                  disabled={fieldsDisabled}
                  onChange={(e) => handleProjectChange(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {projects.length === 0 && (
                    <option value="">Chưa có dự án</option>
                  )}
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code ? `[${p.code}] ` : ''}
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Người thực hiện
                </label>
                <select
                  value={assigneeId}
                  disabled={fieldsDisabled}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Chưa phân công</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.role})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Per-Project Catalog Picker */}
            {!fieldsDisabled && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900">
                    <BookOpen className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                    <span>
                      Chọn việc theo dự án{' '}
                      {selectedProject?.code ? `(${selectedProject.code})` : ''}
                    </span>
                  </span>
                  {isAdmin && onOpenCatalog && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCatalog();
                      }}
                      className="text-[11px] font-medium text-blue-700 hover:underline whitespace-nowrap"
                    >
                      Quản lý danh mục dự án
                    </button>
                  )}
                </div>

                {projectTemplates.length === 0 ? (
                  <p className="text-[11px] text-slate-600">
                    Dự án này chưa có đầu việc mẫu trong danh mục. Bạn có thể tự nhập bên dưới hoặc thêm trong Danh mục mã việc.
                  </p>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setPickerOpen((v) => !v)}
                      className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-blue-200 bg-white px-3 text-left text-xs font-medium text-slate-700 hover:border-blue-400 transition-colors"
                    >
                      <span className="truncate">
                        {taskCode && title
                          ? `[${taskCode}] ${title}`
                          : `Chọn trong ${projectTemplates.length} mã công việc của dự án...`}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                          pickerOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {pickerOpen && (
                      <div className="rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden">
                        <div className="relative border-b border-slate-100 p-2">
                          <Search className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                          <input
                            type="text"
                            value={pickerSearch}
                            onChange={(e) => setPickerSearch(e.target.value)}
                            placeholder="Tìm theo mã ID hoặc nội dung chi tiết..."
                            className="h-8 w-full rounded-md border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                          />
                        </div>
                        <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                          {filteredTemplates.length === 0 ? (
                            <div className="px-3 py-4 text-center text-xs text-slate-400">
                              Không tìm thấy công việc phù hợp.
                            </div>
                          ) : (
                            filteredTemplates.map((tpl) => {
                              const isSelected =
                                taskCode.trim().toUpperCase() ===
                                  tpl.code.toUpperCase() &&
                                title.trim() === tpl.title.trim();
                              return (
                                <button
                                  key={tpl.id}
                                  type="button"
                                  onClick={() => handleSelectTemplate(tpl)}
                                  className={`flex w-full items-start gap-2.5 px-3 py-2 text-left transition-colors hover:bg-blue-50/70 ${
                                    isSelected ? 'bg-blue-50' : ''
                                  }`}
                                >
                                  <span className="mt-0.5 shrink-0 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-blue-700">
                                    {tpl.code}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="text-xs font-medium text-slate-900 leading-snug">
                                      {tpl.title}
                                    </div>
                                    {tpl.notes && (
                                      <div className="mt-0.5 truncate text-[11px] text-slate-500">
                                        {tpl.notes}
                                      </div>
                                    )}
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Mã công việc (ID)
                  </label>
                  {!fieldsDisabled && selectedProject && (
                    <button
                      type="button"
                      onClick={() =>
                        setTaskCode(suggestCodeForProject(projectId, title))
                      }
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-600 hover:text-blue-700"
                      title="Tạo mã bắt đầu bằng mã dự án"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Gợi ý</span>
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={taskCode}
                  disabled={fieldsDisabled}
                  onChange={(e) => setTaskCode(e.target.value.toUpperCase())}
                  placeholder={
                    selectedProject?.code
                      ? `VD: ${selectedProject.code}-01`
                      : 'VD: HG-320-01'
                  }
                  maxLength={40}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm font-semibold uppercase text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-8">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nội dung chi tiết công việc <span className="text-rose-600">*</span>
                </label>
                <input
                  ref={titleInputRef}
                  type="text"
                  value={title}
                  disabled={fieldsDisabled}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Lập bản vẽ kết cấu sườn chính tàu khách"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Độ ưu tiên
                </label>
                <select
                  value={priority}
                  disabled={fieldsDisabled}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Trạng thái
                </label>
                <select
                  value={status}
                  disabled={fieldsDisabled}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Hạn chót
                </label>
                <input
                  type="date"
                  value={dueDate}
                  disabled={fieldsDisabled}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 font-mono disabled:bg-slate-50 disabled:text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Ghi chú triển khai
              </label>
              <textarea
                rows={3}
                value={notes}
                disabled={fieldsDisabled}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Mô tả yêu cầu kỹ thuật, đầu ra mong muốn hoặc lưu ý quan trọng..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Sticky Bottom Action Bar */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {!readOnly && task && onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(task)}
                className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-lg px-2.5 sm:px-3 text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors"
              >
                <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span>Xóa</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={handleCancelEditOrBack}
                className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 sm:px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5 sm:hidden" />
                <span>Quay lại</span>
              </button>

              {!readOnly && task && !isEditing && (
                <button
                  type="button"
                  onClick={handleEnterEditMode}
                  className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-700"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Sửa</span>
                </button>
              )}

              {!readOnly && isEditing && (
                <button
                  type="submit"
                  className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-700"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{task ? 'Lưu thay đổi' : 'Lưu công việc'}</span>
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                Project Modal                               */
/* -------------------------------------------------------------------------- */

interface ProjectModalProps {
  open: boolean;
  project: Project | null;
  members: Member[];
  existingProjects?: Project[];
  onClose: () => void;
  onSave: (payload: Omit<Project, 'id'>, existingId?: string) => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  open,
  project,
  members,
  existingProjects = [],
  onClose,
  onSave,
}) => {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [managerId, setManagerId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (project) {
      setCode(project.code || '');
      setName(project.name);
      setDescription(project.description);
      setStartDate(project.startDate);
      setEndDate(project.endDate);
      setManagerId(project.managerId);
    } else {
      const today = getTodayISO();
      setCode('');
      setName('');
      setDescription('');
      setStartDate(today);
      setEndDate(today);
      setManagerId(members[0]?.id || '');
    }
  }, [open, project, members]);

  if (!open) return null;

  const buildUsedProjectCodes = () => {
    const used = new Set<string>();
    existingProjects
      .filter((p) => !project || p.id !== project.id)
      .forEach((p) => {
        const clean = normalizeCodeSegment(p.code || '', 30);
        if (clean) used.add(clean);
      });
    return used;
  };

  const handleSuggestProjectCode = () => {
    const used = buildUsedProjectCodes();
    setCode(inferProjectCode(name, used));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vui lòng nhập tên dự án.');
      return;
    }
    const used = buildUsedProjectCodes();
    const cleanCode = normalizeCodeSegment(code, 30) || inferProjectCode(name, used);
    if (
      existingProjects.some(
        (p) =>
          (!project || p.id !== project.id) &&
          normalizeCodeSegment(p.code || '', 30) === cleanCode
      )
    ) {
      setError(`Mã dự án "${cleanCode}" đã tồn tại. Vui lòng chọn mã khác.`);
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.');
      return;
    }
    onSave(
      {
        code: cleanCode,
        name: name.trim(),
        description: description.trim(),
        startDate,
        endDate,
        managerId,
      },
      project?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        className="relative z-10 flex max-h-[95dvh] sm:max-h-[90dvh] w-full sm:max-w-lg flex-col rounded-t-2xl sm:rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 id="project-modal-title" className="text-base font-semibold text-slate-900">
            {project ? 'Chỉnh sửa thông tin dự án' : 'Tạo dự án mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Đóng hộp thoại"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Mã dự án <span className="text-rose-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleSuggestProjectCode}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-600 hover:text-blue-700"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Gợi ý</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="VD: HG-45"
                  maxLength={30}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm font-semibold uppercase text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-8">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tên dự án <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Thiết kế Tàu tuần tra cao tốc HG-45"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Mô tả mục tiêu dự án
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tóm tắt phạm vi công việc và kết quả cần đạt..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Ngày bắt đầu
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Ngày kết thúc dự kiến
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Quản lý dự án
              </label>
              <select
                value={managerId}
                onChange={(e) => setManagerId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="">Chưa chỉ định</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {m.role}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-2 border-t border-slate-100 bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Quay lại
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              {project ? 'Lưu thay đổi' : 'Tạo dự án'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                Member Modal                                */
/* -------------------------------------------------------------------------- */

interface MemberModalProps {
  open: boolean;
  member: Member | null;
  onClose: () => void;
  onSave: (payload: Omit<Member, 'id'>, existingId?: string) => void;
}

export const MemberModal: React.FC<MemberModalProps> = ({
  open,
  member,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [color, setColor] = useState(MEMBER_COLORS[0]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (member) {
      setName(member.name);
      setRole(member.role);
      setEmail(member.email);
      setColor(member.color);
    } else {
      setName('');
      setRole('');
      setEmail('');
      setColor(MEMBER_COLORS[Math.floor(Math.random() * MEMBER_COLORS.length)]);
    }
  }, [open, member]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vui lòng nhập họ và tên nhân sự.');
      return;
    }
    if (!role.trim()) {
      setError('Vui lòng nhập chức vụ hoặc vai trò.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    onSave(
      {
        name: name.trim(),
        role: role.trim(),
        email: email.trim(),
        color,
      },
      member?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="member-modal-title"
        className="relative z-10 flex max-h-[95dvh] sm:max-h-[90dvh] w-full sm:max-w-md flex-col rounded-t-2xl sm:rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 id="member-modal-title" className="text-base font-semibold text-slate-900">
            {member ? 'Chỉnh sửa nhân sự' : 'Thêm nhân sự mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Đóng hộp thoại"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Họ và tên <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ví dụ: Võ Thành Đạt"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Chức vụ / Vai trò <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Ví dụ: Kỹ sư Kết cấu Thân tàu"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Email liên hệ <span className="text-rose-600">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dat.vo@hoanggia.vn"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Màu thẻ đại diện
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {MEMBER_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    className={`h-7 w-7 rounded-md transition-transform ${
                      color === hex ? 'ring-2 ring-blue-600 ring-offset-2 scale-105' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Chọn màu ${hex}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-2 border-t border-slate-100 bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Quay lại
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              {member ? 'Lưu thay đổi' : 'Thêm nhân sự'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                               Confirm Modal                                */
/* -------------------------------------------------------------------------- */

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel,
  tone = 'danger',
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onCancel}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <h2 id="confirm-modal-title" className="text-base font-semibold text-slate-900">
          {title}
        </h2>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">{description}</p>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-xs font-medium text-white ${
              tone === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                             Task Template Modal                            */
/* -------------------------------------------------------------------------- */

interface TaskTemplateModalProps {
  open: boolean;
  template: TaskTemplate | null;
  projects: Project[];
  existingTemplates: TaskTemplate[];
  defaultProjectId?: string;
  onClose: () => void;
  onSave: (
    payload: Omit<TaskTemplate, 'id' | 'createdAt'>,
    existingId?: string
  ) => void;
}

export const TaskTemplateModal: React.FC<TaskTemplateModalProps> = ({
  open,
  template,
  projects,
  existingTemplates,
  defaultProjectId,
  onClose,
  onSave,
}) => {
  const [projectId, setProjectId] = useState('');
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const suggestCodeForProject = (targetProjId: string, nextTitle = '') => {
    const proj = projects.find((p) => p.id === targetProjId);
    const used = new Set(
      existingTemplates
        .filter((t) => t.projectId === targetProjId && (!template || t.id !== template.id))
        .map((t) => t.code.trim().toUpperCase())
    );
    return inferLogicalTaskCode(nextTitle, used, proj?.code);
  };

  useEffect(() => {
    if (!open) return;
    setError('');
    if (template) {
      const pid = template.projectId || projects[0]?.id || '';
      setProjectId(pid);
      setCode(template.code);
      setTitle(template.title);
      setNotes(template.notes);
    } else {
      const initialProjId = defaultProjectId || projects[0]?.id || '';
      const proj = projects.find((p) => p.id === initialProjId);
      const used = new Set(
        existingTemplates
          .filter((t) => t.projectId === initialProjId)
          .map((t) => t.code.trim().toUpperCase())
      );
      setProjectId(initialProjId);
      setCode(inferLogicalTaskCode('', used, proj?.code));
      setTitle('');
      setNotes('');
    }
  }, [open, template, defaultProjectId, projects, existingTemplates]);

  if (!open) return null;

  const selectedProject = projects.find((p) => p.id === projectId);

  const handleProjectChange = (nextProjId: string) => {
    setProjectId(nextProjId);
    if (!template) {
      setCode(suggestCodeForProject(nextProjId, title));
    }
  };

  const handleSuggestCode = () => {
    setCode(suggestCodeForProject(projectId, title));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) {
      setError('Vui lòng chọn dự án cho mã công việc này.');
      return;
    }
    const cleanCode = code.trim().toUpperCase();
    const cleanTitle = title.trim();
    if (!cleanCode) {
      setError('Vui lòng nhập mã công việc (ID).');
      return;
    }
    if (!cleanTitle) {
      setError('Vui lòng nhập nội dung chi tiết công việc.');
      return;
    }
    const isDuplicate = existingTemplates.some(
      (t) =>
        t.projectId === projectId &&
        t.code.trim().toUpperCase() === cleanCode &&
        (!template || t.id !== template.id)
    );
    if (isDuplicate) {
      setError(`Mã công việc "${cleanCode}" đã tồn tại trong dự án này.`);
      return;
    }

    onSave(
      {
        projectId,
        code: cleanCode,
        title: cleanTitle,
        notes: notes.trim(),
      },
      template?.id
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-modal-title"
        className="relative z-10 flex max-h-[95dvh] sm:max-h-[90dvh] w-full sm:max-w-lg flex-col rounded-t-2xl sm:rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 id="template-modal-title" className="text-base font-semibold text-slate-900">
            {template ? 'Chỉnh sửa mã công việc' : 'Thêm công việc vào danh mục dự án'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Đóng hộp thoại"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Thuộc dự án <span className="text-rose-600">*</span>
              </label>
              <select
                value={projectId}
                onChange={(e) => handleProjectChange(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {projects.length === 0 && <option value="">Chưa có dự án</option>}
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code ? `[${p.code}] ` : ''}
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Mã công việc (ID) <span className="text-rose-600">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleSuggestCode}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Gợi ý mã theo dự án</span>
                </button>
              </div>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder={
                  selectedProject?.code
                    ? `VD: ${selectedProject.code}-01`
                    : 'VD: HG-320-01'
                }
                maxLength={40}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm font-semibold uppercase text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              {selectedProject?.code && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Mã đầu việc bắt đầu bằng mã dự án{' '}
                  <span className="font-mono font-semibold text-blue-700">
                    {selectedProject.code}
                  </span>{' '}
                  (ví dụ: <span className="font-mono">{selectedProject.code}-01</span>).
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Nội dung chi tiết <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Lập bản vẽ đường hình thân tàu & kiểm tra ổn định"
                maxLength={240}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Ghi chú mặc định
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Mô tả yêu cầu kỹ thuật, quy chuẩn áp dụng hoặc hướng dẫn chi tiết..."
                maxLength={2000}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-2 border-t border-slate-100 bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Quay lại
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              {template ? 'Lưu thay đổi' : 'Thêm vào danh mục'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
