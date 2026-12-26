import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ACCEPTED_TYPES, MAX_FILE_BYTES } from "@/lib/plans";

const MAX_BASE64_LENGTH = Math.ceil((MAX_FILE_BYTES * 4) / 3) + 64;
const MAX_OUTPUT_BYTES = 25 * 1024 * 1024;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

const inputSchema = z.object({
  fileName: z.string().min(1).max(200),
  mimeType: z.string().refine((t) => ACCEPTED_TYPES.includes(t), {
    message: "Please upload a JPG, JPEG, PNG, or WEBP image.",
  }),
  // Base64 payload without the data-url prefix.
  data: z.string().min(16).max(MAX_BASE64_LENGTH),
});

export interface RemoveBgResult {
  ok: boolean;
  resultUrl?: string;
  creditsLeft?: number;
  error?: string;
}

function sanitizeFileName(raw: string): string {
  const withoutPath = raw.replace(/^.*[/\\]/, "");
  // eslint-disable-next-line no-control-regex
  const cleaned = withoutPath.replace(/[\x00-\x1f\x7f<>:"|?*]/g, "_").trim();
  return (cleaned || "image").slice(0, 180);
}

function decodedByteLength(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function hasValidImageMagicBytes(base64: string): boolean {
  try {
    const sample = base64.slice(0, 24);
    const padded = sample.slice(0, sample.length - (sample.length % 4));
    if (padded.length < 16) return false;
    const raw = atob(padded);
    const b0 = raw.charCodeAt(0);
    const b1 = raw.charCodeAt(1);
    const b2 = raw.charCodeAt(2);
    const b3 = raw.charCodeAt(3);

    // JPEG: FF D8 FF
    if (b0 === 0xff && b1 === 0xd8 && b2 === 0xff) return true;
    // PNG: 89 50 4E 47
    if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47) return true;
    // WEBP: RIFF....WEBP
    if (
      raw.length >= 12 &&
      raw.slice(0, 4) === "RIFF" &&
      raw.slice(8, 12) === "WEBP"
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/** Pull the first plausible image URL / data URL out of an n8n response. */
function extractImage(payload: unknown): string | null {
  const seen = new Set<unknown>();
  const preferred = [
    "resultUrl",
    "result_url",
    "outputUrl",
    "output_url",
    "secure_url",
    "imageUrl",
    "image",
    "url",
    "data",
    "base64",
  ];

  const walk = (node: unknown, depth: number, fromPreferred: boolean): string | null => {
    if (depth > 6 || node == null || seen.has(node)) return null;
    if (typeof node === "string") {
      if (node.startsWith("data:image/")) return node;
      if (fromPreferred && /^https:\/\/\S+$/i.test(node)) return node;
      if (node.length > 200 && /^[A-Za-z0-9+/=\s]+$/.test(node)) {
        return `data:image/png;base64,${node.replace(/\s/g, "")}`;
      }
      return null;
    }
    if (typeof node !== "object") return null;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = walk(item, depth + 1, fromPreferred);
        if (found) return found;
      }
      return null;
    }
    const record = node as Record<string, unknown>;
    for (const key of preferred) {
      if (key in record) {
        const found = walk(record[key], depth + 1, true);
        if (found) return found;
      }
    }
    for (const value of Object.values(record)) {
      const found = walk(value, depth + 1, false);
      if (found) return found;
    }
    return null;
  };

  return walk(payload, 0, false);
}

export const removeBackground = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data, context }): Promise<RemoveBgResult> => {
    const { supabase, userId } = context;

    const normalizedBase64 = data.data.replace(/\s/g, "");
    if (!BASE64_PATTERN.test(normalizedBase64)) {
      return { ok: false, error: "Invalid image data. Please upload a valid image file." };
    }

    const bytes = decodedByteLength(normalizedBase64);
    if (bytes === 0) {
      return { ok: false, error: "The selected image appears to be empty." };
    }
    if (bytes > MAX_FILE_BYTES) {
      return { ok: false, error: "This image is too large. Please upload a smaller image." };
    }
    if (!hasValidImageMagicBytes(normalizedBase64)) {
      return { ok: false, error: "Please upload a valid JPG, JPEG, PNG, or WEBP image." };
    }

    const webhookUrl = process.env["N8N_BG_REMOVE_WEBHOOK_URL"];
    if (!webhookUrl) {
      return {
        ok: false,
        error: "Background removal is temporarily unavailable. Please try again later.",
      };
    }

    const fileName = sanitizeFileName(data.fileName);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: hasCredit, error: creditError } = await supabaseAdmin.rpc("consume_credit", {
      _user_id: userId,
      _amount: 1,
    });
    if (creditError) {
      console.error("consume_credit failed", { userId, error: creditError });
      return { ok: false, error: "We couldn't process your image right now. Please try again." };
    }
    if (!hasCredit) {
      return { ok: false, error: "You're out of credits. Upgrade your plan to keep going." };
    }

    const restore = async (jobId: string | null) => {
      const { error: restoreError } = await supabaseAdmin.rpc("restore_credit", {
        _user_id: userId,
        _amount: 1,
      });
      if (restoreError) {
        console.error("CRITICAL: restore_credit failed", { userId, jobId, error: restoreError });
      }
    };

    const { data: job, error: jobInsertError } = await supabase
      .from("jobs")
      .insert({ user_id: userId, file_name: fileName, status: "processing" })
      .select("id")
      .single();
    if (jobInsertError) {
      console.error("job insert failed", { userId, error: jobInsertError });
    }
    const jobId = job?.id ?? null;

    let resultUrl: string | null = null;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120_000);
    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          userId,
          fileName,
          mimeType: data.mimeType,
          imageBase64: normalizedBase64,
          dataUrl: `data:${data.mimeType};base64,${normalizedBase64}`,
        }),
        signal: controller.signal,
      });

      if (!response.ok) throw new Error(`workflow responded ${response.status}`);

      const rawContentType = response.headers.get("content-type") ?? "";
      const cleanMime = rawContentType.split(";")[0]?.trim().toLowerCase() ?? "";
      if (cleanMime.startsWith("image/")) {
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength > MAX_OUTPUT_BYTES) {
          throw new Error(`workflow output exceeded max size (${buffer.byteLength})`);
        }
        const base64 = arrayBufferToBase64(buffer);
        resultUrl = `data:${cleanMime};base64,${base64}`;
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
      console.error("background removal failed", { userId, jobId, error });
      await restore(jobId);
      if (jobId) {
        const { error: failUpdateError } = await supabase
          .from("jobs")
          .update({ status: "failed", error_message: "processing_failed" })
          .eq("id", jobId)
          .eq("user_id", userId);
        if (failUpdateError) {
          console.error("job fail update error", { userId, jobId, error: failUpdateError });
        }
      }
      return { ok: false, error: "We couldn't process your image right now. Please try again." };
    } finally {
      clearTimeout(timeout);
    }

    const storedUrl = resultUrl.startsWith("https://") ? resultUrl : null;
    if (jobId) {
      const { error: completeUpdateError } = await supabase
        .from("jobs")
        .update({ status: "completed", result_url: storedUrl })
        .eq("id", jobId)
        .eq("user_id", userId);
      if (completeUpdateError) {
        console.error("job complete update error", { userId, jobId, error: completeUpdateError });
      }
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("credits")
      .eq("id", userId)
      .maybeSingle();

    return { ok: true, resultUrl, creditsLeft: profile?.credits ?? 0 };
  });
