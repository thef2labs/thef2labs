const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

export function formatInr(amountInPaise: number): string {
  if (!Number.isSafeInteger(amountInPaise) || amountInPaise < 0) {
    throw new RangeError("Amount must be a non-negative integer number of paise.");
  }

  return inrFormatter.format(amountInPaise / 100);
}
