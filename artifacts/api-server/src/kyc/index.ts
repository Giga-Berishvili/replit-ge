export type { KycProvider, KycSubmitInput, KycSubmitResult, KycStatusResult, KycVerificationStatus } from "./provider";
export { MockKycProvider } from "./mockProvider";

import { MockKycProvider } from "./mockProvider";
import type { KycProvider } from "./provider";

export const kycProvider: KycProvider = new MockKycProvider();
