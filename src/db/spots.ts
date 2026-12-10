import { and, desc, eq, gt, gte, lte, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { parkingSpots, spotEvents, type ParkingSpotRow } from './schema.ts';
import type { ParkingSpot } from '../types/parking.ts';

export const FREE_NOW_TTL_MS = 45 * 60 * 1000; // 45 minutes
export const TAKEN_VISIBILITY_MS = 5 * 60 * 1000; // Fade/hide taken spots after 5 minutes
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_EVENTS_PER_WINDOW = 10;
const CONFIRM_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes per session on same spot

export class SpotError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function serializeSpot(row: ParkingSpotRow): ParkingSpot {
  return {
    id: row.id,
    lat: row.lat,
    lng: row.lng,
    status: row.status as ParkingSpot['status'],
    note: row.note,
    addressLabel: row.addressLabel,
    confirmCount: row.confirmCount,
    createdBySession: row.createdBySession,
    createdAt: row.createdAt.toISOString(),
    lastConfirmedAt: row.lastConfirmedAt.toISOString(),
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    takenAt: row.takenAt ? row.takenAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getActiveSpots(bounds?: {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}): Promise<ParkingSpot[]> {
  try {
    const now = new Date();
    const takenCutoff = new Date(now.getTime() - TAKEN_VISIBILITY_MS);

    const statusCondition = or(
      eq(parkingSpots.status, 'always_free'),
      and(
        eq(parkingSpots.status, 'free_now'),
        gt(parkingSpots.expiresAt, now)
      ),
      and(
        eq(parkingSpots.status, 'taken'),
        gt(parkingSpots.takenAt, takenCutoff)
      )
    );

    const conditions = bounds
      ? and(
          statusCondition,
          gte(parkingSpots.lat, bounds.minLat),
          lte(parkingSpots.lat, bounds.maxLat),
          gte(parkingSpots.lng, bounds.minLng),
          lte(parkingSpots.lng, bounds.maxLng)
        )
      : statusCondition;

    const rows = await db
      .select()
      .from(parkingSpots)
      .where(conditions)
      .orderBy(desc(parkingSpots.updatedAt))
      .limit(250);

    return rows.map(serializeSpot);
  } catch (error) {
    console.error('Failed to query active parking spots:', error);
    throw new Error('Unable to load parking spots.', { cause: error });
  }
}

async function assertSessionRateLimit(sessionId: string): Promise<void> {
  const cutoff = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);
  const recent = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(spotEvents)
    .where(and(eq(spotEvents.sessionId, sessionId), gt(spotEvents.createdAt, cutoff)));

  const total = recent[0]?.count ?? 0;
  if (total >= MAX_EVENTS_PER_WINDOW) {
    throw new SpotError(
      'Rate limit reached. Please wait a few minutes before submitting another update.',
      429
    );
  }
}

export async function createSpot(input: {
  lat: number;
  lng: number;
  status: 'free_now' | 'always_free';
  note: string;
  addressLabel: string;
  sessionId: string;
  userId?: number | null;
}): Promise<ParkingSpot> {
  try {
    await assertSessionRateLimit(input.sessionId);

    // Prevent duplicate spot creation within ~15 meters if an active spot already exists
    const latDelta = 0.00014;
    const lngDelta = 0.00014;
    const now = new Date();

    const nearbyExisting = await db
      .select()
      .from(parkingSpots)
      .where(
        and(
          gte(parkingSpots.lat, input.lat - latDelta),
          lte(parkingSpots.lat, input.lat + latDelta),
          gte(parkingSpots.lng, input.lng - lngDelta),
          lte(parkingSpots.lng, input.lng + lngDelta),
          or(
            eq(parkingSpots.status, 'always_free'),
            and(eq(parkingSpots.status, 'free_now'), gt(parkingSpots.expiresAt, now))
          )
        )
      )
      .limit(1);

    if (nearbyExisting.length > 0) {
      throw new SpotError(
        'An active free spot already exists right here. Tap the existing pin to re-confirm it instead.',
        409
      );
    }

    const expiresAt =
      input.status === 'free_now' ? new Date(now.getTime() + FREE_NOW_TTL_MS) : null;

    const [created] = await db
      .insert(parkingSpots)
      .values({
        lat: input.lat,
        lng: input.lng,
        status: input.status,
        note: input.note.trim(),
        addressLabel: input.addressLabel.trim(),
        confirmCount: 1,
        createdBySession: input.sessionId,
        createdByUserId: input.userId ?? null,
        createdAt: now,
        lastConfirmedAt: now,
        expiresAt,
        takenAt: null,
        updatedAt: now,
      })
      .returning();

    await db.insert(spotEvents).values({
      spotId: created.id,
      sessionId: input.sessionId,
      userId: input.userId ?? null,
      action: 'create',
      createdAt: now,
    });

    return serializeSpot(created);
  } catch (error) {
    if (error instanceof SpotError) throw error;
    console.error('Failed to create parking spot:', error);
    throw new Error('Unable to save parking spot.', { cause: error });
  }
}

export async function confirmSpotFree(input: {
  spotId: string;
  sessionId: string;
  userId?: number | null;
}): Promise<ParkingSpot> {
  try {
    await assertSessionRateLimit(input.sessionId);

    const [existing] = await db
      .select()
      .from(parkingSpots)
      .where(eq(parkingSpots.id, input.spotId))
      .limit(1);

    if (!existing) {
      throw new SpotError('Parking spot not found.', 404);
    }

    const cooldownCutoff = new Date(Date.now() - CONFIRM_COOLDOWN_MS);
    const recentConfirm = await db
      .select({ id: spotEvents.id })
      .from(spotEvents)
      .where(
        and(
          eq(spotEvents.spotId, input.spotId),
          eq(spotEvents.sessionId, input.sessionId),
          eq(spotEvents.action, 'confirm'),
          gt(spotEvents.createdAt, cooldownCutoff)
        )
      )
      .limit(1);

    if (recentConfirm.length > 0) {
      throw new SpotError('You already confirmed this spot recently.', 429);
    }

    const now = new Date();
    const nextStatus = existing.status === 'always_free' ? 'always_free' : 'free_now';
    const nextExpiresAt =
      nextStatus === 'free_now' ? new Date(now.getTime() + FREE_NOW_TTL_MS) : null;

    const [updated] = await db
      .update(parkingSpots)
      .set({
        status: nextStatus,
        confirmCount: existing.confirmCount + 1,
        lastConfirmedAt: now,
        expiresAt: nextExpiresAt,
        takenAt: null,
        updatedAt: now,
      })
      .where(eq(parkingSpots.id, input.spotId))
      .returning();

    await db.insert(spotEvents).values({
      spotId: updated.id,
      sessionId: input.sessionId,
      userId: input.userId ?? null,
      action: 'confirm',
      createdAt: now,
    });

    return serializeSpot(updated);
  } catch (error) {
    if (error instanceof SpotError) throw error;
    console.error('Failed to confirm parking spot:', error);
    throw new Error('Unable to confirm parking spot.', { cause: error });
  }
}

export async function markSpotTaken(input: {
  spotId: string;
  sessionId: string;
  userId?: number | null;
}): Promise<ParkingSpot> {
  try {
    await assertSessionRateLimit(input.sessionId);

    const [existing] = await db
      .select()
      .from(parkingSpots)
      .where(eq(parkingSpots.id, input.spotId))
      .limit(1);

    if (!existing) {
      throw new SpotError('Parking spot not found.', 404);
    }

    const now = new Date();
    const [updated] = await db
      .update(parkingSpots)
      .set({
        status: 'taken',
        takenAt: now,
        expiresAt: null,
        updatedAt: now,
      })
      .where(eq(parkingSpots.id, input.spotId))
      .returning();

    await db.insert(spotEvents).values({
      spotId: updated.id,
      sessionId: input.sessionId,
      userId: input.userId ?? null,
      action: 'mark_taken',
      createdAt: now,
    });

    return serializeSpot(updated);
  } catch (error) {
    if (error instanceof SpotError) throw error;
    console.error('Failed to mark parking spot taken:', error);
    throw new Error('Unable to update parking spot.', { cause: error });
  }
}
