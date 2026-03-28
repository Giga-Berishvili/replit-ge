import type { KycProvider, KycSubmitInput, KycSubmitResult, KycStatusResult } from "./provider";

export class MockKycProvider implements KycProvider {
  async submit(_input: KycSubmitInput): Promise<KycSubmitResult> {
    return { status: "pending" };
  }

  async getStatus(_userId: string): Promise<KycStatusResult | null> {
    return { status: "pending" };
  }
}
