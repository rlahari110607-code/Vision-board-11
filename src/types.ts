import type { Timestamp } from 'firebase/firestore';

export type LanguageCode = 'en' | 'te' | 'hi' | 'ta';
export type ThemeMode = 'light' | 'dark';

export type GoalCategory =
  | 'career'
  | 'finance'
  | 'health'
  | 'travel'
  | 'education'
  | 'personal'
  | 'relationships'
  | 'creativity'
  | 'luxury'
  | 'wellness';

export type GoalPriority = 'low' | 'medium' | 'high';
export type GoalStatus = 'not_started' | 'in_progress' | 'completed' | 'overdue' | 'on_hold';
export type ElementType = 'text' | 'image' | 'quote' | 'sticker' | 'goal_card';
export type ReminderFrequency = 'once' | 'daily' | 'weekly' | 'monthly';
export type NotificationChannel = 'in_app' | 'browser' | 'email' | 'deadline' | 'milestone' | 'checkin';
export type NotificationKind = 'reminder' | 'deadline' | 'milestone' | 'achievement' | 'system';
export type QuoteKind = 'quote' | 'affirmation' | 'note' | 'checkin';
export type ActivityType =
  | 'board_created'
  | 'board_updated'
  | 'goal_created'
  | 'goal_completed'
  | 'milestone_completed'
  | 'template_applied'
  | 'reminder_scheduled'
  | 'checkin_logged';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  preferredLanguage: LanguageCode;
  theme: ThemeMode;
  avatarUrl?: string;
  browserPushEnabled?: boolean;
  emailRemindersEnabled?: boolean;
  dailyCheckInEnabled?: boolean;
  deadlineAlertsEnabled?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface VisionBoard {
  id: string;
  ownerId: string;
  title: string;
  description?: string;
  templateId?: string;
  background: string;
  isPublic: boolean;
  canvasWidth: number;
  canvasHeight: number;
  elementsCount: number;
  previewAccent?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BoardElement {
  id: string;
  boardId: string;
  ownerId: string;
  elementType: ElementType;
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
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Goal {
  id: string;
  ownerId: string;
  boardId?: string;
  title: string;
  description?: string;
  category: GoalCategory;
  imageUrl?: string;
  priority: GoalPriority;
  status: GoalStatus;
  progress: number;
  startDate?: string;
  deadline?: string;
  notes?: string;
  milestoneCount?: number;
  completedMilestones?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Milestone {
  id: string;
  goalId: string;
  ownerId: string;
  title: string;
  description?: string;
  deadline?: string;
  isCompleted: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Reminder {
  id: string;
  ownerId: string;
  goalId?: string;
  goalTitle?: string;
  title: string;
  message?: string;
  reminderTime: string;
  scheduledDate?: string;
  frequency: ReminderFrequency;
  notificationType: NotificationChannel;
  isActive: boolean;
  nextRunAt?: string;
  lastTriggeredAt?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AppNotification {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  type: NotificationKind;
  isRead: boolean;
  relatedId?: string;
  dedupeKey?: string;
  createdAt?: Timestamp;
}

export interface QuoteEntry {
  id: string;
  ownerId: string;
  text: string;
  author?: string;
  kind: QuoteKind;
  isFavorite: boolean;
  createdAt?: Timestamp;
}

export interface ActivityEntry {
  id: string;
  ownerId: string;
  activityType: ActivityType;
  description: string;
  createdAt?: Timestamp;
}
