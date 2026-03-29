import { pgTable, varchar, text, timestamp, boolean, jsonb, numeric } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm";
import { usersTable } from "./auth";
import { conversationsTable } from "./conversations";
import { listingsTable } from "./listings";

export const contractsTable = pgTable("contracts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: varchar("conversation_id").notNull().references(() => conversationsTable.id),
  listingId: varchar("listing_id").references(() => listingsTable.id),
  buyerId: varchar("buyer_id").notNull().references(() => usersTable.id),
  sellerId: varchar("seller_id").notNull().references(() => usersTable.id),
  status: varchar("status", {
    enum: ["draft", "sent_to_farmer", "farmer_accepted", "farmer_rejected", "revision_requested", "both_approved", "cancelled"],
  }).notNull().default("draft"),
  naturalLanguageRequest: text("natural_language_request"),
  productName: varchar("product_name", { length: 200 }),
  quantity: numeric("quantity", { precision: 10, scale: 2 }),
  unit: varchar("unit", { length: 30 }),
  pricePerUnit: numeric("price_per_unit", { precision: 10, scale: 2 }),
  deliverySchedule: text("delivery_schedule"),
  deliveryLocation: text("delivery_location"),
  paymentTerms: text("payment_terms"),
  breachHandling: text("breach_handling"),
  specialNotes: text("special_notes"),
  draftGeorgian: text("draft_georgian"),
  simpleSummary: text("simple_summary"),
  legalWarnings: jsonb("legal_warnings").$type<string[]>().default([]),
  deliveryStartDate: varchar("delivery_start_date", { length: 30 }),
  farmerCounterNote: text("farmer_counter_note"),
  buyerApprovedAt: timestamp("buyer_approved_at", { withTimezone: true }),
  farmerApprovedAt: timestamp("farmer_approved_at", { withTimezone: true }),
  exportFileUrl: varchar("export_file_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const contractVersionsTable = pgTable("contract_versions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contractId: varchar("contract_id").notNull().references(() => contractsTable.id),
  versionNumber: varchar("version_number", { length: 20 }).notNull(),
  draftGeorgian: text("draft_georgian"),
  changeNote: text("change_note"),
  createdBy: varchar("created_by").notNull().references(() => usersTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contractFeedbackTable = pgTable("contract_feedback", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contractId: varchar("contract_id").notNull().references(() => contractsTable.id),
  userId: varchar("user_id").notNull().references(() => usersTable.id),
  action: varchar("action", {
    enum: ["accepted", "rejected", "revision_requested", "sent"],
  }).notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Contract = typeof contractsTable.$inferSelect;
export type ContractVersion = typeof contractVersionsTable.$inferSelect;
