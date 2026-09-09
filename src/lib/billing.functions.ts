import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PLANS, type PlanId } from "@/lib/plans";

const orderInput = z.object({
  plan: z.enum(["pro", "business"]),
});

export interface CreateOrderResult {
  ok: boolean;
  error?: string;
  keyId?: string;
  orderId?: string;
  amount?: number;
  currency?: string;
  planName?: string;
}

export const createCheckoutOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => orderInput.parse(data))
  .handler(async ({ data, context }): Promise<CreateOrderResult> => {
    const keyId = process.env["RAZORPAY_KEY_ID"];
    const keySecret = process.env["RAZORPAY_KEY_SECRET"];
    if (!keyId || !keySecret) {
      return { ok: false, error: "Payments are not configured yet. Please try again later." };
    }

    const plan = PLANS[data.plan as PlanId];
    const receipt = `yc_${context.userId.slice(0, 8)}_${Date.now()}`;

    let orderId: string;
    try {
      const response = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        },
        body: JSON.stringify({
          amount: plan.amount,
          currency: "INR",
          receipt,
          notes: { user_id: context.userId, plan: plan.id },
        }),
      });
      if (!response.ok) throw new Error(`razorpay order failed ${response.status}`);
      const order = (await response.json()) as { id: string };
      orderId = order.id;
    } catch (error) {
      console.error("razorpay order error", error);
      return { ok: false, error: "We couldn't start the payment. Please try again." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: insertError } = await supabaseAdmin.from("payments").insert({
      user_id: context.userId,
      plan: plan.id,
      amount: plan.amount,
      currency: "INR",
      razorpay_order_id: orderId,
      status: "created",
    });
    if (insertError) {
      console.error("payment record error", insertError);
      return { ok: false, error: "We couldn't start the payment. Please try again." };
    }

    return {
      ok: true,
      keyId,
      orderId,
      amount: plan.amount,
      currency: "INR",
      planName: plan.name,
    };
  });

export const getPaymentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ orderId: z.string().min(3) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("payments")
      .select("status, plan")
      .eq("razorpay_order_id", data.orderId)
      .maybeSingle();
    return { status: row?.status ?? "unknown", plan: row?.plan ?? null };
  });
