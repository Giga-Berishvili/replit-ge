import { pgTable, varchar, text, integer, timestamp, boolean } from "drizzle-orm/pg-core";

export const productCategoriesTable = pgTable("product_categories", {
  id: varchar("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  nameKa: varchar("name_ka", { length: 100 }).notNull(),
  icon: varchar("icon", { length: 50 }),
  sortOrder: integer("sort_order").default(0),
});

export const productsTable = pgTable("products", {
  id: varchar("id").primaryKey(),
  categoryId: varchar("category_id").notNull().references(() => productCategoriesTable.id),
  name: varchar("name", { length: 100 }).notNull(),
  nameKa: varchar("name_ka", { length: 100 }).notNull(),
  sortOrder: integer("sort_order").default(0),
});

export const productVarietiesTable = pgTable("product_varieties", {
  id: varchar("id").primaryKey(),
  productId: varchar("product_id").notNull().references(() => productsTable.id),
  name: varchar("name", { length: 100 }).notNull(),
  nameKa: varchar("name_ka", { length: 100 }).notNull(),
});

export type ProductCategory = typeof productCategoriesTable.$inferSelect;
export type Product = typeof productsTable.$inferSelect;
export type ProductVariety = typeof productVarietiesTable.$inferSelect;
