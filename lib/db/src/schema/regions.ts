import { pgTable, varchar, text, integer, timestamp, boolean } from "drizzle-orm/pg-core";

export const regionsTable = pgTable("regions", {
  id: varchar("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  nameKa: varchar("name_ka", { length: 100 }).notNull(),
  sortOrder: integer("sort_order").default(0),
});

export const municipalitiesTable = pgTable("municipalities", {
  id: varchar("id").primaryKey(),
  regionId: varchar("region_id").notNull().references(() => regionsTable.id),
  name: varchar("name", { length: 100 }).notNull(),
  nameKa: varchar("name_ka", { length: 100 }).notNull(),
  sortOrder: integer("sort_order").default(0),
});

export type Region = typeof regionsTable.$inferSelect;
export type Municipality = typeof municipalitiesTable.$inferSelect;
