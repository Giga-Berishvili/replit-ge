import { useMutation, useQuery, type UseMutationOptions, type UseMutationResult, type UseQueryOptions } from "@tanstack/react-query";
import { customFetch } from "./custom-fetch";

type ErrorType<T> = T;

export type AddListingImageRequest = { url: string; sortOrder?: number };
export type AddListingImageResponse = { id: string; listingId: string; url: string; sortOrder?: number };
export type AddListingDocumentRequest = {
  url: string;
  fileName: string;
  documentType: "license" | "lab_result" | "veterinary_cert" | "food_safety_cert" | "analysis_report" | "other";
};
export type AddListingDocumentResponse = { id: string; listingId: string; url: string; fileName: string; documentType: string };
export type UpdateListingDraftRequest = {
  categoryId?: string;
  productName?: string;
  productId?: string;
  variety?: string;
  description?: string;
  regionId?: string;
  municipality?: string;
  deliveryType?: string;
  deliveryRegions?: string[];
  pricePerUnit?: number;
  unitType?: string;
  minOrderQty?: number;
  availableStock?: number;
  priceNegotiable?: boolean;
  supplyFrequency?: string;
  supplyQtyPerPeriod?: number;
  supplyNotes?: string;
  productionType?: string;
  feedType?: string;
  productionNotes?: string;
};
export type UpdateListingDraftResponse = { id: string; status: string; updatedAt: Date };

// ── Add listing image ────────────────────────────────────────────────────────
const addListingImageFn = (
  listingId: string,
  data: AddListingImageRequest,
  options?: RequestInit,
): Promise<AddListingImageResponse> =>
  customFetch<AddListingImageResponse>(`/api/listings/${listingId}/images`, {
    ...options,
    method: "POST",
    headers: { "Content-Type": "application/json", ...options?.headers },
    body: JSON.stringify(data),
  });

export const useAddListingImage = <TError = ErrorType<unknown>, TContext = unknown>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof addListingImageFn>>,
    TError,
    { listingId: string; data: AddListingImageRequest },
    TContext
  >;
}): UseMutationResult<
  Awaited<ReturnType<typeof addListingImageFn>>,
  TError,
  { listingId: string; data: AddListingImageRequest },
  TContext
> => {
  return useMutation({
    mutationFn: ({ listingId, data }) => addListingImageFn(listingId, data),
    ...options?.mutation,
  });
};

// ── Add listing document ─────────────────────────────────────────────────────
const addListingDocumentFn = (
  listingId: string,
  data: AddListingDocumentRequest,
  options?: RequestInit,
): Promise<AddListingDocumentResponse> =>
  customFetch<AddListingDocumentResponse>(`/api/listings/${listingId}/documents`, {
    ...options,
    method: "POST",
    headers: { "Content-Type": "application/json", ...options?.headers },
    body: JSON.stringify(data),
  });

export const useAddListingDocument = <TError = ErrorType<unknown>, TContext = unknown>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof addListingDocumentFn>>,
    TError,
    { listingId: string; data: AddListingDocumentRequest },
    TContext
  >;
}): UseMutationResult<
  Awaited<ReturnType<typeof addListingDocumentFn>>,
  TError,
  { listingId: string; data: AddListingDocumentRequest },
  TContext
> => {
  return useMutation({
    mutationFn: ({ listingId, data }) => addListingDocumentFn(listingId, data),
    ...options?.mutation,
  });
};

// ── PATCH listing draft (autosave) ───────────────────────────────────────────
const updateListingDraftFn = (
  listingId: string,
  data: UpdateListingDraftRequest,
  options?: RequestInit,
): Promise<UpdateListingDraftResponse> =>
  customFetch<UpdateListingDraftResponse>(`/api/listings/${listingId}/draft`, {
    ...options,
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...options?.headers },
    body: JSON.stringify(data),
  });

export const useUpdateListingDraft = <TError = ErrorType<unknown>, TContext = unknown>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof updateListingDraftFn>>,
    TError,
    { listingId: string; data: UpdateListingDraftRequest },
    TContext
  >;
}): UseMutationResult<
  Awaited<ReturnType<typeof updateListingDraftFn>>,
  TError,
  { listingId: string; data: UpdateListingDraftRequest },
  TContext
> => {
  return useMutation({
    mutationFn: ({ listingId, data }) => updateListingDraftFn(listingId, data),
    ...options?.mutation,
  });
};

// ── Archive listing ──────────────────────────────────────────────────────────
const archiveListingFn = (listingId: string, options?: RequestInit): Promise<{ id: string; status: string }> =>
  customFetch<{ id: string; status: string }>(`/api/listings/${listingId}/archive`, {
    ...options,
    method: "POST",
  });

export const useArchiveListing = <TError = ErrorType<unknown>, TContext = unknown>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof archiveListingFn>>,
    TError,
    { listingId: string },
    TContext
  >;
}): UseMutationResult<
  Awaited<ReturnType<typeof archiveListingFn>>,
  TError,
  { listingId: string },
  TContext
> => {
  return useMutation({
    mutationFn: ({ listingId }) => archiveListingFn(listingId),
    ...options?.mutation,
  });
};

// ── Request presigned upload URL ─────────────────────────────────────────────
export type RequestUploadUrlBody = { name: string; size: number; contentType: string };
export type RequestUploadUrlResponse = { uploadURL: string; objectPath: string };

const requestUploadUrlFn = (
  data: RequestUploadUrlBody,
  options?: RequestInit,
): Promise<RequestUploadUrlResponse> =>
  customFetch<RequestUploadUrlResponse>(`/api/storage/uploads/request-url`, {
    ...options,
    method: "POST",
    headers: { "Content-Type": "application/json", ...options?.headers },
    body: JSON.stringify(data),
  });

export const useRequestUploadUrl = <TError = ErrorType<unknown>, TContext = unknown>(options?: {
  mutation?: UseMutationOptions<
    Awaited<ReturnType<typeof requestUploadUrlFn>>,
    TError,
    RequestUploadUrlBody,
    TContext
  >;
}): UseMutationResult<
  Awaited<ReturnType<typeof requestUploadUrlFn>>,
  TError,
  RequestUploadUrlBody,
  TContext
> => {
  return useMutation({
    mutationFn: (data) => requestUploadUrlFn(data),
    ...options?.mutation,
  });
};

// ── Revise contract (buyer, in-place update when revision_requested) ──────────
export type ReviseContractRequest = {
  naturalLanguageRequest: string;
  productName?: string;
  quantity?: string;
  unit?: string;
  pricePerUnit?: string;
  deliverySchedule?: string;
  deliveryLocation?: string;
  paymentTerms?: string;
  draftGeorgian?: string;
};

const reviseContractFn = (
  contractId: string,
  data: ReviseContractRequest,
  options?: RequestInit,
): Promise<unknown> =>
  customFetch(`/api/contracts/${contractId}/revise`, {
    ...options,
    method: "POST",
    headers: { "Content-Type": "application/json", ...options?.headers },
    body: JSON.stringify(data),
  });

export const useReviseContract = <TError = ErrorType<unknown>, TContext = unknown>(options?: {
  mutation?: UseMutationOptions<unknown, TError, { contractId: string; data: ReviseContractRequest }, TContext>;
}): UseMutationResult<unknown, TError, { contractId: string; data: ReviseContractRequest }, TContext> => {
  return useMutation({
    mutationFn: ({ contractId, data }) => reviseContractFn(contractId, data),
    ...options?.mutation,
  });
};

// ── Dashboard stats ───────────────────────────────────────────────────────────
export type DashboardStats = {
  conversationCount: number;
  unreadMessageCount: number;
  unreadNotificationCount: number;
  pendingContractCount: number;
  listingCount: number;
  publishedListingCount: number;
  draftListingCount: number;
  savedListingCount: number;
  savedSuppliersCount: number;
  listingInquiryCount: number;
  verificationStatus: string;
};

// ── Phase 5: Saved Items ──────────────────────────────────────────────────────
export type SavedListing = {
  id: string; listingId: string; productName: string; farmerId: string;
  farmerName?: string | null; regionName?: string | null;
  pricePerUnit?: string | null; unitType?: string | null;
  imageUrl?: string | null; savedAt: string;
};
export type SavedSupplier = {
  id: string; supplierId: string; supplierName?: string | null;
  farmName?: string | null; region?: string | null;
  verificationStatus?: string | null; savedAt: string;
};
export type SavedItemsData = { savedListings: SavedListing[]; savedSuppliers: SavedSupplier[] };

export const getSavedItemsQueryKey = () => ["saved"] as const;
const getSavedItemsFn = (options?: RequestInit): Promise<SavedItemsData> =>
  customFetch<SavedItemsData>("/api/saved", options);
export const useGetSavedItems = <TError = ErrorType<unknown>>(options?: {
  query?: Omit<UseQueryOptions<SavedItemsData, TError>, "queryKey" | "queryFn">;
}) => useQuery<SavedItemsData, TError>({ queryKey: getSavedItemsQueryKey(), queryFn: () => getSavedItemsFn(), ...options?.query });

const saveSupplierFn = (supplierId: string, options?: RequestInit): Promise<{ success: boolean; saved: boolean }> =>
  customFetch(`/api/saved/suppliers/${supplierId}`, { ...options, method: "POST" });
export const useSaveSupplier = <TError = ErrorType<unknown>>(options?: {
  mutation?: UseMutationOptions<{ success: boolean; saved: boolean }, TError, string>;
}): UseMutationResult<{ success: boolean; saved: boolean }, TError, string> =>
  useMutation<{ success: boolean; saved: boolean }, TError, string>({ mutationFn: (supplierId) => saveSupplierFn(supplierId), ...options?.mutation });

const unsaveSupplierFn = (supplierId: string, options?: RequestInit): Promise<{ success: boolean }> =>
  customFetch(`/api/saved/suppliers/${supplierId}`, { ...options, method: "DELETE" });
export const useUnsaveSupplier = <TError = ErrorType<unknown>>(options?: {
  mutation?: UseMutationOptions<{ success: boolean }, TError, string>;
}): UseMutationResult<{ success: boolean }, TError, string> =>
  useMutation<{ success: boolean }, TError, string>({ mutationFn: (supplierId) => unsaveSupplierFn(supplierId), ...options?.mutation });

// ── Phase 5: Support Tickets ──────────────────────────────────────────────────
export type SupportTicket = {
  id: string; subject: string; description: string; status: string;
  adminNote?: string | null; createdAt: string; updatedAt: string;
};
export const getSupportTicketsQueryKey = () => ["support", "tickets"] as const;
const getSupportTicketsFn = (): Promise<{ tickets: SupportTicket[] }> =>
  customFetch<{ tickets: SupportTicket[] }>("/api/support/tickets");
export const useGetSupportTickets = <TError = ErrorType<unknown>>(options?: {
  query?: Omit<UseQueryOptions<{ tickets: SupportTicket[] }, TError>, "queryKey" | "queryFn">;
}) => useQuery({ queryKey: getSupportTicketsQueryKey(), queryFn: getSupportTicketsFn, ...options?.query });

export type CreateTicketInput = { subject: string; description: string };
const createSupportTicketFn = (data: CreateTicketInput): Promise<{ id: string; subject: string; status: string; createdAt: string }> =>
  customFetch("/api/support/tickets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
export const useCreateSupportTicket = <TError = ErrorType<unknown>>(options?: {
  mutation?: UseMutationOptions<{ id: string; subject: string; status: string; createdAt: string }, TError, CreateTicketInput>;
}): UseMutationResult<{ id: string; subject: string; status: string; createdAt: string }, TError, CreateTicketInput> =>
  useMutation({ mutationFn: createSupportTicketFn, ...options?.mutation });

// ── Phase 5: Verification Appeal ──────────────────────────────────────────────
export type AppealInput = { reason: string; documentUrls?: string[] };
const createVerificationAppealFn = (data: AppealInput): Promise<{ id: string; status: string; createdAt: string }> =>
  customFetch("/api/verification/appeal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
export const useCreateVerificationAppeal = <TError = ErrorType<unknown>>(options?: {
  mutation?: UseMutationOptions<{ id: string; status: string; createdAt: string }, TError, AppealInput>;
}): UseMutationResult<{ id: string; status: string; createdAt: string }, TError, AppealInput> =>
  useMutation({ mutationFn: createVerificationAppealFn, ...options?.mutation });

// ── Phase 5: Update User Profile ──────────────────────────────────────────────
export type UpdateProfileInput = { firstName?: string; lastName?: string; email?: string };
export type UpdateProfileResponse = { id: string; email?: string | null; firstName?: string | null; lastName?: string | null; role?: string | null };
const updateUserProfileFn = (data: UpdateProfileInput): Promise<UpdateProfileResponse> =>
  customFetch("/api/users/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
export const useUpdateUserProfile = <TError = ErrorType<unknown>>(options?: {
  mutation?: UseMutationOptions<UpdateProfileResponse, TError, UpdateProfileInput>;
}): UseMutationResult<UpdateProfileResponse, TError, UpdateProfileInput> =>
  useMutation({ mutationFn: updateUserProfileFn, ...options?.mutation });

// ── Phase 5: Review Eligibility ───────────────────────────────────────────────
export type ReviewEligibilityResponse = {
  eligible: boolean;
  reason?: string;
};

export const getReviewEligibilityQueryKey = (conversationId: string, revieweeId: string) =>
  ["reviews", "eligibility", conversationId, revieweeId] as const;

const getReviewEligibilityFn = (
  conversationId: string,
  revieweeId: string,
  options?: RequestInit,
): Promise<ReviewEligibilityResponse> =>
  customFetch<ReviewEligibilityResponse>(
    `/api/reviews/eligibility?conversationId=${encodeURIComponent(conversationId)}&revieweeId=${encodeURIComponent(revieweeId)}`,
    options,
  );

export const useReviewEligibility = <TError = ErrorType<unknown>>(
  conversationId: string | null | undefined,
  revieweeId: string | null | undefined,
  options?: {
    query?: Omit<UseQueryOptions<ReviewEligibilityResponse, TError>, "queryKey" | "queryFn">;
  },
) =>
  useQuery<ReviewEligibilityResponse, TError>({
    queryKey: getReviewEligibilityQueryKey(conversationId ?? "", revieweeId ?? ""),
    queryFn: () => getReviewEligibilityFn(conversationId!, revieweeId!),
    enabled: !!(conversationId && revieweeId),
    staleTime: 30_000,
    ...options?.query,
  });

// ── Bulk mark-all notifications read ─────────────────────────────────────────
export type MarkAllNotificationsReadResponse = { success: boolean; updatedCount: number };

const markAllNotificationsReadFn = (options?: RequestInit): Promise<MarkAllNotificationsReadResponse> =>
  customFetch<MarkAllNotificationsReadResponse>("/api/notifications/read-all", {
    ...options,
    method: "POST",
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
  });

export const useMarkAllNotificationsRead = <TError = ErrorType<unknown>>(options?: {
  mutation?: UseMutationOptions<MarkAllNotificationsReadResponse, TError, void>;
}): UseMutationResult<MarkAllNotificationsReadResponse, TError, void> => {
  return useMutation<MarkAllNotificationsReadResponse, TError, void>({
    mutationFn: () => markAllNotificationsReadFn(),
    ...options?.mutation,
  });
};

export const getDashboardStatsQueryKey = () => ["dashboard", "stats"] as const;

const getDashboardStatsFn = (options?: RequestInit): Promise<DashboardStats> =>
  customFetch<DashboardStats>("/api/dashboard/stats", options);

export const useGetDashboardStats = <TError = ErrorType<unknown>>(options?: {
  query?: Omit<UseQueryOptions<DashboardStats, TError>, "queryKey" | "queryFn">;
}) => {
  return useQuery<DashboardStats, TError>({
    queryKey: getDashboardStatsQueryKey(),
    queryFn: () => getDashboardStatsFn(),
    ...options?.query,
  });
};
