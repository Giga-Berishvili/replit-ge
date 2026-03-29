import { pgTable, varchar, integer, numeric, boolean, timestamp } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { usersTable } from "./auth";

export const supplierReliabilityMetrics = pgTable("supplier_reliability_metrics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique().references(() => usersTable.id, { onDelete: "cascade" }),

  totalContracts: integer("total_contracts").notNull().default(0),
  completedContracts: integer("completed_contracts").notNull().default(0),
  cancelledContracts: integer("cancelled_contracts").notNull().default(0),
  onTimeDeliveries: integer("on_time_deliveries").notNull().default(0),
  lateDeliveries: integer("late_deliveries").notNull().default(0),

  totalResponseTimeMinutes: integer("total_response_time_minutes").notNull().default(0),
  responseCount: integer("response_count").notNull().default(0),

  ratingSum: numeric("rating_sum", { precision: 10, scale: 2 }).notNull().default("0"),
  ratingCount: integer("rating_count").notNull().default(0),

  compositeScore: integer("composite_score"),
  deliveryReliabilityScore: numeric("delivery_reliability_score", { precision: 5, scale: 2 }),
  timelinessScore: numeric("timeliness_score", { precision: 5, scale: 2 }),
  ratingScore: numeric("rating_score", { precision: 5, scale: 2 }),
  responseSpeedScore: numeric("response_speed_score", { precision: 5, scale: 2 }),
  contractCompletionScore: numeric("contract_completion_score", { precision: 5, scale: 2 }),

  meetsMinimumThreshold: boolean("meets_minimum_threshold").notNull().default(false),

  lastCalculatedAt: timestamp("last_calculated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type SupplierReliabilityMetrics = typeof supplierReliabilityMetrics.$inferSelect;
