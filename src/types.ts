export type Priority = 'Cao' | 'Trung bình' | 'Thấp';

export type TaskStatus = 'Cần làm' | 'Đang thực hiện' | 'Chờ duyệt' | 'Hoàn thành';

export interface Member {
  id: string;
  name: string;
  role: string;
  email: string;
  color: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  managerId: string;
}

export interface Task {
  id: string;
  title: string;
  projectId: string;
  assigneeId: string;
  priority: Priority;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD
  notes: string;
}

export interface WorkspaceData {
  members: Member[];
  projects: Project[];
  tasks: Task[];
}

export type NavSection = 'overview' | 'tasks' | 'projects' | 'team';

export type TaskViewMode = 'kanban' | 'matrix';

export type MatrixGroupBy = 'project' | 'assignee' | 'none';
