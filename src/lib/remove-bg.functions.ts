import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ACCEPTED_TYPES, MAX_FILE_BYTES } from "@/lib/plans";

const inputSchema = z.object({
  fileName: z.string().min(1).max(200),
  mimeType: z.string().refine((t) => ACCEPTED_TYPES.includes(t), {
    message: "Please upload a JPG, JPEG, PNG, or WEBP image.",
  }),
  // Base64 payload without the data-url prefix.
  data: z.string().min(16),
});

export interface RemoveBgResult {
  ok: boolean;
  resultUrl?: string;
  creditsLeft?: number;
  error?: string;
}

/** Pull the first plausible image URL / data URL out of an n8n response. */
function extractImage(payload: unknown): string | null {
  const seen = new Set<unknown>();
  const walk = (node: unknown, depth: number): string | null => {
    if (depth > 6 || node == null || seen.has(node)) return null;
    if (typeof node === "string") {
      if (node.startsWith("data:image/")) return node;
      if (/^https?:\/\/\S+$/i.test(node)) return node;
      if (node.length > 200 && /^[A-Za-z0-9+/=\s]+$/.test(node)) {
        return `data:image/png;base64,${node.replace(/\s/g, "")}`;
      }
      return null;
    }
    if (typeof node !== "object") return null;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = walk(item, depth + 1);
        if (found) return found;
      }
      return null;
    }
    const preferred = [
      "resultUrl",
      "result_url",
      "outputUrl",
      "output_url",
      "secure_url",
      "url",
      "image",
      "imageUrl",
      "data",
      "base64",
    ];
    const record = node as Record<string, unknown>;
    for (const key of preferred) {
      if (key in record) {
        const found = walk(record[key], depth + 1);
        if (found) return found;
      }
    }
    for (const value of Object.values(record)) {
      const found = walk(value, depth + 1);
      if (found) return found;
    }
    return null;
  };
  return walk(payload, 0);
}

export const removeBackground = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data, context }): Promise<RemoveBgResult> => {
    const { supabase, userId } = context;

    const bytes = Math.floor((data.data.length * 3) / 4);
    if (bytes > MAX_FILE_BYTES) {
      return { ok: false, error: "This image is too large. Please upload a smaller image." };
    }

    const webhookUrl = process.env["N8N_BG_REMOVE_WEBHOOK_URL"];
    if (!webhookUrl) {
      return {
        ok: false,
        error: "Background removal is temporarily unavailable. Please try again later.",
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: hasCredit, error: creditError } = await supabaseAdmin.rpc("consume_credit", {
      _user_id: userId,
      _amount: 1,
    });
    if (creditError) {
      return { ok: false, error: "We couldn't process your image right now. Please try again." };
    }
    if (!hasCredit) {
      return { ok: false, error: "You're out of credits. Upgrade your plan to keep going." };
    }

    const restore = async () => {
      await supabaseAdmin.rpc("restore_credit", { _user_id: userId, _amount: 1 });
    };

    const { data: job } = await supabase
      .from("jobs")
      .insert({ user_id: userId, file_name: data.fileName, status: "processing" })
      .select("id")
      .single();

    let resultUrl: string | null = null;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 120_000);
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          userId,
          fileName: data.fileName,
          mimeType: data.mimeType,
          imageBase64: data.data,
          dataUrl: `data:${data.mimeType};base64,${data.data}`,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok) throw new Error(`workflow responded ${response.status}`);

      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.startsWith("image/")) {
        const buffer = await response.arrayBuffer();
        const base64 = Buffer.from(buffer).toString("base64");
        resultUrl = `data:${contentType};base64,${base64}`;
      } else {
        const text = await response.text();
        let parsed: unknown = text;
        try {
          parsed = JSON.parse(text);
        } catch {
          /* keep raw text */
        }
        resultUrl = extractImage(parsed);
      }

      if (!resultUrl) throw new Error("workflow returned no image");
    } catch (error) {
      console.error("background removal failed", error);
      await restore();
      if (job?.id) {
        await supabase
          .from("jobs")
          .update({ status: "failed", error_message: "processing_failed" })
          .eq("id", job.id);
      }
      return { ok: false, error: "We couldn't process your image right now. Please try again." };
    }

    const storedUrl = resultUrl.startsWith("data:") ? null : resultUrl;
    if (job?.id) {
      await supabase
        .from("jobs")
        .update({ status: "completed", result_url: storedUrl })
        .eq("id", job.id);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("credits")
      .eq("id", userId)
      .maybeSingle();

    return { ok: true, resultUrl, creditsLeft: profile?.credits ?? 0 };
  });
