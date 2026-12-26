import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface AccountProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  plan: string;
  credits: number;
}

export const getMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId, claims } = context;

    const { data, error: selectError } = await supabase
      .from("profiles")
      .select("id, email, full_name, plan, credits")
      .eq("id", userId)
      .maybeSingle();

    if (selectError) {
      console.error("profile lookup failed", { userId, error: selectError });
      throw new Error("Could not load your account. Please try again.");
    }
    if (data) return data as AccountProfile;

    const email = (claims as { email?: string } | null)?.email ?? null;
    const { data: created, error: insertError } = await supabase
      .from("profiles")
      .insert({ id: userId, email })
      .select("id, email, full_name, plan, credits")
      .single();

    if (insertError) {
      // Handle concurrent first-load profile creation cleanly.
      if (insertError.code === "23505") {
        const { data: retryData, error: retryError } = await supabase
          .from("profiles")
          .select("id, email, full_name, plan, credits")
          .eq("id", userId)
          .single();
        if (!retryError && retryData) return retryData as AccountProfile;
      }
      console.error("profile creation failed", { userId, error: insertError });
      throw new Error("Could not load your account. Please try again.");
    }
    return created as AccountProfile;
  });

export interface JobRecord {
  id: string;
  file_name: string | null;
  result_url: string | null;
  status: string;
  created_at: string;
}

export const listMyJobs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("jobs")
      .select("id, file_name, result_url, status, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(30);
    if (error) {
      console.error("jobs lookup failed", { userId: context.userId, error });
      throw new Error("Could not load processing history. Please try again.");
    }
    return (data ?? []) as JobRecord[];
  });
