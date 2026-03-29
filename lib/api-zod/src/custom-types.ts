import { z } from "zod";

export const UpdateUserProfileBody = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  phone: z.string().optional(),
  preferredLanguage: z.string().optional(),
});

export const UpdateUserProfileResponse = z.object({
  id: z.string(),
  email: z.string().nullable(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  role: z.string().nullable(),
});

export const AddListingImageResponse = z.object({
  id: z.string(),
  listingId: z.string(),
  url: z.string(),
  sortOrder: z.number(),
});

export const AddListingDocumentResponse = z.object({
  id: z.string(),
  listingId: z.string(),
  url: z.string(),
  fileName: z.string(),
  documentType: z.string(),
});

export const SendMessageResponse = z.object({
  id: z.string(),
  conversationId: z.string(),
  senderId: z.string(),
  content: z.string(),
  createdAt: z.union([z.string(), z.date()]),
});

export const MarkAllNotificationsReadResponse = z.object({
  success: z.boolean(),
  updatedCount: z.number(),
});

const SavedListingItem = z.object({
  id: z.string(),
  listingId: z.string(),
  productName: z.string(),
  farmerId: z.string(),
  farmerName: z.string().nullable(),
  regionName: z.string().nullable(),
  pricePerUnit: z.string().nullable(),
  unitType: z.string().nullable(),
  imageUrl: z.string().nullable(),
  savedAt: z.string(),
});

const SavedSupplierItem = z.object({
  id: z.string(),
  supplierId: z.string(),
  supplierName: z.string().nullable(),
  farmName: z.string().nullable(),
  region: z.string().nullable(),
  verificationStatus: z.string().nullable(),
  savedAt: z.string(),
});

export const GetSavedItemsResponse = z.object({
  savedListings: z.array(SavedListingItem),
  savedSuppliers: z.array(SavedSupplierItem),
});

export const SaveSupplierParams = z.object({
  supplierId: z.string(),
});

export const SaveSupplierResponse = z.object({
  success: z.boolean(),
  saved: z.boolean(),
});

export const UnsaveSupplierParams = z.object({
  supplierId: z.string(),
});

export const UnsaveSupplierResponse = z.object({
  success: z.boolean(),
});

const SupportTicketItem = z.object({
  id: z.string(),
  subject: z.string(),
  description: z.string(),
  status: z.string(),
  adminNote: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const GetSupportTicketsResponse = z.object({
  tickets: z.array(SupportTicketItem),
});

export const CreateSupportTicketBody = z.object({
  subject: z.string().min(1),
  description: z.string().min(1),
});

export const CreateSupportTicketResponse = z.object({
  id: z.string(),
  subject: z.string(),
  status: z.string(),
  createdAt: z.string(),
});

export const CreateVerificationAppealBody = z.object({
  reason: z.string().min(1),
  documentUrls: z.array(z.string()).optional(),
});

export const CreateVerificationAppealResponse = z.object({
  id: z.string(),
  status: z.string(),
  createdAt: z.string(),
});
