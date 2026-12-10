import type { Response } from 'express';
import type { NotificationRecord } from '../../src/types/reclaim.ts';
import { store } from '../db/store.ts';

const clientsByUser = new Map<string, Set<Response>>();

export function registerNotificationStream(userId: string, res: Response): () => void {
  let set = clientsByUser.get(userId);
  if (!set) {
    set = new Set();
    clientsByUser.set(userId, set);
  }
  set.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      // Ignore closed stream
    }
  }, 25000);

  return () => {
    clearInterval(heartbeat);
    const userSet = clientsByUser.get(userId);
    if (userSet) {
      userSet.delete(res);
      if (userSet.size === 0) {
        clientsByUser.delete(userId);
      }
    }
  };
}

export async function emitNotification(
  input: Omit<NotificationRecord, 'id' | 'createdAt' | 'isRead'>
): Promise<NotificationRecord> {
  const created = await store.createNotification(input);
  const userClients = clientsByUser.get(input.userId);
  if (userClients) {
    const payload = `data: ${JSON.stringify(created)}\n\n`;
    for (const res of userClients) {
      try {
        res.write(payload);
      } catch {
        // Ignore broken client stream
      }
    }
  }
  return created;
}
