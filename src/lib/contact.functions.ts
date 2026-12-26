import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const contactSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name.").max(120),
  email: z.string().trim().email("Please enter a valid email address.").max(200),
  message: z
    .string()
    .trim()
    .min(10, "Please include a short message (at least 10 characters).")
    .max(4000),
});

export interface ContactResult {
  ok: boolean;
  error?: string;
}

export const submitContactMessage = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => contactSchema.parse(data))
  .handler(async ({ data }): Promise<ContactResult> => {
    const webhookUrl = process.env["CONTACT_WEBHOOK_URL"];
    if (!webhookUrl) {
      return {
        ok: false,
        error: "Support messaging is not configured yet. Please check back soon.",
      };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          message: data.message,
          submittedAt: new Date().toISOString(),
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        console.error("contact webhook failed", { status: response.status });
        return { ok: false, error: "We couldn't send your message. Please try again later." };
      }
      return { ok: true };
    } catch (error) {
      console.error("contact submission error", error);
      return { ok: false, error: "We couldn't send your message. Please try again later." };
    } finally {
      clearTimeout(timeout);
    }
  });
