import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { SAMPLE_DATA, SAMPLE_TASK_CATALOG } from '../sampleData';
import {
  AuthUser,
  Member,
  Project,
  Task,
  TaskStatus,
  TaskTemplate,
  UserRole,
  WorkspaceData,
} from '../types';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { generateId, inferLogicalTaskCode } from '../utils/formatters';

function trimStr(val: string, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

/* -------------------------------------------------------------------------- */
/*                          User Profile & RBAC Helpers                       */
/* -------------------------------------------------------------------------- */

export async function getOrBootstrapUserProfile(params: {
  uid: string;
  email: string;
  displayName?: string | null;
}): Promise<AuthUser | null> {
  const path = `users/${params.uid}`;
  try {
    const ref = doc(db, 'users', params.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        id: snap.id,
        name: String(data.name || ''),
        email: String(data.email || ''),
        role: (data.role as UserRole) || 'viewer',
        active: Boolean(data.active),
        createdAt:
          typeof data.createdAt?.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString(),
      };
    }

    const normalizedEmail = trimStr(params.email, 160).toLowerCase();
    if (!normalizedEmail) {
      return null;
    }

    const isInitialAdmin =
      normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
    const role: UserRole = isInitialAdmin ? 'admin' : 'viewer';
    const fallbackName =
      normalizedEmail.split('@')[0] ||
      (isInitialAdmin ? 'Quản trị viên Hoàng Gia' : 'Thành viên');
    const name = trimStr(params.displayName || fallbackName, 120);

    await setDoc(ref, {
      uid: params.uid,
      name,
      email: normalizedEmail,
      role,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: params.uid,
      name,
      email: normalizedEmail,
      role,
      active: true,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeUsers(
  onData: (users: AuthUser[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'users';
  const q = query(collection(db, path), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AuthUser[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          email: String(data.email || ''),
          role: (data.role as UserRole) || 'viewer',
          active: Boolean(data.active),
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString(),
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
        else throw e;
      }
    }
  );
}

export async function createUserProfileDoc(params: {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
}): Promise<void> {
  const path = `users/${params.uid}`;
  try {
    await setDoc(doc(db, 'users', params.uid), {
      uid: params.uid,
      name: trimStr(params.name, 120),
      email: trimStr(params.email.toLowerCase(), 160),
      role: params.role,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfileDoc(
  uid: string,
  updates: { name: string; role: UserRole; active: boolean }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      name: trimStr(updates.name, 120),
      role: updates.role,
      active: updates.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserProfileDoc(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* -------------------------------------------------------------------------- */
/*                     Real-Time Workspace Subscriptions                      */
/* -------------------------------------------------------------------------- */

export function subscribeMembers(
  onData: (members: Member[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'members';
  const q = query(collection(db, path), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Member[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          role: String(data.role || ''),
          email: String(data.email || ''),
          color: String(data.color || '#1E40AF'),
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
        else throw e;
      }
    }
  );
}

export function subscribeProjects(
  onData: (projects: Project[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'projects';
  const q = query(collection(db, path), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Project[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          description: String(data.description || ''),
          startDate: String(data.startDate || ''),
          endDate: String(data.endDate || ''),
          managerId: String(data.managerId || ''),
          createdBy: data.createdBy ? String(data.createdBy) : undefined,
          createdByName: data.createdByName
            ? String(data.createdByName)
            : undefined,
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : undefined,
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
        else throw e;
      }
    }
  );
}

export function subscribeTasks(
  onData: (tasks: Task[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'tasks';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Task[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          taskCode: data.taskCode ? String(data.taskCode) : undefined,
          title: String(data.title || ''),
          projectId: String(data.projectId || ''),
          assigneeId: String(data.assigneeId || ''),
          priority: data.priority || 'Trung bình',
          status: data.status || 'Cần làm',
          dueDate: String(data.dueDate || ''),
          notes: String(data.notes || ''),
          createdBy: data.createdBy ? String(data.createdBy) : undefined,
          createdByName: data.createdByName
            ? String(data.createdByName)
            : undefined,
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : undefined,
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
        else throw e;
      }
    }
  );
}

/* -------------------------------------------------------------------------- */
/*                       Seeding, Import & Reset Helpers                      */
/* -------------------------------------------------------------------------- */

export async function seedSampleDataIfEmpty(
  uid: string,
  createdByName?: string
): Promise<boolean> {
  try {
    const [projSnap, memSnap] = await Promise.all([
      getDocs(collection(db, 'projects')),
      getDocs(collection(db, 'members')),
    ]);

    if (!projSnap.empty || !memSnap.empty) {
      return false;
    }

    await writeWorkspaceToFirestore(uid, SAMPLE_DATA, false, createdByName);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'projects');
  }
}

export async function writeWorkspaceToFirestore(
  uid: string,
  data: WorkspaceData,
  clearExisting = true,
  createdByName?: string
): Promise<void> {
  try {
    if (clearExisting) {
      const [existingTasks, existingProjects, existingMembers] =
        await Promise.all([
          getDocs(collection(db, 'tasks')),
          getDocs(collection(db, 'projects')),
          getDocs(collection(db, 'members')),
        ]);

      const deleteBatch = writeBatch(db);
      existingTasks.docs.forEach((d) => deleteBatch.delete(d.ref));
      existingProjects.docs.forEach((d) => deleteBatch.delete(d.ref));
      existingMembers.docs.forEach((d) => deleteBatch.delete(d.ref));
      await deleteBatch.commit();
    }

    const cleanActorName = trimStr(createdByName || '', 120);

    // Batch 1: Members & Projects MUST commit before Tasks so rules' exists(project) check passes
    const batch1 = writeBatch(db);
    data.members.forEach((m) => {
      batch1.set(doc(db, 'members', m.id), {
        name: trimStr(m.name, 120),
        role: trimStr(m.role, 120),
        email: trimStr(m.email, 160),
        color: /^#[0-9a-fA-F]{6}$/.test(m.color) ? m.color : '#1E40AF',
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    data.projects.forEach((p) => {
      batch1.set(doc(db, 'projects', p.id), {
        name: trimStr(p.name, 200),
        description: trimStr(p.description, 1500),
        startDate: trimStr(p.startDate, 20),
        endDate: trimStr(p.endDate, 20),
        managerId: trimStr(p.managerId, 80),
        createdBy: uid,
        ...(cleanActorName ? { createdByName: cleanActorName } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch1.commit();

    // Batch 2: Tasks referencing committed projects
    const projectIds = new Set(data.projects.map((p) => p.id));
    const usedCodes = new Set<string>();
    data.tasks.forEach((t) => {
      if (t.taskCode) usedCodes.add(t.taskCode.trim().toUpperCase());
    });
    const batch2 = writeBatch(db);
    data.tasks
      .filter((t) => projectIds.has(t.projectId))
      .forEach((t) => {
        const cleanCode = t.taskCode
          ? trimStr(t.taskCode, 40).toUpperCase()
          : inferLogicalTaskCode(t.title, usedCodes);
        batch2.set(doc(db, 'tasks', t.id), {
          taskCode: cleanCode,
          title: trimStr(t.title, 240),
          projectId: trimStr(t.projectId, 128),
          assigneeId: trimStr(t.assigneeId, 128),
          priority: t.priority,
          status: t.status,
          dueDate: trimStr(t.dueDate, 20),
          notes: trimStr(t.notes, 2000),
          createdBy: uid,
          ...(cleanActorName ? { createdByName: cleanActorName } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'workspace');
  }
}

/* -------------------------------------------------------------------------- */
/*                                CRUD Operations                             */
/* -------------------------------------------------------------------------- */

export async function createTaskDoc(
  uid: string,
  payload: Omit<Task, 'id'>,
  createdByName?: string
): Promise<string> {
  const id = generateId('task');
  const path = `tasks/${id}`;
  const cleanActorName = trimStr(createdByName || '', 120);
  const cleanCode = trimStr(payload.taskCode || '', 40).toUpperCase();
  try {
    await setDoc(doc(db, 'tasks', id), {
      ...(cleanCode ? { taskCode: cleanCode } : {}),
      title: trimStr(payload.title, 240),
      projectId: trimStr(payload.projectId, 128),
      assigneeId: trimStr(payload.assigneeId, 128),
      priority: payload.priority,
      status: payload.status,
      dueDate: trimStr(payload.dueDate, 20),
      notes: trimStr(payload.notes, 2000),
      createdBy: uid,
      ...(cleanActorName ? { createdByName: cleanActorName } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaskDoc(
  taskId: string,
  payload: Omit<Task, 'id'>
): Promise<void> {
  const path = `tasks/${taskId}`;
  const cleanCode = trimStr(payload.taskCode || '', 40).toUpperCase();
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      taskCode: cleanCode,
      title: trimStr(payload.title, 240),
      projectId: trimStr(payload.projectId, 128),
      assigneeId: trimStr(payload.assigneeId, 128),
      priority: payload.priority,
      status: payload.status,
      dueDate: trimStr(payload.dueDate, 20),
      notes: trimStr(payload.notes, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskStatusDoc(
  taskId: string,
  status: TaskStatus
): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaskDoc(taskId: string): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createProjectDoc(
  uid: string,
  payload: Omit<Project, 'id'>,
  createdByName?: string
): Promise<string> {
  const id = generateId('proj');
  const path = `projects/${id}`;
  const cleanActorName = trimStr(createdByName || '', 120);
  try {
    await setDoc(doc(db, 'projects', id), {
      name: trimStr(payload.name, 200),
      description: trimStr(payload.description, 1500),
      startDate: trimStr(payload.startDate, 20),
      endDate: trimStr(payload.endDate, 20),
      managerId: trimStr(payload.managerId, 80),
      createdBy: uid,
      ...(cleanActorName ? { createdByName: cleanActorName } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProjectDoc(
  projectId: string,
  payload: Omit<Project, 'id'>
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      name: trimStr(payload.name, 200),
      description: trimStr(payload.description, 1500),
      startDate: trimStr(payload.startDate, 20),
      endDate: trimStr(payload.endDate, 20),
      managerId: trimStr(payload.managerId, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectAndTasksDoc(
  projectId: string,
  projectTaskIds: string[]
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const batch = writeBatch(db);
    projectTaskIds.forEach((tid) => batch.delete(doc(db, 'tasks', tid)));
    batch.delete(doc(db, 'projects', projectId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createMemberDoc(
  uid: string,
  payload: Omit<Member, 'id'>
): Promise<string> {
  const id = generateId('mem');
  const path = `members/${id}`;
  try {
    await setDoc(doc(db, 'members', id), {
      name: trimStr(payload.name, 120),
      role: trimStr(payload.role, 120),
      email: trimStr(payload.email, 160),
      color: /^#[0-9a-fA-F]{6}$/.test(payload.color) ? payload.color : '#1E40AF',
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMemberDoc(
  memberId: string,
  payload: Omit<Member, 'id'>
): Promise<void> {
  const path = `members/${memberId}`;
  try {
    await updateDoc(doc(db, 'members', memberId), {
      name: trimStr(payload.name, 120),
      role: trimStr(payload.role, 120),
      email: trimStr(payload.email, 160),
      color: /^#[0-9a-fA-F]{6}$/.test(payload.color) ? payload.color : '#1E40AF',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMemberDoc(memberId: string): Promise<void> {
  const path = `members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'members', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* -------------------------------------------------------------------------- */
/*                      User Activity Notification Watermark                  */
/* -------------------------------------------------------------------------- */

export async function getNotificationLastSeenAt(
  uid: string
): Promise<string | null> {
  const path = `users/${uid}/preferences/notifications`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'preferences', 'notifications'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return typeof data.lastSeenAt?.toDate === 'function'
      ? data.lastSeenAt.toDate().toISOString()
      : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function markNotificationsSeen(uid: string): Promise<string> {
  const path = `users/${uid}/preferences/notifications`;
  try {
    await setDoc(doc(db, 'users', uid, 'preferences', 'notifications'), {
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return new Date().toISOString();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* -------------------------------------------------------------------------- */
/*                         Admin Task Catalog & Backfill                      */
/* -------------------------------------------------------------------------- */

export function subscribeTaskCatalog(
  onData: (templates: TaskTemplate[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'taskCatalog';
  const q = query(collection(db, path), orderBy('code', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: TaskTemplate[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          code: String(data.code || ''),
          title: String(data.title || ''),
          notes: String(data.notes || ''),
          createdAt:
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : undefined,
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
        else throw e;
      }
    }
  );
}

export async function createTaskTemplateDoc(
  uid: string,
  payload: Omit<TaskTemplate, 'id' | 'createdAt'>
): Promise<string> {
  const id = generateId('tpl');
  const path = `taskCatalog/${id}`;
  try {
    await setDoc(doc(db, 'taskCatalog', id), {
      code: trimStr(payload.code, 40).toUpperCase(),
      title: trimStr(payload.title, 240),
      notes: trimStr(payload.notes, 2000),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaskTemplateDoc(
  templateId: string,
  payload: Omit<TaskTemplate, 'id' | 'createdAt'>
): Promise<void> {
  const path = `taskCatalog/${templateId}`;
  try {
    await updateDoc(doc(db, 'taskCatalog', templateId), {
      code: trimStr(payload.code, 40).toUpperCase(),
      title: trimStr(payload.title, 240),
      notes: trimStr(payload.notes, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaskTemplateDoc(templateId: string): Promise<void> {
  const path = `taskCatalog/${templateId}`;
  try {
    await deleteDoc(doc(db, 'taskCatalog', templateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncCatalogAndTaskCodes(
  uid: string,
  currentTasks: Task[]
): Promise<{ updatedTasks: number; seededCatalog: number }> {
  try {
    const catalogSnap = await getDocs(collection(db, 'taskCatalog'));
    const existingCatalog = catalogSnap.docs.map((d) => ({
      id: d.id,
      code: String(d.data().code || '').toUpperCase(),
      title: String(d.data().title || ''),
    }));

    const usedCodes = new Set<string>();
    existingCatalog.forEach((c) => {
      if (c.code) usedCodes.add(c.code);
    });
    currentTasks.forEach((t) => {
      if (t.taskCode) usedCodes.add(t.taskCode.trim().toUpperCase());
    });

    const catalogByTitle = new Map<string, string>();
    existingCatalog.forEach((c) => {
      catalogByTitle.set(c.title.trim().toLowerCase(), c.code);
    });

    const batch = writeBatch(db);
    let updatedTasks = 0;
    let seededCatalog = 0;

    // 1. Assign logical IDs to existing tasks missing taskCode
    const resolvedTaskCodes = new Map<string, string>();
    currentTasks.forEach((t) => {
      const currentCode = (t.taskCode || '').trim().toUpperCase();
      if (currentCode) {
        resolvedTaskCodes.set(t.id, currentCode);
        return;
      }
      const matchedCatalogCode = catalogByTitle.get(t.title.trim().toLowerCase());
      const nextCode =
        matchedCatalogCode || inferLogicalTaskCode(t.title, usedCodes);
      resolvedTaskCodes.set(t.id, nextCode);
      batch.update(doc(db, 'tasks', t.id), {
        taskCode: nextCode,
        updatedAt: serverTimestamp(),
      });
      updatedTasks += 1;
    });

    // 2. If catalog is empty, populate it from current tasks (or sample catalog)
    if (catalogSnap.empty) {
      const entries =
        currentTasks.length > 0
          ? currentTasks.map((t) => ({
              code: resolvedTaskCodes.get(t.id) || 'TK-CV-01',
              title: t.title,
              notes: t.notes || '',
            }))
          : SAMPLE_TASK_CATALOG;

      const seenCatalogCodes = new Set<string>();
      entries.forEach((entry, idx) => {
        const cleanCode = trimStr(entry.code, 40).toUpperCase();
        if (!cleanCode || seenCatalogCodes.has(cleanCode)) return;
        seenCatalogCodes.add(cleanCode);
        const tplId = `tpl-${cleanCode.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}-${idx + 1}`;
        batch.set(doc(db, 'taskCatalog', tplId), {
          code: cleanCode,
          title: trimStr(entry.title, 240),
          notes: trimStr(entry.notes, 2000),
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        seededCatalog += 1;
      });
    }

    if (updatedTasks > 0 || seededCatalog > 0) {
      await batch.commit();
    }

    return { updatedTasks, seededCatalog };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'taskCatalog');
  }
}
