import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/page-shell";
import { PLAN_LIST, type PlanId } from "@/lib/plans";
import { createCheckoutOrder } from "@/lib/billing.functions";
import { useSession } from "@/hooks/use-session";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "YouCut AI Pricing — Plans from ₹0" },
      {
        name: "description",
        content:
          "Simple INR pricing for AI background removal. Start free with 5 removals, or pick Pro and Business plans with higher monthly limits.",
      },
      { property: "og:title", content: "YouCut AI Pricing — Plans from ₹0" },
      {
        property: "og:description",
        content: "Free, Pro and Business plans for one-click AI background removal.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Pricing,
});

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function Pricing() {
  const { user } = useSession();
  const navigate = useNavigate();
  const startOrder = useServerFn(createCheckoutOrder);
  const [busy, setBusy] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function buy(plan: PlanId) {
    setError(null);
    setNotice(null);
    if (!user) {
      navigate({ to: "/auth", search: { mode: "signup" } });
      return;
    }
    setBusy(plan);
    try {
      const loaded = await loadRazorpay();
      if (!loaded) {
        setError("Connection failed. Please check your internet connection and try again.");
        return;
      }
      const order = await startOrder({ data: { plan: plan as "pro" | "business" } });
      if (!order.ok || !order.orderId || !window.Razorpay) {
        setError(order.error ?? "We couldn't start the payment. Please try again.");
        return;
      }
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "YouCut AI",
        description: `${order.planName} plan`,
        order_id: order.orderId,
        prefill: { email: user.email },
        theme: { color: "#12b5a5" },
        handler: () => {
          setNotice(
            "Payment received. Your credits appear in the dashboard as soon as it is verified.",
          );
          navigate({ to: "/dashboard" });
        },
      });
      checkout.open();
    } catch (err) {
      console.error(err);
      setError("We couldn't start the payment. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <PageShell>
      <section className="surface-hero px-4 py-16 text-center">
        <h1 className="text-4xl font-bold sm:text-5xl">Simple pricing, in rupees</h1>
        <p className="mx-auto mt-4 max-w-xl opacity-85">
          Pay only for what you need. Every plan produces the same clean transparent PNGs.
        </p>
      </section>

      <section className="mx-auto -mt-10 max-w-6xl px-4 pb-20">
        <div className="grid gap-6 lg:grid-cols-3">
          {PLAN_LIST.map((plan) => (
            <div
              key={plan.id}
              className={`card-soft relative flex flex-col p-7 ${
                plan.recommended ? "ring-2 ring-primary" : ""
              }`}
            >
              {plan.recommended ? (
                <span className="absolute -top-3 left-7 inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                  <Sparkles className="size-3" /> Recommended
                </span>
              ) : null}
              <h2 className="font-display text-xl font-bold">{plan.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{plan.tagline}</p>
              <p className="mt-5">
                <span className="font-display text-4xl font-bold">{plan.priceLabel}</span>
                <span className="ml-2 text-sm text-muted-foreground">{plan.period}</span>
              </p>
              <p className="mt-2 text-sm font-medium text-primary">
                {plan.credits.toLocaleString("en-IN")} background removals
              </p>
              <ul className="mt-6 flex-1 space-y-3 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span className="text-muted-foreground">{feature}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-7">
                {plan.id === "free" ? (
                  <Button variant="outline" className="w-full" asChild>
                    <Link to="/auth" search={{ mode: "signup" }}>
                      Start free
                    </Link>
                  </Button>
                ) : (
                  <Button
                    className="w-full"
                    onClick={() => buy(plan.id)}
                    disabled={busy === plan.id}
                  >
                    {busy === plan.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      `Get ${plan.name}`
                    )}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        {error ? <p className="mt-6 text-center text-sm text-destructive">{error}</p> : null}
        {notice ? <p className="mt-6 text-center text-sm text-primary">{notice}</p> : null}

        <p className="mt-10 text-center text-sm text-muted-foreground">
          Payments are processed securely by Razorpay. Credits are added once the payment is
          verified.
        </p>
      </section>
    </PageShell>
  );
}
