import test from 'node:test';
import assert from 'node:assert/strict';
import { formatNotificationTime, mapNotification } from '../src/features/notifications/notificationUtils.js';

test('notification API categories and read state map to the existing UI card styles', () => {
  const item = mapNotification({
    id: 8,
    type: 'Streak',
    title: '7-Day Streak Complete!',
    message: 'Keep going.',
    time: '2026-12-08T10:00:00Z',
    isRead: false,
  });

  assert.deepEqual(item, {
    id: '8',
    kind: 'star',
    title: '7-Day Streak Complete!',
    body: 'Keep going.',
    time: '2026-12-08T10:00:00.000Z',
    unread: true,
    type: 'Streak',
  });
});

test('notification time formatting handles relative and invalid timestamps', () => {
  const now = Date.parse('2026-12-08T12:00:00Z');
  assert.equal(formatNotificationTime('2026-12-08T11:45:00Z', now), '15m ago');
  assert.equal(formatNotificationTime('not-a-date', now), 'not-a-date');
});
