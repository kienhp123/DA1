import React, { useMemo, useState } from 'react';
import { Mail, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Member, Project, Task } from '../types';
import { isTaskOverdue } from '../utils/formatters';
import { Avatar } from './Avatar';

interface TeamViewProps {
  members: Member[];
  projects: Project[];
  tasks: Task[];
  canManageTeam?: boolean;
  onAddMember: () => void;
  onEditMember: (member: Member) => void;
  onDeleteMember: (member: Member) => void;
  onViewMemberTasks: (memberId: string) => void;
}

export const TeamView: React.FC<TeamViewProps> = ({
  members,
  projects,
  tasks,
  canManageTeam = true,
  onAddMember,
  onEditMember,
  onDeleteMember,
  onViewMemberTasks,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
    );
  }, [members, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý nhân sự
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Danh sách thành viên tham gia dự án và khối lượng công việc đang đảm nhiệm.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên, chức vụ, email..."
              className="h-9 w-full sm:w-64 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>
          {canManageTeam && (
            <button
              type="button"
              onClick={onAddMember}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm mới</span>
            </button>
          )}
        </div>
      </div>

      {filteredMembers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-700">
            {members.length === 0
              ? 'Chưa có nhân sự nào trong danh sách.'
              : 'Không tìm thấy nhân sự phù hợp với từ khóa.'}
          </p>
          {members.length === 0 && canManageTeam && (
            <button
              type="button"
              onClick={onAddMember}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm nhân sự đầu tiên</span>
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3">Thành viên</th>
                  <th className="py-3 px-3">Chức vụ / Vai trò</th>
                  <th className="py-3 px-3">Email</th>
                  <th className="py-3 px-3 text-right tabular-nums">Dự án quản lý</th>
                  <th className="py-3 px-3 text-right tabular-nums">Đang xử lý</th>
                  <th className="py-3 px-3 text-right tabular-nums">Hoàn thành</th>
                  <th className="py-3 px-3 text-right tabular-nums">Quá hạn</th>
                  <th className="py-3 pl-3 pr-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredMembers.map((member) => {
                  const memberTasks = tasks.filter((t) => t.assigneeId === member.id);
                  const activeCount = memberTasks.filter(
                    (t) => t.status !== 'Hoàn thành'
                  ).length;
                  const completedCount = memberTasks.filter(
                    (t) => t.status === 'Hoàn thành'
                  ).length;
                  const overdueCount = memberTasks.filter((t) =>
                    isTaskOverdue(t)
                  ).length;
                  const managedProjects = projects.filter(
                    (p) => p.managerId === member.id
                  ).length;

                  return (
                    <tr key={member.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-3 whitespace-nowrap">
                          <Avatar name={member.name} color={member.color} size="md" />
                          <span className="font-semibold text-slate-900">
                            {member.name}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {member.role}
                      </td>

                      <td className="py-3.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        <a
                          href={`mailto:${member.email}`}
                          className="inline-flex items-center gap-1.5 hover:text-blue-600"
                        >
                          <Mail className="h-3.5 w-3.5 text-slate-400" />
                          <span>{member.email}</span>
                        </a>
                      </td>

                      <td className="py-3.5 px-3 text-right text-xs text-slate-700 tabular-nums">
                        {managedProjects}
                      </td>

                      <td className="py-3.5 px-3 text-right font-medium text-blue-700 tabular-nums">
                        {activeCount}
                      </td>

                      <td className="py-3.5 px-3 text-right text-emerald-700 tabular-nums">
                        {completedCount}
                      </td>

                      <td className="py-3.5 px-3 text-right tabular-nums">
                        {overdueCount > 0 ? (
                          <span className="font-semibold text-rose-700">
                            {overdueCount}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>

                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onViewMemberTasks(member.id)}
                            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            Xem việc
                          </button>
                          {canManageTeam && (
                            <>
                              <button
                                type="button"
                                onClick={() => onEditMember(member)}
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                                title="Chỉnh sửa nhân sự"
                                aria-label={`Chỉnh sửa ${member.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteMember(member)}
                                className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                                title="Xóa nhân sự"
                                aria-label={`Xóa ${member.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
