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

    const { data } = await supabase
      .from("profiles")
      .select("id, email, full_name, plan, credits")
      .eq("id", userId)
      .maybeSingle();

    if (data) return data as AccountProfile;

    const email = (claims as { email?: string } | null)?.email ?? null;
    const { data: created, error } = await supabase
      .from("profiles")
      .insert({ id: userId, email })
      .select("id, email, full_name, plan, credits")
      .single();

    if (error) throw new Error("Could not load your account. Please try again.");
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
    const { data } = await context.supabase
      .from("jobs")
      .select("id, file_name, result_url, status, created_at")
      .order("created_at", { ascending: false })
      .limit(30);
    return (data ?? []) as JobRecord[];
  });
