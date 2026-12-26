import { createFileRoute } from "@tanstack/react-router";
import { PLANS, type PlanId } from "@/lib/plans";

interface RazorpayEntity {
  id?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  notes?: Record<string, string>;
}

interface RazorpayEvent {
  event?: string;
  payload?: {
    payment?: { entity?: RazorpayEntity };
    order?: { entity?: RazorpayEntity };
    refund?: { entity?: RazorpayEntity };
  };
}

async function computeHmacSha256Hex(secret: string, body: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
  return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqualHex(a: string, b: string): boolean {
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  if (left.length === 0 || left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

function isPaidPlan(plan: string): plan is Exclude<PlanId, "free"> {
  return plan === "pro" || plan === "business";
}

export const Route = createFileRoute("/api/public/razorpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["RAZORPAY_WEBHOOK_SECRET"];
        if (!secret) return new Response("Not configured", { status: 503 });

        const signature = request.headers.get("x-razorpay-signature") ?? "";
        if (!signature) return new Response("Invalid signature", { status: 401 });

        const body = await request.text();
        const expected = await computeHmacSha256Hex(secret, body);
        if (!safeEqualHex(signature, expected)) {
          return new Response("Invalid signature", { status: 401 });
        }

        let event: RazorpayEvent;
        try {
          event = JSON.parse(body) as RazorpayEvent;
        } catch {
          return new Response("Bad payload", { status: 400 });
        }

        const payment = event.payload?.payment?.entity;
        const orderId = payment?.order_id ?? event.payload?.order?.entity?.id;
        if (!orderId) return new Response("ok");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: record, error: lookupError } = await supabaseAdmin
          .from("payments")
          .select("id, user_id, plan, amount, currency, status, credits_granted")
          .eq("razorpay_order_id", orderId)
          .maybeSingle();

        if (lookupError) {
          console.error("webhook payment lookup failed", { orderId, error: lookupError });
          return new Response("Lookup error", { status: 500 });
        }
        if (!record) return new Response("ok");

        const name = event.event ?? "";

        if (name === "payment.captured" || name === "order.paid") {
          if (!isPaidPlan(record.plan)) {
            console.error("webhook unexpected plan", { orderId, plan: record.plan });
            return new Response("Invalid plan", { status: 400 });
          }

          if (
            typeof payment?.amount === "number" &&
            payment.amount !== record.amount
          ) {
            console.error("webhook amount mismatch", {
              orderId,
              expected: record.amount,
              received: payment.amount,
            });
            return new Response("Amount mismatch", { status: 400 });
          }

          if (
            typeof payment?.currency === "string" &&
            payment.currency.toUpperCase() !== record.currency.toUpperCase()
          ) {
            console.error("webhook currency mismatch", {
              orderId,
              expected: record.currency,
              received: payment.currency,
            });
            return new Response("Currency mismatch", { status: 400 });
          }

          // Idempotency: atomically claim the payment row BEFORE granting credits so
          // concurrent payment.captured / order.paid webhooks can never double-credit.
          if (
            record.status === "paid" ||
            record.status === "refunded" ||
            record.credits_granted > 0
          ) {
            return new Response("ok");
          }

          const plan = PLANS[record.plan];
          const { data: claimed, error: claimError } = await supabaseAdmin
            .from("payments")
            .update({
              status: "paid",
              credits_granted: plan.credits,
              razorpay_payment_id: payment?.id ?? null,
            })
            .eq("id", record.id)
            .neq("status", "paid")
            .neq("status", "refunded")
            .eq("credits_granted", 0)
            .select("id")
            .maybeSingle();

          if (claimError) {
            console.error("webhook payment claim failed", { orderId, error: claimError });
            return new Response("Claim error", { status: 500 });
          }
          if (!claimed) return new Response("ok");

          const { error: creditError } = await supabaseAdmin.rpc("restore_credit", {
            _user_id: record.user_id,
            _amount: plan.credits,
          });
          if (creditError) {
            console.error("webhook credit grant failed; rolling back claim", {
              orderId,
              userId: record.user_id,
              error: creditError,
            });
            await supabaseAdmin
              .from("payments")
              .update({ status: record.status, credits_granted: 0 })
              .eq("id", record.id);
            return new Response("Credit grant error", { status: 500 });
          }

          const { error: planError } = await supabaseAdmin
            .from("profiles")
            .update({ plan: plan.id })
            .eq("id", record.user_id);
          if (planError) {
            console.error("webhook plan update failed", {
              orderId,
              userId: record.user_id,
              plan: plan.id,
              error: planError,
            });
          }

          return new Response("ok");
        }

        if (name === "payment.failed") {
          const { error: failError } = await supabaseAdmin
            .from("payments")
            .update({ status: "failed", razorpay_payment_id: payment?.id ?? null })
            .eq("id", record.id)
            .neq("status", "paid")
            .neq("status", "refunded");
          if (failError) {
            console.error("webhook failed-status update error", { orderId, error: failError });
            return new Response("Update error", { status: 500 });
          }
          return new Response("ok");
        }

        if (name === "refund.processed") {
          const { error: refundError } = await supabaseAdmin
            .from("payments")
            .update({ status: "refunded" })
            .eq("id", record.id);
          if (refundError) {
            console.error("webhook refund update error", { orderId, error: refundError });
            return new Response("Update error", { status: 500 });
          }
          return new Response("ok");
        }

        return new Response("ok");
      },
    },
  },
});
