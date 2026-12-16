import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  FolderKanban,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Project, TaskTemplate } from '../types';

interface TaskCatalogViewProps {
  projects: Project[];
  templates: TaskTemplate[];
  needsSyncCount: number;
  onCreateTemplate: (defaultProjectId?: string) => void;
  onEditTemplate: (template: TaskTemplate) => void;
  onDeleteTemplate: (template: TaskTemplate) => void;
  onAssignFromTemplate: (template: TaskTemplate) => void;
  onBackfillTaskCodes: () => Promise<void>;
}

export const TaskCatalogView: React.FC<TaskCatalogViewProps> = ({
  projects,
  templates,
  needsSyncCount,
  onCreateTemplate,
  onEditTemplate,
  onDeleteTemplate,
  onAssignFromTemplate,
  onBackfillTaskCodes,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [syncing, setSyncing] = useState(false);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    projects.forEach((p) => map.set(p.id, p));
    return map;
  }, [projects]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return templates.filter((t) => {
      if (projectFilter !== 'all' && t.projectId !== projectFilter) return false;
      if (!q) return true;
      const proj = projectMap.get(t.projectId);
      return (
        t.code.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.notes.toLowerCase().includes(q) ||
        (proj?.code || '').toLowerCase().includes(q) ||
        (proj?.name || '').toLowerCase().includes(q)
      );
    });
  }, [templates, projectFilter, searchQuery, projectMap]);

  const groupedByProject = useMemo(() => {
    const targetProjects =
      projectFilter !== 'all'
        ? projects.filter((p) => p.id === projectFilter)
        : projects;

    const groups = targetProjects.map((proj) => ({
      project: proj,
      items: filteredTemplates.filter((t) => t.projectId === proj.id),
    }));

    const orphanItems = filteredTemplates.filter(
      (t) => !t.projectId || !projectMap.has(t.projectId)
    );

    const visibleGroups =
      searchQuery.trim() !== ''
        ? groups.filter((g) => g.items.length > 0)
        : groups;

    return { visibleGroups, orphanItems };
  }, [projects, projectFilter, filteredTemplates, projectMap, searchQuery]);

  const handleBackfill = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await onBackfillTaskCodes();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Danh mục công việc theo dự án
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Quản lý danh mục đầu việc chia theo từng dự án. Mã công việc bắt đầu bằng Mã dự án (ví dụ: HG-320-01, HG-T08-01).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Lọc danh mục theo dự án"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">Tất cả dự án ({projects.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code ? `[${p.code}] ` : ''}
                {p.name}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã ID, nội dung, ghi chú..."
              className="h-9 w-full sm:w-60 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {needsSyncCount > 0 && (
            <button
              type="button"
              onClick={handleBackfill}
              disabled={syncing}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {syncing
                  ? 'Đang chuẩn hóa...'
                  : `Chuẩn hóa ${needsSyncCount} mã theo dự án`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              onCreateTemplate(projectFilter !== 'all' ? projectFilter : undefined)
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm mã công việc</span>
          </button>
        </div>
      </div>

      {/* Grouped Catalog by Project */}
      {groupedByProject.visibleGroups.length === 0 &&
      groupedByProject.orphanItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <BookOpen className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-medium text-slate-700">
            {projects.length === 0
              ? 'Chưa có dự án nào để phân chia danh mục công việc.'
              : 'Không tìm thấy mã công việc phù hợp với từ khóa.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByProject.visibleGroups.map(({ project, items }) => (
            <section
              key={project.id}
              className="rounded-xl border border-slate-200 bg-white overflow-hidden"
            >
              {/* Project Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <FolderKanban className="h-4 w-4 text-blue-600 shrink-0" />
                  {project.code && (
                    <span className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-bold text-blue-700">
                      {project.code}
                    </span>
                  )}
                  <h2 className="text-sm font-semibold text-slate-900 truncate">
                    {project.name}
                  </h2>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    ({items.length} đầu việc)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onCreateTemplate(project.id)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm mã cho dự án này</span>
                </button>
              </div>

              {items.length === 0 ? (
                <div className="px-5 py-6 text-xs text-slate-400">
                  Chưa có mã công việc nào trong danh mục của dự án này.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                        <th className="py-2.5 pl-5 pr-3 whitespace-nowrap">
                          Mã công việc (ID)
                        </th>
                        <th className="py-2.5 px-3">Nội dung chi tiết</th>
                        <th className="py-2.5 px-3">Ghi chú</th>
                        <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                          Thao tác
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {items.map((tpl) => (
                        <tr
                          key={tpl.id}
                          className="hover:bg-slate-50 transition-colors"
                        >
                          <td className="py-3 pl-5 pr-3 align-top whitespace-nowrap">
                            <span className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700">
                              {tpl.code}
                            </span>
                          </td>

                          <td className="py-3 px-3 align-top min-w-[260px] max-w-[440px]">
                            <div className="font-medium text-slate-900 leading-snug">
                              {tpl.title}
                            </div>
                          </td>

                          <td className="py-3 px-3 align-top min-w-[200px] max-w-[380px] text-xs text-slate-600 leading-relaxed">
                            {tpl.notes || <span className="text-slate-400">—</span>}
                          </td>

                          <td className="py-3 pl-3 pr-5 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => onAssignFromTemplate(tpl)}
                                className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 transition-colors"
                                title={`Giao việc với mã ${tpl.code}`}
                              >
                                <Send className="h-3 w-3" />
                                <span>Giao việc</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditTemplate(tpl)}
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                                title="Chỉnh sửa mã công việc"
                                aria-label={`Chỉnh sửa ${tpl.code}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteTemplate(tpl)}
                                className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                                title="Xóa mã công việc"
                                aria-label={`Xóa ${tpl.code}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}

          {groupedByProject.orphanItems.length > 0 && (
            <section className="rounded-xl border border-amber-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-amber-200 bg-amber-50/70 px-5 py-3">
                <span className="text-xs font-semibold text-amber-900">
                  Công việc chưa phân loại dự án ({groupedByProject.orphanItems.length})
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {groupedByProject.orphanItems.map((tpl) => (
                      <tr key={tpl.id} className="hover:bg-slate-50">
                        <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                            {tpl.code}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900">
                          {tpl.title}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600">
                          {tpl.notes || '—'}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditTemplate(tpl)}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTemplate(tpl)}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
