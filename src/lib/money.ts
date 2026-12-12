/** Money is always integer cents in Eastern Caribbean dollars. */
export const formatEC = (cents: number) =>
  "EC$ " + (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
