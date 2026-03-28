import { pgTable, varchar, text, timestamp, boolean } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm";
import { usersTable } from "./auth";
import { listingsTable } from "./listings";

export const conversationsTable = pgTable("conversations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  listingId: varchar("listing_id").references(() => listingsTable.id),
  farmerId: varchar("farmer_id").notNull().references(() => usersTable.id),
  restaurantId: varchar("restaurant_id").notNull().references(() => usersTable.id),
  status: varchar("status", {
    enum: ["active", "archived", "blocked"],
  }).notNull().default("active"),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const messagesTable = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: varchar("conversation_id").notNull().references(() => conversationsTable.id),
  senderId: varchar("sender_id").notNull().references(() => usersTable.id),
  content: text("content"),
  messageType: varchar("message_type", {
    enum: ["text", "image", "file", "system", "contract_action"],
  }).notNull().default("text"),
  isRead: boolean("is_read").default(false),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messageAttachmentsTable = pgTable("message_attachments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  messageId: varchar("message_id").notNull().references(() => messagesTable.id),
  url: varchar("url").notNull(),
  fileName: varchar("file_name", { length: 200 }),
  fileType: varchar("file_type", { length: 50 }),
  fileSize: varchar("file_size"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Conversation = typeof conversationsTable.$inferSelect;
export type Message = typeof messagesTable.$inferSelect;
export type MessageAttachment = typeof messageAttachmentsTable.$inferSelect;
