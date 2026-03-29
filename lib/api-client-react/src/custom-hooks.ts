import { useMutation, useQuery, type UseMutationOptions, type UseMutationResult, type UseQueryOptions } from "@tanstack/react-query";
import { customFetch } from "./custom-fetch";

type ErrorType<T> = T;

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
