const LABELS: Record<string, string> = {
  block: "Blocked",
  unblock: "Unblocked",
  remove: "Removed",
  restore: "Restored",
  approveVendor: "Approved",
  rejectVendor: "Rejected",
};

/** Shows the result of the last action, passed back in the address (?done= or ?error=). */
export function Notice({ done, error }: { done?: string; error?: string }) {
  if (error)
    return (
      <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
        {error}
      </p>
    );
  if (done) {
    const [action, ...rest] = done.split(" · ");
    return (
      <p role="status" className="mb-4 rounded-lg bg-ok-bg p-3 text-sm text-ok">
        {LABELS[action] ? `${LABELS[action]}: ${rest.join(" · ")}` : done}
      </p>
    );
  }
  return null;
}
