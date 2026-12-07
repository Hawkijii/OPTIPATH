const KIND_BY_TYPE = {
  alert: 'alert',
  good: 'good',
  water: 'water',
  star: 'star',
  rest: 'rest',
  Alert: 'alert',
  Reminder: 'good',
  Water: 'water',
  Streak: 'star',
  'Rest Day': 'rest',
};

export function mapNotification(item = {}) {
  const timestamp = item.time ?? item.createdAtLabel ?? '';
  const parsedTime = timestamp ? new Date(timestamp) : null;
  const type = item.type ?? '';
  const rawKind = item.kind ?? type;
  return {
    id: String(item.id ?? item.notificationId ?? ''),
    kind: KIND_BY_TYPE[rawKind] ?? 'good',
    title: item.title ?? '',
    body: item.body ?? item.message ?? '',
    time: parsedTime && !Number.isNaN(parsedTime.getTime()) ? parsedTime.toISOString() : String(timestamp),
    unread: Boolean(item.unread ?? (item.isRead === false)),
    type,
  };
}

export function formatNotificationTime(value, now = Date.now()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const elapsedMinutes = Math.max(0, Math.floor((now - date.getTime()) / 60000));
  if (elapsedMinutes < 1) return 'Just now';
  if (elapsedMinutes < 60) return `${elapsedMinutes}m ago`;
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return `${elapsedHours}h ago`;
  if (elapsedHours < 48) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' });
}
