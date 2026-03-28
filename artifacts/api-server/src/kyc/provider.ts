export type KycVerificationStatus = "pending" | "verified" | "failed" | "retry_required" | "under_review";

export interface KycSubmitInput {
  userId: string;
  idImageUrl?: string;
  selfieUrl?: string;
}

export interface KycSubmitResult {
  status: KycVerificationStatus;
  rejectionReason?: string;
}

export interface KycStatusResult {
  status: KycVerificationStatus;
  rejectionReason?: string;
  verifiedAt?: Date;
}

export interface KycProvider {
  submit(input: KycSubmitInput): Promise<KycSubmitResult>;
  getStatus(userId: string): Promise<KycStatusResult | null>;
}
