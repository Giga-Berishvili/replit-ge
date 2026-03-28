import { pgTable, varchar, text, timestamp, boolean, jsonb } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm";
import { usersTable } from "./auth";

export const notificationsTable = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => usersTable.id),
  type: varchar("type", {
    enum: ["new_message", "contract_action", "listing_status", "verification_update", "review_received", "system"],
  }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  body: text("body"),
  data: jsonb("data").$type<Record<string, unknown>>(),
  isRead: boolean("is_read").default(false),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const supportTicketsTable = pgTable("support_tickets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => usersTable.id),
  subject: varchar("subject", { length: 300 }).notNull(),
  description: text("description").notNull(),
  status: varchar("status", {
    enum: ["open", "under_review", "resolved", "closed"],
  }).notNull().default("open"),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const reportsTable = pgTable("reports", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  reporterId: varchar("reporter_id").notNull().references(() => usersTable.id),
  reportedUserId: varchar("reported_user_id").references(() => usersTable.id),
  reportedListingId: varchar("reported_listing_id"),
  reason: varchar("reason", { length: 200 }).notNull(),
  description: text("description"),
  status: varchar("status", {
    enum: ["open", "under_review", "resolved", "dismissed"],
  }).notNull().default("open"),
  adminNote: text("admin_note"),
  resolvedBy: varchar("resolved_by").references(() => usersTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const auditLogsTable = pgTable("audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => usersTable.id),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entity_type", { length: 50 }),
  entityId: varchar("entity_id"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  ipAddress: varchar("ip_address", { length: 50 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Notification = typeof notificationsTable.$inferSelect;
export type SupportTicket = typeof supportTicketsTable.$inferSelect;
