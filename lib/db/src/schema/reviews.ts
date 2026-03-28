import { pgTable, varchar, text, integer, timestamp, boolean, jsonb } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm";
import { usersTable } from "./auth";
import { conversationsTable } from "./conversations";

export const reviewsTable = pgTable("reviews", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  reviewerId: varchar("reviewer_id").notNull().references(() => usersTable.id),
  revieweeId: varchar("reviewee_id").notNull().references(() => usersTable.id),
  conversationId: varchar("conversation_id").references(() => conversationsTable.id),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  tags: jsonb("tags").$type<string[]>().default([]),
  moderationStatus: varchar("moderation_status", {
    enum: ["pending", "approved", "flagged", "removed"],
  }).notNull().default("approved"),
  moderationNote: text("moderation_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type Review = typeof reviewsTable.$inferSelect;
export type InsertReview = typeof reviewsTable.$inferInsert;
