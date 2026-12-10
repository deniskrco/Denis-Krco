import { and, count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { parkingSpots, spotEvents, users } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string | null) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to sync user profile.', { cause: error });
  }
}

export async function getContributorStats(userId: number) {
  try {
    const [reported] = await db
      .select({ total: count() })
      .from(parkingSpots)
      .where(eq(parkingSpots.createdByUserId, userId));

    const [confirmed] = await db
      .select({ total: count() })
      .from(spotEvents)
      .where(and(eq(spotEvents.userId, userId), eq(spotEvents.action, 'confirm')));

    return {
      spotsReported: Number(reported?.total ?? 0),
      confirmations: Number(confirmed?.total ?? 0),
    };
  } catch (error) {
    console.error('Failed to fetch contributor stats:', error);
    throw new Error('Failed to load contributor stats.', { cause: error });
  }
}
