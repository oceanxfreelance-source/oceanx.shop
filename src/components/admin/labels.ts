export const ACTION_LABELS: Record<string, string> = {
  publish_product: "Publish product", change_price: "Price change", publish_campaign: "Marketing campaign", issue_refund: "Refund",
  delete_product: "Archive product", send_customer_email: "Customer email", other: "Other",
};

export const MODELS = ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-2"] as const;
