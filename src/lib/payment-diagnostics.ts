export class PaymentProviderError extends Error {
  constructor(public readonly status: number | null, public readonly category: "authentication" | "rejected" | "rate_limited" | "unavailable" | "connection") {
    super(status === null ? "Payment provider connection failed." : `Payment provider request failed (${status}).`);
  }
}

/** An allowlist for logs/API diagnostics; never include provider bodies or credentials. */
export function paymentFailure(error: unknown) {
  return error instanceof PaymentProviderError ? { category: error.category, providerStatus: error.status } : { category: "configuration_or_verification", providerStatus: null };
}
