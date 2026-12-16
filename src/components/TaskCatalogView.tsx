import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { TaskTemplate } from '../types';

interface TaskCatalogViewProps {
  templates: TaskTemplate[];
  tasksMissingCodeCount: number;
  onCreateTemplate: () => void;
  onEditTemplate: (template: TaskTemplate) => void;
  onDeleteTemplate: (template: TaskTemplate) => void;
  onAssignFromTemplate: (template: TaskTemplate) => void;
  onBackfillTaskCodes: () => Promise<void>;
}

export const TaskCatalogView: React.FC<TaskCatalogViewProps> = ({
  templates,
  tasksMissingCodeCount,
  onCreateTemplate,
  onEditTemplate,
  onDeleteTemplate,
  onAssignFromTemplate,
  onBackfillTaskCodes,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [syncing, setSyncing] = useState(false);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.code.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.notes.toLowerCase().includes(q)
    );
  }, [templates, searchQuery]);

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
            Danh mục công việc (Mã ID)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Quản lý danh sách công việc chuẩn gồm Mã công việc ID, nội dung chi tiết và ghi chú để chọn nhanh khi giao việc.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã ID, nội dung, ghi chú..."
              className="h-9 w-full sm:w-64 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {tasksMissingCodeCount > 0 && (
            <button
              type="button"
              onClick={handleBackfill}
              disabled={syncing}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {syncing
                  ? 'Đang xếp mã...'
                  : `Xếp mã cho ${tasksMissingCodeCount} việc chưa có ID`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onCreateTemplate}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm mã công việc</span>
          </button>
        </div>
      </div>

      {/* Catalog Table */}
      {filteredTemplates.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <BookOpen className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-medium text-slate-700">
            {templates.length === 0
              ? 'Chưa có công việc nào trong danh mục.'
              : 'Không tìm thấy công việc phù hợp với từ khóa.'}
          </p>
          {templates.length === 0 && (
            <button
              type="button"
              onClick={onCreateTemplate}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Tạo mã công việc đầu tiên</span>
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/60 px-5 py-3 text-xs text-slate-500">
            <span>
              Tổng số:{' '}
              <strong className="font-semibold text-slate-900">
                {filteredTemplates.length}
              </strong>{' '}
              mã công việc
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3 whitespace-nowrap">Mã công việc (ID)</th>
                  <th className="py-3 px-3">Nội dung chi tiết</th>
                  <th className="py-3 px-3">Ghi chú</th>
                  <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTemplates.map((tpl) => (
                  <tr key={tpl.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 pl-5 pr-3 align-top whitespace-nowrap">
                      <span className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700">
                        {tpl.code}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 align-top min-w-[260px] max-w-[440px]">
                      <div className="font-medium text-slate-900 leading-snug">
                        {tpl.title}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 align-top min-w-[200px] max-w-[380px] text-xs text-slate-600 leading-relaxed">
                      {tpl.notes || <span className="text-slate-400">—</span>}
                    </td>

                    <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap">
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
        </div>
      )}
    </div>
  );
};
