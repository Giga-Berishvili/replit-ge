import { pgTable, varchar, text, integer, timestamp, boolean, jsonb } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm";
import { usersTable } from "./auth";
import { regionsTable, municipalitiesTable } from "./regions";

export const farmerProfilesTable = pgTable("farmer_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique().references(() => usersTable.id),
  farmName: varchar("farm_name", { length: 200 }),
  bio: text("bio"),
  phone: varchar("phone", { length: 30 }),
  address: text("address"),
  regionId: varchar("region_id").references(() => regionsTable.id),
  municipalityId: varchar("municipality_id").references(() => municipalitiesTable.id),
  village: varchar("village", { length: 100 }),
  agricultureTypes: jsonb("agriculture_types").$type<string[]>().default([]),
  productTypes: jsonb("product_types").$type<string[]>().default([]),
  profileImageUrl: varchar("profile_image_url"),
  galleryImages: jsonb("gallery_images").$type<string[]>().default([]),
  completenessScore: integer("completeness_score").default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const restaurantProfilesTable = pgTable("restaurant_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique().references(() => usersTable.id),
  companyName: varchar("company_name", { length: 200 }).notNull().default(""),
  legalName: varchar("legal_name", { length: 200 }),
  identificationCode: varchar("identification_code", { length: 50 }),
  phone: varchar("phone", { length: 30 }),
  businessTypes: jsonb("business_types").$type<string[]>().default([]),
  businessSize: varchar("business_size", { enum: ["small", "medium", "large"] }),
  branchCount: integer("branch_count").default(1),
  primaryRegionId: varchar("primary_region_id").references(() => regionsTable.id),
  operatingLocations: jsonb("operating_locations").$type<string[]>().default([]),
  preferredDeliveryRegions: jsonb("preferred_delivery_regions").$type<string[]>().default([]),
  logoUrl: varchar("logo_url"),
  galleryImages: jsonb("gallery_images").$type<string[]>().default([]),
  preferredCategories: jsonb("preferred_categories").$type<string[]>().default([]),
  orderFrequency: varchar("order_frequency", { length: 50 }),
  interestedInRecurring: boolean("interested_in_recurring").default(false),
  organicPreference: boolean("organic_preference").default(false),
  localOnlyPreference: boolean("local_only_preference").default(false),
  completenessScore: integer("completeness_score").default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type FarmerProfile = typeof farmerProfilesTable.$inferSelect;
export type InsertFarmerProfile = typeof farmerProfilesTable.$inferInsert;
export type RestaurantProfile = typeof restaurantProfilesTable.$inferSelect;
export type InsertRestaurantProfile = typeof restaurantProfilesTable.$inferInsert;
