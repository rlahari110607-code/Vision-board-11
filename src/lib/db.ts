import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import type {
  ActivityEntry,
  ActivityType,
  AppNotification,
  BoardElement,
  Goal,
  GoalCategory,
  GoalPriority,
  GoalStatus,
  LanguageCode,
  Milestone,
  NotificationChannel,
  NotificationKind,
  QuoteEntry,
  QuoteKind,
  Reminder,
  ReminderFrequency,
  ThemeMode,
  UserProfile,
  VisionBoard,
} from '../types';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import { clamp, computeNextRunIso, formatIsoDate, isSafeImageUrl, makeSafeDocId, sanitizeText } from './validation';

// ---------------------------------------------------------------------------
// Activity & Notification helpers
// ---------------------------------------------------------------------------

export async function logActivity(
  ownerId: string,
  activityType: ActivityType,
  description: string,
): Promise<void> {
  const id = makeSafeDocId('act');
  const path = `activities/${id}`;
  try {
    await setDoc(doc(db, 'activities', id), {
      ownerId,
      activityType,
      description: sanitizeText(description, 300) || activityType,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Activity log skipped:', error);
  }
}

export async function createNotification(
  ownerId: string,
  payload: {
    id?: string;
    title: string;
    message: string;
    type: NotificationKind;
    relatedId?: string;
    dedupeKey?: string;
  },
): Promise<void> {
  const id = payload.id ? payload.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) : makeSafeDocId('ntf');
  const path = `notifications/${id}`;
  try {
    const data: Record<string, unknown> = {
      ownerId,
      title: sanitizeText(payload.title, 160),
      message: sanitizeText(payload.message, 600),
      type: payload.type,
      isRead: false,
      createdAt: serverTimestamp(),
    };
    if (payload.relatedId) data.relatedId = payload.relatedId.slice(0, 128);
    if (payload.dedupeKey) data.dedupeKey = payload.dedupeKey.slice(0, 160);
    await setDoc(doc(db, 'notifications', id), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// User Profiles
// ---------------------------------------------------------------------------

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

const inFlightProfiles = new Map<string, Promise<UserProfile>>();

export async function ensureUserProfile(input: {
  uid: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  preferredLanguage?: LanguageCode;
  theme?: ThemeMode;
}): Promise<UserProfile> {
  const inflight = inFlightProfiles.get(input.uid);
  if (inflight) return inflight;

  const task = (async (): Promise<UserProfile> => {
    const existing = await getUserProfile(input.uid);
    if (existing) return existing;

    const path = `users/${input.uid}`;
    const data: Record<string, unknown> = {
      uid: input.uid,
      fullName: sanitizeText(input.fullName || 'Dreamer', 120),
      email: sanitizeText(input.email, 200),
      preferredLanguage: input.preferredLanguage ?? 'en',
      theme: input.theme ?? 'light',
      browserPushEnabled: true,
      emailRemindersEnabled: false,
      dailyCheckInEnabled: true,
      deadlineAlertsEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.avatarUrl && isSafeImageUrl(input.avatarUrl)) {
      data.avatarUrl = input.avatarUrl.slice(0, 500);
    }
    try {
      await setDoc(doc(db, 'users', input.uid), data);
      const created = await getUserProfile(input.uid);
      return (
        created ?? {
          uid: input.uid,
          fullName: data.fullName as string,
          email: data.email as string,
          preferredLanguage: data.preferredLanguage as LanguageCode,
          theme: data.theme as ThemeMode,
        }
      );
    } catch (error) {
      // If a concurrent login already created the profile doc, return it instead of failing
      try {
        const afterRace = await getUserProfile(input.uid);
        if (afterRace) return afterRace;
      } catch {
        // Fall through to structured error handler
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  })();

  inFlightProfiles.set(input.uid, task);
  try {
    return await task;
  } finally {
    inFlightProfiles.delete(input.uid);
  }
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<
    Pick<
      UserProfile,
      | 'fullName'
      | 'email'
      | 'preferredLanguage'
      | 'theme'
      | 'avatarUrl'
      | 'browserPushEnabled'
      | 'emailRemindersEnabled'
      | 'dailyCheckInEnabled'
      | 'deadlineAlertsEnabled'
    >
  >,
): Promise<void> {
  const path = `users/${uid}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.fullName !== undefined) clean.fullName = sanitizeText(patch.fullName, 120) || 'Dreamer';
  if (patch.email !== undefined) clean.email = sanitizeText(patch.email, 200);
  if (patch.preferredLanguage !== undefined) clean.preferredLanguage = patch.preferredLanguage;
  if (patch.theme !== undefined) clean.theme = patch.theme;
  if (patch.avatarUrl !== undefined && isSafeImageUrl(patch.avatarUrl)) {
    clean.avatarUrl = patch.avatarUrl.slice(0, 500);
  }
  if (patch.browserPushEnabled !== undefined) clean.browserPushEnabled = patch.browserPushEnabled;
  if (patch.emailRemindersEnabled !== undefined) clean.emailRemindersEnabled = patch.emailRemindersEnabled;
  if (patch.dailyCheckInEnabled !== undefined) clean.dailyCheckInEnabled = patch.dailyCheckInEnabled;
  if (patch.deadlineAlertsEnabled !== undefined) clean.deadlineAlertsEnabled = patch.deadlineAlertsEnabled;

  try {
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Image Upload (Firebase Storage)
// ---------------------------------------------------------------------------

export async function uploadUserImage(uid: string, file: File): Promise<string> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, WebP, or GIF image.');
  }
  const maxBytes = 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('Image size must be 5 MB or smaller.');
  }
  const safeExt = file.type.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'jpg';
  const fileName = `${makeSafeDocId('img')}.${safeExt}`;
  const storageRef = ref(storage, `users/${uid}/uploads/${fileName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

// ---------------------------------------------------------------------------
// Vision Boards & Elements
// ---------------------------------------------------------------------------

export async function listBoards(uid: string): Promise<VisionBoard[]> {
  const path = 'boards';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisionBoard, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getBoard(boardId: string): Promise<VisionBoard | null> {
  const path = `boards/${boardId}`;
  try {
    const snap = await getDoc(doc(db, 'boards', boardId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<VisionBoard, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listBoardElements(
  boardId: string,
  ownerId: string | null,
  isPublicRead = false,
): Promise<BoardElement[]> {
  const path = `boards/${boardId}/elements`;
  try {
    const q = isPublicRead || !ownerId
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('ownerId', '==', ownerId), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BoardElement, 'id'>) }));
    return items.sort((a, b) => a.zIndex - b.zIndex);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface NewElementDraft {
  id?: string;
  elementType: BoardElement['elementType'];
  content: string;
  imageUrl?: string;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  rotation?: number;
  zIndex: number;
  fontFamily?: string;
  fontSize?: number;
  textColor?: string;
  bgColor?: string;
  borderRadius?: number;
  opacity?: number;
  linkedGoalId?: string;
}

export async function createBoardWithElements(
  ownerId: string,
  boardInput: {
    title: string;
    description?: string;
    templateId?: string;
    background: string;
    previewAccent?: string;
    canvasWidth?: number;
    canvasHeight?: number;
  },
  initialElements: NewElementDraft[] = [],
): Promise<string> {
  const boardId = makeSafeDocId('brd');
  const path = `boards/${boardId}`;
  const safeElements = initialElements.slice(0, 100);
  try {
    const boardData: Record<string, unknown> = {
      ownerId,
      title: sanitizeText(boardInput.title, 120) || 'Untitled Vision Board',
      background: sanitizeText(boardInput.background, 200) || '#FFF9F0',
      isPublic: false,
      canvasWidth: clamp(boardInput.canvasWidth ?? 1120, 400, 2400),
      canvasHeight: clamp(boardInput.canvasHeight ?? 680, 300, 1800),
      elementsCount: safeElements.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (boardInput.description) boardData.description = sanitizeText(boardInput.description, 600);
    if (boardInput.templateId) boardData.templateId = sanitizeText(boardInput.templateId, 80);
    if (boardInput.previewAccent) boardData.previewAccent = sanitizeText(boardInput.previewAccent, 40);

    await setDoc(doc(db, 'boards', boardId), boardData);

    if (safeElements.length > 0) {
      const batch = writeBatch(db);
      safeElements.forEach((el, idx) => {
        const elId = el.id || makeSafeDocId('el');
        const elData: Record<string, unknown> = {
          boardId,
          ownerId,
          elementType: el.elementType,
          content: sanitizeText(el.content, 2000),
          positionX: clamp(Math.round(el.positionX), -500, 3000),
          positionY: clamp(Math.round(el.positionY), -500, 2500),
          width: clamp(Math.round(el.width), 40, 1600),
          height: clamp(Math.round(el.height), 32, 1400),
          rotation: clamp(Math.round(el.rotation ?? 0), -180, 180),
          zIndex: clamp(el.zIndex ?? idx, 0, 500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (el.imageUrl && isSafeImageUrl(el.imageUrl)) elData.imageUrl = el.imageUrl.slice(0, 1000);
        if (el.fontFamily) elData.fontFamily = el.fontFamily.slice(0, 80);
        if (el.fontSize !== undefined) elData.fontSize = clamp(el.fontSize, 10, 96);
        if (el.textColor) elData.textColor = el.textColor.slice(0, 40);
        if (el.bgColor) elData.bgColor = el.bgColor.slice(0, 80);
        if (el.borderRadius !== undefined) elData.borderRadius = clamp(el.borderRadius, 0, 120);
        if (el.opacity !== undefined) elData.opacity = clamp(el.opacity, 0.1, 1);
        if (el.linkedGoalId) elData.linkedGoalId = el.linkedGoalId.slice(0, 128);
        batch.set(doc(db, 'boards', boardId, 'elements', elId), elData);
      });
      await batch.commit();
    }

    await logActivity(
      ownerId,
      boardInput.templateId ? 'template_applied' : 'board_created',
      `Created vision board "${boardData.title}"`,
    );
    return boardId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateBoardMeta(
  boardId: string,
  patch: Partial<Pick<VisionBoard, 'title' | 'description' | 'background' | 'isPublic' | 'elementsCount' | 'previewAccent'>>,
): Promise<void> {
  const path = `boards/${boardId}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) clean.title = sanitizeText(patch.title, 120) || 'Untitled Vision Board';
  if (patch.description !== undefined) clean.description = sanitizeText(patch.description, 600);
  if (patch.background !== undefined) clean.background = sanitizeText(patch.background, 200);
  if (patch.isPublic !== undefined) clean.isPublic = Boolean(patch.isPublic);
  if (patch.elementsCount !== undefined) clean.elementsCount = clamp(patch.elementsCount, 0, 100);
  if (patch.previewAccent !== undefined) clean.previewAccent = sanitizeText(patch.previewAccent, 40);

  try {
    await updateDoc(doc(db, 'boards', boardId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncBoardElements(
  boardId: string,
  ownerId: string,
  nextElements: BoardElement[],
  previousIds: string[],
  metaPatch?: { title?: string; background?: string },
): Promise<void> {
  const path = `boards/${boardId}/elements`;
  const capped = nextElements.slice(0, 100);
  const nextIds = new Set(capped.map((e) => e.id));
  const prevIdSet = new Set(previousIds);

  try {
    const batch = writeBatch(db);
    // Delete removed elements
    previousIds.forEach((oldId) => {
      if (!nextIds.has(oldId)) {
        batch.delete(doc(db, 'boards', boardId, 'elements', oldId));
      }
    });

    // Upsert current elements
    capped.forEach((el, idx) => {
      const refDoc = doc(db, 'boards', boardId, 'elements', el.id);
      if (prevIdSet.has(el.id)) {
        const updatePayload: Record<string, unknown> = {
          content: sanitizeText(el.content, 2000),
          positionX: clamp(Math.round(el.positionX), -500, 3000),
          positionY: clamp(Math.round(el.positionY), -500, 2500),
          width: clamp(Math.round(el.width), 40, 1600),
          height: clamp(Math.round(el.height), 32, 1400),
          rotation: clamp(Math.round(el.rotation ?? 0), -180, 180),
          zIndex: clamp(el.zIndex ?? idx, 0, 500),
          updatedAt: serverTimestamp(),
        };
        if (el.imageUrl && isSafeImageUrl(el.imageUrl)) updatePayload.imageUrl = el.imageUrl.slice(0, 1000);
        if (el.fontFamily !== undefined) updatePayload.fontFamily = el.fontFamily.slice(0, 80);
        if (el.fontSize !== undefined) updatePayload.fontSize = clamp(el.fontSize, 10, 96);
        if (el.textColor !== undefined) updatePayload.textColor = el.textColor.slice(0, 40);
        if (el.bgColor !== undefined) updatePayload.bgColor = el.bgColor.slice(0, 80);
        if (el.borderRadius !== undefined) updatePayload.borderRadius = clamp(el.borderRadius, 0, 120);
        if (el.opacity !== undefined) updatePayload.opacity = clamp(el.opacity, 0.1, 1);
        if (el.linkedGoalId !== undefined) updatePayload.linkedGoalId = el.linkedGoalId.slice(0, 128);
        batch.update(refDoc, updatePayload);
      } else {
        const createPayload: Record<string, unknown> = {
          boardId,
          ownerId,
          elementType: el.elementType,
          content: sanitizeText(el.content, 2000),
          positionX: clamp(Math.round(el.positionX), -500, 3000),
          positionY: clamp(Math.round(el.positionY), -500, 2500),
          width: clamp(Math.round(el.width), 40, 1600),
          height: clamp(Math.round(el.height), 32, 1400),
          rotation: clamp(Math.round(el.rotation ?? 0), -180, 180),
          zIndex: clamp(el.zIndex ?? idx, 0, 500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (el.imageUrl && isSafeImageUrl(el.imageUrl)) createPayload.imageUrl = el.imageUrl.slice(0, 1000);
        if (el.fontFamily) createPayload.fontFamily = el.fontFamily.slice(0, 80);
        if (el.fontSize !== undefined) createPayload.fontSize = clamp(el.fontSize, 10, 96);
        if (el.textColor) createPayload.textColor = el.textColor.slice(0, 40);
        if (el.bgColor) createPayload.bgColor = el.bgColor.slice(0, 80);
        if (el.borderRadius !== undefined) createPayload.borderRadius = clamp(el.borderRadius, 0, 120);
        if (el.opacity !== undefined) createPayload.opacity = clamp(el.opacity, 0.1, 1);
        if (el.linkedGoalId) createPayload.linkedGoalId = el.linkedGoalId.slice(0, 128);
        batch.set(refDoc, createPayload);
      }
    });

    const boardUpdate: Record<string, unknown> = {
      elementsCount: capped.length,
      updatedAt: serverTimestamp(),
    };
    if (metaPatch?.title !== undefined) boardUpdate.title = sanitizeText(metaPatch.title, 120) || 'Untitled Vision Board';
    if (metaPatch?.background !== undefined) boardUpdate.background = sanitizeText(metaPatch.background, 200);
    batch.update(doc(db, 'boards', boardId), boardUpdate);

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addElementToBoard(
  boardId: string,
  ownerId: string,
  element: NewElementDraft,
): Promise<string> {
  const elId = makeSafeDocId('el');
  const path = `boards/${boardId}/elements/${elId}`;
  try {
    const data: Record<string, unknown> = {
      boardId,
      ownerId,
      elementType: element.elementType,
      content: sanitizeText(element.content, 2000),
      positionX: clamp(Math.round(element.positionX), -500, 3000),
      positionY: clamp(Math.round(element.positionY), -500, 2500),
      width: clamp(Math.round(element.width), 40, 1600),
      height: clamp(Math.round(element.height), 32, 1400),
      rotation: clamp(Math.round(element.rotation ?? 0), -180, 180),
      zIndex: clamp(element.zIndex, 0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (element.imageUrl && isSafeImageUrl(element.imageUrl)) data.imageUrl = element.imageUrl.slice(0, 1000);
    if (element.fontFamily) data.fontFamily = element.fontFamily.slice(0, 80);
    if (element.fontSize !== undefined) data.fontSize = clamp(element.fontSize, 10, 96);
    if (element.textColor) data.textColor = element.textColor.slice(0, 40);
    if (element.bgColor) data.bgColor = element.bgColor.slice(0, 80);
    if (element.borderRadius !== undefined) data.borderRadius = clamp(element.borderRadius, 0, 120);
    if (element.opacity !== undefined) data.opacity = clamp(element.opacity, 0.1, 1);
    if (element.linkedGoalId) data.linkedGoalId = element.linkedGoalId.slice(0, 128);

    await setDoc(doc(db, 'boards', boardId, 'elements', elId), data);
    await updateDoc(doc(db, 'boards', boardId), { updatedAt: serverTimestamp() });
    return elId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteBoard(boardId: string, ownerId: string): Promise<void> {
  const path = `boards/${boardId}`;
  try {
    const els = await listBoardElements(boardId, ownerId, false);
    const batch = writeBatch(db);
    els.forEach((el) => batch.delete(doc(db, 'boards', boardId, 'elements', el.id)));
    batch.delete(doc(db, 'boards', boardId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Goals & Milestones
// ---------------------------------------------------------------------------

export async function listGoals(uid: string): Promise<Goal[]> {
  const path = 'goals';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Goal, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createGoal(
  ownerId: string,
  input: {
    title: string;
    description?: string;
    category: GoalCategory;
    priority: GoalPriority;
    status: GoalStatus;
    progress: number;
    startDate?: string;
    deadline?: string;
    imageUrl?: string;
    notes?: string;
    boardId?: string;
  },
): Promise<string> {
  const id = makeSafeDocId('goal');
  const path = `goals/${id}`;
  try {
    const data: Record<string, unknown> = {
      ownerId,
      title: sanitizeText(input.title, 140),
      category: input.category,
      priority: input.priority,
      status: input.status,
      progress: clamp(Math.round(input.progress), 0, 100),
      milestoneCount: 0,
      completedMilestones: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.description) data.description = sanitizeText(input.description, 1500);
    if (input.boardId) data.boardId = input.boardId.slice(0, 128);
    if (input.imageUrl && isSafeImageUrl(input.imageUrl)) data.imageUrl = input.imageUrl.slice(0, 1000);
    if (input.startDate) data.startDate = input.startDate.slice(0, 30);
    if (input.deadline) data.deadline = input.deadline.slice(0, 30);
    if (input.notes) data.notes = sanitizeText(input.notes, 2000);

    await setDoc(doc(db, 'goals', id), data);
    await logActivity(ownerId, 'goal_created', `Added goal "${data.title}"`);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateGoal(
  ownerId: string,
  goalId: string,
  patch: Partial<{
    title: string;
    description: string;
    category: GoalCategory;
    priority: GoalPriority;
    status: GoalStatus;
    progress: number;
    startDate: string;
    deadline: string;
    imageUrl: string;
    notes: string;
    boardId: string;
    milestoneCount: number;
    completedMilestones: number;
  }>,
  wasCompleted?: boolean,
): Promise<void> {
  const path = `goals/${goalId}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) clean.title = sanitizeText(patch.title, 140);
  if (patch.description !== undefined) clean.description = sanitizeText(patch.description, 1500);
  if (patch.category !== undefined) clean.category = patch.category;
  if (patch.priority !== undefined) clean.priority = patch.priority;
  if (patch.status !== undefined) clean.status = patch.status;
  if (patch.progress !== undefined) clean.progress = clamp(Math.round(patch.progress), 0, 100);
  if (patch.startDate !== undefined) clean.startDate = patch.startDate.slice(0, 30);
  if (patch.deadline !== undefined) clean.deadline = patch.deadline.slice(0, 30);
  if (patch.imageUrl !== undefined) {
    clean.imageUrl = isSafeImageUrl(patch.imageUrl) ? patch.imageUrl.slice(0, 1000) : '';
  }
  if (patch.notes !== undefined) clean.notes = sanitizeText(patch.notes, 2000);
  if (patch.boardId !== undefined) clean.boardId = patch.boardId.slice(0, 128);
  if (patch.milestoneCount !== undefined) clean.milestoneCount = clamp(patch.milestoneCount, 0, 100);
  if (patch.completedMilestones !== undefined) clean.completedMilestones = clamp(patch.completedMilestones, 0, 100);

  try {
    await updateDoc(doc(db, 'goals', goalId), clean);
    if (patch.status === 'completed' && !wasCompleted) {
      await logActivity(ownerId, 'goal_completed', `Completed goal "${patch.title || 'Goal'}"`);
      await createNotification(ownerId, {
        id: `ach_goal_${goalId}`,
        title: 'Goal completed',
        message: `You achieved "${patch.title || 'your goal'}". Take a moment to celebrate this milestone.`,
        type: 'achievement',
        relatedId: goalId,
        dedupeKey: `ach_goal_${goalId}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGoal(ownerId: string, goalId: string): Promise<void> {
  const path = `goals/${goalId}`;
  try {
    const ms = await listMilestones(ownerId, goalId);
    const batch = writeBatch(db);
    ms.forEach((m) => batch.delete(doc(db, 'goals', goalId, 'milestones', m.id)));
    batch.delete(doc(db, 'goals', goalId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listMilestones(ownerId: string, goalId: string): Promise<Milestone[]> {
  const path = `goals/${goalId}/milestones`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Milestone, 'id'>) }))
      .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMilestone(
  ownerId: string,
  goalId: string,
  input: { title: string; description?: string; deadline?: string },
): Promise<string> {
  const id = makeSafeDocId('ms');
  const path = `goals/${goalId}/milestones/${id}`;
  try {
    const data: Record<string, unknown> = {
      goalId,
      ownerId,
      title: sanitizeText(input.title, 140),
      isCompleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.description) data.description = sanitizeText(input.description, 600);
    if (input.deadline) data.deadline = input.deadline.slice(0, 30);

    await setDoc(doc(db, 'goals', goalId, 'milestones', id), data);
    const all = await listMilestones(ownerId, goalId);
    const completed = all.filter((m) => m.isCompleted).length;
    await updateDoc(doc(db, 'goals', goalId), {
      milestoneCount: all.length,
      completedMilestones: completed,
      progress: all.length > 0 ? Math.round((completed / all.length) * 100) : 0,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleMilestone(
  ownerId: string,
  goalId: string,
  milestoneId: string,
  isCompleted: boolean,
  milestoneTitle: string,
): Promise<void> {
  const path = `goals/${goalId}/milestones/${milestoneId}`;
  try {
    await updateDoc(doc(db, 'goals', goalId, 'milestones', milestoneId), {
      isCompleted,
      updatedAt: serverTimestamp(),
    });
    const all = await listMilestones(ownerId, goalId);
    const completed = all.filter((m) => m.isCompleted).length;
    const pct = all.length > 0 ? Math.round((completed / all.length) * 100) : 0;
    const patch: Record<string, unknown> = {
      milestoneCount: all.length,
      completedMilestones: completed,
      progress: pct,
      updatedAt: serverTimestamp(),
    };
    if (all.length > 0 && completed === all.length) {
      patch.status = 'completed';
    } else if (completed > 0) {
      patch.status = 'in_progress';
    }
    await updateDoc(doc(db, 'goals', goalId), patch);
    if (isCompleted) {
      await logActivity(ownerId, 'milestone_completed', `Completed milestone "${milestoneTitle}"`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMilestone(ownerId: string, goalId: string, milestoneId: string): Promise<void> {
  const path = `goals/${goalId}/milestones/${milestoneId}`;
  try {
    await deleteDoc(doc(db, 'goals', goalId, 'milestones', milestoneId));
    const all = await listMilestones(ownerId, goalId);
    const completed = all.filter((m) => m.isCompleted).length;
    await updateDoc(doc(db, 'goals', goalId), {
      milestoneCount: all.length,
      completedMilestones: completed,
      progress: all.length > 0 ? Math.round((completed / all.length) * 100) : 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Reminders & Notifications
// ---------------------------------------------------------------------------

export async function listReminders(uid: string): Promise<Reminder[]> {
  const path = 'reminders';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Reminder, 'id'>) }))
      .sort((a, b) => (a.nextRunAt || a.scheduledDate || '9999').localeCompare(b.nextRunAt || b.scheduledDate || '9999'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createReminder(
  ownerId: string,
  input: {
    title: string;
    message?: string;
    scheduledDate: string;
    reminderTime: string;
    frequency: ReminderFrequency;
    notificationType: NotificationChannel;
    goalId?: string;
    goalTitle?: string;
  },
): Promise<string> {
  const id = makeSafeDocId('rem');
  const path = `reminders/${id}`;
  const nextRunAt = computeNextRunIso(input.scheduledDate, input.reminderTime, input.frequency);
  try {
    const data: Record<string, unknown> = {
      ownerId,
      title: sanitizeText(input.title, 140),
      reminderTime: sanitizeText(input.reminderTime, 40),
      scheduledDate: input.scheduledDate.slice(0, 30),
      frequency: input.frequency,
      notificationType: input.notificationType,
      isActive: true,
      nextRunAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.message) data.message = sanitizeText(input.message, 500);
    if (input.goalId) data.goalId = input.goalId.slice(0, 128);
    if (input.goalTitle) data.goalTitle = sanitizeText(input.goalTitle, 140);

    await setDoc(doc(db, 'reminders', id), data);
    await logActivity(ownerId, 'reminder_scheduled', `Scheduled reminder "${data.title}"`);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleReminderActive(reminderId: string, isActive: boolean): Promise<void> {
  const path = `reminders/${reminderId}`;
  try {
    await updateDoc(doc(db, 'reminders', reminderId), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReminder(reminderId: string): Promise<void> {
  const path = `reminders/${reminderId}`;
  try {
    await deleteDoc(doc(db, 'reminders', reminderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listNotifications(uid: string): Promise<AppNotification[]> {
  const path = 'notifications';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  const path = `notifications/${id}`;
  try {
    await updateDoc(doc(db, 'notifications', id), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNotification(id: string): Promise<void> {
  const path = `notifications/${id}`;
  try {
    await deleteDoc(doc(db, 'notifications', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function markAllNotificationsRead(items: AppNotification[]): Promise<void> {
  const unread = items.filter((n) => !n.isRead);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { isRead: true }));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

/**
 * Reconciles due persisted reminders against the current timestamp.
 * Uses deterministic notification document IDs to guarantee zero duplicates.
 */
export async function reconcileDueReminders(uid: string, allowBrowserPush: boolean): Promise<number> {
  const now = new Date();
  const todayKey = formatIsoDate(now);
  let firedCount = 0;

  try {
    const reminders = await listReminders(uid);
    for (const rem of reminders) {
      if (!rem.isActive || !rem.nextRunAt) continue;
      const dueDate = new Date(rem.nextRunAt);
      if (Number.isNaN(dueDate.getTime()) || dueDate.getTime() > now.getTime()) continue;

      const dedupeId = `rem_${rem.id}_${todayKey}`;
      const existingSnap = await getDoc(doc(db, 'notifications', dedupeId)).catch(() => null);
      if (!existingSnap || !existingSnap.exists()) {
        await createNotification(uid, {
          id: dedupeId,
          title: rem.title,
          message: rem.message || `Scheduled ${rem.frequency} reminder${rem.goalTitle ? ` for "${rem.goalTitle}"` : ''}.`,
          type: rem.notificationType === 'deadline' ? 'deadline' : rem.notificationType === 'milestone' ? 'milestone' : 'reminder',
          relatedId: rem.goalId || rem.id,
          dedupeKey: dedupeId,
        });
        firedCount += 1;

        if (
          allowBrowserPush &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(rem.title, {
              body: rem.message || 'Check in on your DREAVIQUE goals.',
            });
          } catch {
            // Browser notifications may be restricted inside sandboxed iframes
          }
        }
      }

      if (rem.frequency === 'once') {
        await updateDoc(doc(db, 'reminders', rem.id), {
          isActive: false,
          lastTriggeredAt: now.toISOString(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const nextIso = computeNextRunIso(rem.scheduledDate || todayKey, rem.reminderTime, rem.frequency, now);
        await updateDoc(doc(db, 'reminders', rem.id), {
          nextRunAt: nextIso,
          lastTriggeredAt: now.toISOString(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    console.warn('Reminder reconciliation skipped:', err);
  }
  return firedCount;
}

// ---------------------------------------------------------------------------
// Quotes, Affirmations, Check-ins & Activities
// ---------------------------------------------------------------------------

export async function listQuotes(uid: string): Promise<QuoteEntry[]> {
  const path = 'quotes';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuoteEntry, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createQuoteEntry(
  ownerId: string,
  input: { text: string; author?: string; kind: QuoteKind; isFavorite?: boolean },
): Promise<string> {
  const id = makeSafeDocId('qt');
  const path = `quotes/${id}`;
  try {
    const data: Record<string, unknown> = {
      ownerId,
      text: sanitizeText(input.text, 600),
      kind: input.kind,
      isFavorite: input.isFavorite ?? input.kind === 'quote',
      createdAt: serverTimestamp(),
    };
    if (input.author) data.author = sanitizeText(input.author, 100);
    await setDoc(doc(db, 'quotes', id), data);
    if (input.kind === 'checkin') {
      await logActivity(ownerId, 'checkin_logged', 'Logged a daily goal check-in');
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleQuoteFavorite(id: string, isFavorite: boolean): Promise<void> {
  const path = `quotes/${id}`;
  try {
    await updateDoc(doc(db, 'quotes', id), { isFavorite });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQuoteEntry(id: string): Promise<void> {
  const path = `quotes/${id}`;
  try {
    await deleteDoc(doc(db, 'quotes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listActivities(uid: string): Promise<ActivityEntry[]> {
  const path = 'activities';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityEntry, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
