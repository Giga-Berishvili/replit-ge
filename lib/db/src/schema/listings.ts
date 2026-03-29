import { pgTable, varchar, text, integer, timestamp, boolean, jsonb, numeric } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm";
import { usersTable } from "./auth";
import { regionsTable } from "./regions";
import { productCategoriesTable, productsTable } from "./products";

export const listingsTable = pgTable("listings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  farmerId: varchar("farmer_id").notNull().references(() => usersTable.id),
  categoryId: varchar("category_id").notNull().references(() => productCategoriesTable.id),
  productId: varchar("product_id").references(() => productsTable.id),
  productName: varchar("product_name", { length: 200 }).notNull(),
  variety: varchar("variety", { length: 100 }),
  description: text("description"),
  status: varchar("status", {
    enum: ["draft", "pending_review", "published", "archived", "rejected"],
  }).notNull().default("draft"),
  rejectionReason: text("rejection_reason"),
  regionId: varchar("region_id").references(() => regionsTable.id),
  municipality: varchar("municipality", { length: 100 }),
  deliveryType: varchar("delivery_type", {
    enum: ["anywhere", "none", "selected_regions", "local_only"],
  }).notNull().default("none"),
  deliveryRegions: jsonb("delivery_regions").$type<string[]>().default([]),
  deliveryRateMode: varchar("delivery_rate_mode", {
    enum: ["free", "paid"],
  }).default("free"),
  deliveryRates: jsonb("delivery_rates").$type<{ regionId: string; regionName: string; price: number }[]>().default([]),
  pricePerUnit: numeric("price_per_unit", { precision: 10, scale: 2 }),
  unitType: varchar("unit_type", { length: 30 }),
  minOrderQty: numeric("min_order_qty", { precision: 10, scale: 2 }),
  availableStock: numeric("available_stock", { precision: 10, scale: 2 }),
  priceNegotiable: boolean("price_negotiable").default(false),
  supplyFrequency: varchar("supply_frequency", {
    enum: ["one_time", "daily", "weekly", "biweekly", "monthly", "seasonal", "custom"],
  }).default("one_time"),
  supplyQtyPerPeriod: numeric("supply_qty_per_period", { precision: 10, scale: 2 }),
  supplyNotes: text("supply_notes"),
  productionType: varchar("production_type", {
    enum: ["greenhouse", "open_field", "soil_grown", "hydroponic", "mixed", "organic_certified"],
  }),
  feedType: varchar("feed_type", {
    enum: ["grain_fed", "grass_fed", "mixed", "organic"],
  }),
  productionNotes: text("production_notes"),
  viewCount: integer("view_count").default(0),
  savedCount: integer("saved_count").default(0),
  isActive: boolean("is_active").default(true),
  moderationStatus: varchar("moderation_status", {
    enum: ["active", "flagged", "under_review", "removed"],
  }).notNull().default("active"),
  moderationNote: text("moderation_note"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const listingImagesTable = pgTable("listing_images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  listingId: varchar("listing_id").notNull().references(() => listingsTable.id),
  url: varchar("url").notNull(),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const listingDocumentsTable = pgTable("listing_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  listingId: varchar("listing_id").notNull().references(() => listingsTable.id),
  url: varchar("url").notNull(),
  fileName: varchar("file_name", { length: 200 }).notNull(),
  documentType: varchar("document_type", {
    enum: ["license", "lab_result", "veterinary_cert", "food_safety_cert", "analysis_report", "other"],
  }).notNull().default("other"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const savedListingsTable = pgTable("saved_listings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => usersTable.id),
  listingId: varchar("listing_id").notNull().references(() => listingsTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const savedSuppliersTable = pgTable("saved_suppliers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => usersTable.id),
  supplierId: varchar("supplier_id").notNull().references(() => usersTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Listing = typeof listingsTable.$inferSelect;
export type InsertListing = typeof listingsTable.$inferInsert;
export type ListingImage = typeof listingImagesTable.$inferSelect;
export type ListingDocument = typeof listingDocumentsTable.$inferSelect;
