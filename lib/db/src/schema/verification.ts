import { pgTable, varchar, text, timestamp } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm";
import { usersTable } from "./auth";

export const verificationMobileSessionsTable = pgTable("verification_mobile_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  token: varchar("token", { length: 64 }).notNull().unique(),
  userId: varchar("user_id").notNull().references(() => usersTable.id),
  idImageUrl: varchar("id_image_url"),
  selfieUrl: varchar("selfie_url"),
  status: varchar("status", {
    enum: ["pending", "partial", "complete"],
  }).notNull().default("pending"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type VerificationMobileSession = typeof verificationMobileSessionsTable.$inferSelect;

export const verificationRecordsTable = pgTable("verification_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique().references(() => usersTable.id),
  status: varchar("status", {
    enum: ["pending", "verified", "failed", "retry_required", "under_review"],
  }).notNull().default("pending"),
  idImageUrl: varchar("id_image_url"),
  selfieUrl: varchar("selfie_url"),
  rejectionReason: text("rejection_reason"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const verificationAppealsTable = pgTable("verification_appeals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => usersTable.id),
  verificationId: varchar("verification_id").notNull().references(() => verificationRecordsTable.id),
  reason: text("reason").notNull(),
  documentUrls: text("document_urls"),
  status: varchar("status", {
    enum: ["pending", "under_review", "approved", "rejected"],
  }).notNull().default("pending"),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type VerificationRecord = typeof verificationRecordsTable.$inferSelect;
export type VerificationAppeal = typeof verificationAppealsTable.$inferSelect;
