import type { EssentialsOrderStatus } from "@/utils/api";

/** Bootstrap badge tone per status, same idea as the Originals desk. */
export const ESSENTIALS_ORDER_TONE: Record<EssentialsOrderStatus, string> = {
  pending_payment: "light text-dark",
  paid: "primary",
  packed: "info",
  shipped: "warning",
  ready: "warning",
  delivered: "success",
  collected: "success",
  cancelled: "secondary",
  refunded: "danger",
};

export const EMAIL_LABEL: Record<string, string> = {
  confirmed: "Receipt",
  new_order: "Staff alert",
  shipped: "On its way",
  ready: "Ready to collect",
  completed: "Thank you",
};
