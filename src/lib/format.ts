export function formatDateTime(d: Date) {
  return d.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
}

export const DELIVERY_LABEL = {
  LICENSE_KEY: "Instant",
  MANUAL: "Manual",
  SUPPLIER_API: "Automatic",
} as const;
