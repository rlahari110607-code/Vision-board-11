export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export function isSafeImageUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysUntil(isoDate: string | undefined): number | null {
  if (!isoDate) return null;
  const target = new Date(`${isoDate}T23:59:59`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function isGoalOverdue(deadline: string | undefined, status: string): boolean {
  if (!deadline || status === 'completed' || status === 'on_hold') return false;
  const days = daysUntil(deadline);
  return days !== null && days < 0;
}

export function makeSafeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, 120);
}

export function computeNextRunIso(
  scheduledDate: string,
  reminderTime: string,
  frequency: 'once' | 'daily' | 'weekly' | 'monthly',
  afterDate?: Date,
): string {
  const baseDateStr = scheduledDate || formatIsoDate(new Date());
  const timePart = reminderTime.length >= 5 ? reminderTime.slice(0, 5) : '09:00';
  const candidate = new Date(`${baseDateStr}T${timePart}:00`);
  if (Number.isNaN(candidate.getTime())) {
    return new Date().toISOString();
  }
  const pivot = afterDate ?? new Date(0);
  if (frequency === 'once') {
    return candidate.toISOString();
  }
  let guard = 0;
  while (candidate.getTime() <= pivot.getTime() && guard < 400) {
    guard += 1;
    if (frequency === 'daily') candidate.setDate(candidate.getDate() + 1);
    else if (frequency === 'weekly') candidate.setDate(candidate.getDate() + 7);
    else if (frequency === 'monthly') candidate.setMonth(candidate.getMonth() + 1);
  }
  return candidate.toISOString();
}
