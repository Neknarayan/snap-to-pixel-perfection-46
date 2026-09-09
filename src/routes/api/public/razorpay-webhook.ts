import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";
import { PLANS, type PlanId } from "@/lib/plans";

interface RazorpayEntity {
  id?: string;
  order_id?: string;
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

export const Route = createFileRoute("/api/public/razorpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["RAZORPAY_WEBHOOK_SECRET"];
        if (!secret) return new Response("Not configured", { status: 503 });

        const signature = request.headers.get("x-razorpay-signature") ?? "";
        const body = await request.text();
        const expected = createHmac("sha256", secret).update(body).digest("hex");

        const sigBuf = Buffer.from(signature, "utf8");
        const expBuf = Buffer.from(expected, "utf8");
        if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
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
        const { data: record } = await supabaseAdmin
          .from("payments")
          .select("id, user_id, plan, status, credits_granted")
          .eq("razorpay_order_id", orderId)
          .maybeSingle();

        if (!record) return new Response("ok");

        const name = event.event ?? "";

        if (name === "payment.captured" || name === "order.paid") {
          // Idempotency: credits are granted exactly once per order.
          if (record.status === "paid" || record.credits_granted > 0) {
            return new Response("ok");
          }
          const plan = PLANS[record.plan as PlanId] ?? PLANS.free;
          const { data: profile } = await supabaseAdmin
            .from("profiles")
            .select("credits")
            .eq("id", record.user_id)
            .maybeSingle();

          await supabaseAdmin
            .from("profiles")
            .update({ plan: plan.id, credits: (profile?.credits ?? 0) + plan.credits })
            .eq("id", record.user_id);

          await supabaseAdmin
            .from("payments")
            .update({
              status: "paid",
              credits_granted: plan.credits,
              razorpay_payment_id: payment?.id ?? null,
            })
            .eq("id", record.id)
            .eq("status", record.status);

          return new Response("ok");
        }

        if (name === "payment.failed") {
          await supabaseAdmin
            .from("payments")
            .update({ status: "failed", razorpay_payment_id: payment?.id ?? null })
            .eq("id", record.id)
            .neq("status", "paid");
          return new Response("ok");
        }

        if (name.startsWith("refund.")) {
          await supabaseAdmin
            .from("payments")
            .update({ status: "refunded" })
            .eq("id", record.id);
          return new Response("ok");
        }

        return new Response("ok");
      },
    },
  },
});
