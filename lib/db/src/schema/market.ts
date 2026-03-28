import { pgTable, varchar, text, timestamp, numeric } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm";
import { productCategoriesTable, productsTable } from "./products";
import { regionsTable } from "./regions";

export const priceReferencesTable = pgTable("price_references", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  productId: varchar("product_id").references(() => productsTable.id),
  categoryId: varchar("category_id").references(() => productCategoriesTable.id),
  regionId: varchar("region_id").references(() => regionsTable.id),
  unit: varchar("unit", { length: 30 }).notNull(),
  minPrice: numeric("min_price", { precision: 10, scale: 2 }).notNull(),
  maxPrice: numeric("max_price", { precision: 10, scale: 2 }).notNull(),
  avgPrice: numeric("avg_price", { precision: 10, scale: 2 }).notNull(),
  dataSource: varchar("data_source", { length: 100 }),
  validFrom: timestamp("valid_from", { withTimezone: true }).notNull(),
  validUntil: timestamp("valid_until", { withTimezone: true }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type PriceReference = typeof priceReferencesTable.$inferSelect;
