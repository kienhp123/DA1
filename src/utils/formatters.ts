import { Priority, Task, TaskStatus, WorkspaceData } from '../types';

export const TASK_STATUSES: TaskStatus[] = [
  'Cần làm',
  'Đang thực hiện',
  'Chờ duyệt',
  'Hoàn thành',
];

export const PRIORITIES: Priority[] = ['Cao', 'Trung bình', 'Thấp'];

export const MEMBER_COLORS = [
  '#1E40AF',
  '#0F766E',
  '#4338CA',
  '#B45309',
  '#334155',
  '#9F1239',
  '#0369A1',
  '#3F6212',
];

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function shiftMonthISO(monthIso: string, deltaMonths: number): string {
  const base = /^\d{4}-\d{2}$/.test(monthIso) ? monthIso : getCurrentMonthISO();
  const [yStr, mStr] = base.split('-');
  const date = new Date(Number(yStr), Number(mStr) - 1 + deltaMonths, 1);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthVN(monthIso: string): string {
  if (!monthIso || monthIso === 'all') return 'Tất cả các tháng';
  const parts = monthIso.split('-');
  if (parts.length !== 2) return monthIso;
  return `Tháng ${Number(parts[1])}/${parts[0]}`;
}

export function matchesMonthFilter(task: Task, monthFilter: string): boolean {
  if (!monthFilter || monthFilter === 'all') return true;
  if (!task.dueDate) return false;
  return task.dueDate.startsWith(monthFilter);
}

export function slugifyFilename(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'nhan-su';
}

export function formatDateVN(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function isTaskOverdue(task: Task, referenceDate = getTodayISO()): boolean {
  if (task.status === 'Hoàn thành') return false;
  if (!task.dueDate) return false;
  return task.dueDate < referenceDate;
}

export function isDueSoon(task: Task, referenceDate = getTodayISO()): boolean {
  if (task.status === 'Hoàn thành' || !task.dueDate) return false;
  if (task.dueDate < referenceDate) return false;
  const today = new Date(`${referenceDate}T00:00:00`);
  const due = new Date(`${task.dueDate}T00:00:00`);
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= 3;
}

export function calculateProjectProgress(projectId: string, tasks: Task[]): {
  total: number;
  completed: number;
  percentage: number;
} {
  const projectTasks = tasks.filter((t) => t.projectId === projectId);
  const total = projectTasks.length;
  if (total === 0) {
    return { total: 0, completed: 0, percentage: 0 };
  }
  const completed = projectTasks.filter((t) => t.status === 'Hoàn thành').length;
  const percentage = Math.round((completed / total) * 100);
  return { total, completed, percentage };
}

export function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'NV';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const first = parts[0][0] || '';
  const last = parts[parts.length - 1][0] || '';
  return `${first}${last}`.toUpperCase();
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function validateWorkspaceImport(raw: unknown): {
  valid: boolean;
  data?: WorkspaceData;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Tệp JSON không đúng định dạng đối tượng dữ liệu.' };
  }

  const candidate = raw as Partial<WorkspaceData>;
  if (
    !Array.isArray(candidate.members) ||
    !Array.isArray(candidate.projects) ||
    !Array.isArray(candidate.tasks)
  ) {
    return {
      valid: false,
      error: 'Tệp JSON phải chứa đầy đủ các mảng: members, projects và tasks.',
    };
  }

  const validMembers = candidate.members.every(
    (m) =>
      m &&
      typeof m.id === 'string' &&
      typeof m.name === 'string' &&
      typeof m.role === 'string' &&
      typeof m.email === 'string'
  );

  const validProjects = candidate.projects.every(
    (p) =>
      p &&
      typeof p.id === 'string' &&
      typeof p.name === 'string' &&
      typeof p.startDate === 'string' &&
      typeof p.endDate === 'string'
  );

  const validTasks = candidate.tasks.every(
    (t) =>
      t &&
      typeof t.id === 'string' &&
      typeof t.title === 'string' &&
      typeof t.projectId === 'string' &&
      TASK_STATUSES.includes(t.status) &&
      PRIORITIES.includes(t.priority)
  );

  if (!validMembers || !validProjects || !validTasks) {
    return {
      valid: false,
      error: 'Một số bản ghi trong tệp JSON thiếu trường bắt buộc hoặc có trạng thái không hợp lệ.',
    };
  }

  return {
    valid: true,
    data: {
      members: candidate.members.map((m, idx) => ({
        ...m,
        color: m.color || MEMBER_COLORS[idx % MEMBER_COLORS.length],
      })),
      projects: candidate.projects.map((p) => ({
        ...p,
        description: p.description || '',
        managerId: p.managerId || '',
      })),
      tasks: candidate.tasks.map((t) => ({
        ...t,
        assigneeId: t.assigneeId || '',
        dueDate: t.dueDate || '',
        notes: t.notes || '',
      })),
    },
  };
}
