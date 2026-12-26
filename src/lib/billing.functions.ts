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
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`,
        },
        body: JSON.stringify({
          amount: plan.amount,
          currency: "INR",
          receipt,
          notes: { user_id: context.userId, plan: plan.id },
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`razorpay order failed ${response.status}`);
      const order = (await response.json()) as { id: string };
      if (!order.id) throw new Error("razorpay order response missing id");
      orderId = order.id;
    } catch (error) {
      console.error("razorpay order error", error);
      return { ok: false, error: "We couldn't start the payment. Please try again." };
    } finally {
      clearTimeout(timeout);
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
      console.error("payment record error", { orderId, userId: context.userId, error: insertError });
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
  .inputValidator((data: unknown) => z.object({ orderId: z.string().min(3).max(100) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("payments")
      .select("status, plan")
      .eq("razorpay_order_id", data.orderId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) {
      console.error("payment status lookup failed", {
        orderId: data.orderId,
        userId: context.userId,
        error,
      });
      throw new Error("Could not verify payment status right now.");
    }
    return { status: row?.status ?? "unknown", plan: row?.plan ?? null };
  });
