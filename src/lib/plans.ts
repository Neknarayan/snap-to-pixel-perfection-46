export type PlanId = "free" | "pro" | "business";

export interface Plan {
  id: PlanId;
  name: string;
  /** Price in paise (INR minor unit). 0 = free. */
  amount: number;
  priceLabel: string;
  period: string;
  credits: number;
  tagline: string;
  features: string[];
  recommended?: boolean;
}

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    amount: 0,
    priceLabel: "₹0",
    period: "forever",
    credits: 5,
    tagline: "Try it out, no card needed.",
    features: [
      "5 background removals",
      "Standard processing speed",
      "Transparent PNG download",
      "Web upload up to 10 MB",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    amount: 49900,
    priceLabel: "₹499",
    period: "per month",
    credits: 300,
    tagline: "For creators and sellers who ship daily.",
    recommended: true,
    features: [
      "300 background removals a month",
      "Faster processing queue",
      "Processing history",
      "Priority email support",
      "Transparent PNG download",
    ],
  },
  business: {
    id: "business",
    name: "Business",
    amount: 149900,
    priceLabel: "₹1,499",
    period: "per month",
    credits: 2000,
    tagline: "High volume catalogues and teams.",
    features: [
      "2,000 background removals a month",
      "Priority processing",
      "Processing history and exports",
      "API access on request",
      "Dedicated support",
    ],
  },
};

export const PAID_PLANS = [PLANS.pro, PLANS.business];
export const PLAN_LIST = [PLANS.free, PLANS.pro, PLANS.business];
