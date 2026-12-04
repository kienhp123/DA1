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
import { SAMPLE_DATA } from '../sampleData';
import {
  AuthUser,
  Member,
  Project,
  Task,
  TaskStatus,
  UserRole,
  WorkspaceData,
} from '../types';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { generateId } from '../utils/formatters';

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
          title: String(data.title || ''),
          projectId: String(data.projectId || ''),
          assigneeId: String(data.assigneeId || ''),
          priority: data.priority || 'Trung bình',
          status: data.status || 'Cần làm',
          dueDate: String(data.dueDate || ''),
          notes: String(data.notes || ''),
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

export async function seedSampleDataIfEmpty(uid: string): Promise<boolean> {
  try {
    const [projSnap, memSnap] = await Promise.all([
      getDocs(collection(db, 'projects')),
      getDocs(collection(db, 'members')),
    ]);

    if (!projSnap.empty || !memSnap.empty) {
      return false;
    }

    await writeWorkspaceToFirestore(uid, SAMPLE_DATA, false);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'projects');
  }
}

export async function writeWorkspaceToFirestore(
  uid: string,
  data: WorkspaceData,
  clearExisting = true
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
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch1.commit();

    // Batch 2: Tasks referencing committed projects
    const projectIds = new Set(data.projects.map((p) => p.id));
    const batch2 = writeBatch(db);
    data.tasks
      .filter((t) => projectIds.has(t.projectId))
      .forEach((t) => {
        batch2.set(doc(db, 'tasks', t.id), {
          title: trimStr(t.title, 240),
          projectId: trimStr(t.projectId, 128),
          assigneeId: trimStr(t.assigneeId, 128),
          priority: t.priority,
          status: t.status,
          dueDate: trimStr(t.dueDate, 20),
          notes: trimStr(t.notes, 2000),
          createdBy: uid,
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
  payload: Omit<Task, 'id'>
): Promise<string> {
  const id = generateId('task');
  const path = `tasks/${id}`;
  try {
    await setDoc(doc(db, 'tasks', id), {
      title: trimStr(payload.title, 240),
      projectId: trimStr(payload.projectId, 128),
      assigneeId: trimStr(payload.assigneeId, 128),
      priority: payload.priority,
      status: payload.status,
      dueDate: trimStr(payload.dueDate, 20),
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

export async function updateTaskDoc(
  taskId: string,
  payload: Omit<Task, 'id'>
): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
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
  payload: Omit<Project, 'id'>
): Promise<string> {
  const id = generateId('proj');
  const path = `projects/${id}`;
  try {
    await setDoc(doc(db, 'projects', id), {
      name: trimStr(payload.name, 200),
      description: trimStr(payload.description, 1500),
      startDate: trimStr(payload.startDate, 20),
      endDate: trimStr(payload.endDate, 20),
      managerId: trimStr(payload.managerId, 80),
      createdBy: uid,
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
