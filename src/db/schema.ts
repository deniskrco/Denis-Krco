import {
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const parkingSpots = pgTable(
  'parking_spots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    status: text('status').notNull().default('free_now'), // 'free_now' | 'always_free' | 'taken'
    note: text('note').default('').notNull(),
    addressLabel: text('address_label').default('').notNull(),
    confirmCount: integer('confirm_count').default(1).notNull(),
    createdBySession: text('created_by_session').notNull(),
    createdByUserId: integer('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    lastConfirmedAt: timestamp('last_confirmed_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    takenAt: timestamp('taken_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_parking_spots_status_expires').on(table.status, table.expiresAt),
    index('idx_parking_spots_lat_lng').on(table.lat, table.lng),
  ]
);

export const spotEvents = pgTable(
  'spot_events',
  {
    id: serial('id').primaryKey(),
    spotId: uuid('spot_id')
      .references(() => parkingSpots.id, { onDelete: 'cascade' })
      .notNull(),
    sessionId: text('session_id').notNull(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(), // 'create' | 'confirm' | 'mark_taken'
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_spot_events_session_created').on(table.sessionId, table.createdAt),
    index('idx_spot_events_spot_session').on(table.spotId, table.sessionId, table.action),
  ]
);

export const usersRelations = relations(users, ({ many }) => ({
  spots: many(parkingSpots),
  events: many(spotEvents),
}));

export const parkingSpotsRelations = relations(parkingSpots, ({ one, many }) => ({
  author: one(users, {
    fields: [parkingSpots.createdByUserId],
    references: [users.id],
  }),
  events: many(spotEvents),
}));

export const spotEventsRelations = relations(spotEvents, ({ one }) => ({
  spot: one(parkingSpots, {
    fields: [spotEvents.spotId],
    references: [parkingSpots.id],
  }),
  user: one(users, {
    fields: [spotEvents.userId],
    references: [users.id],
  }),
}));

export type ParkingSpotRow = typeof parkingSpots.$inferSelect;
export type NewParkingSpotRow = typeof parkingSpots.$inferInsert;
