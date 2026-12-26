import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Download,
  History,
  Loader2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/page-shell";
import { RemoveBgTool } from "@/components/remove-bg-tool";
import { getMyProfile, listMyJobs } from "@/lib/account.functions";
import { getPaymentStatus } from "@/lib/billing.functions";
import { PLANS, type PlanId } from "@/lib/plans";

const searchSchema = z.object({
  order_id: z.string().min(3).max(100).optional(),
});

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Your YouCut AI Dashboard" },
      {
        name: "description",
        content:
          "See your remaining credits, current plan and background removal history, and process new images.",
      },
      { property: "og:title", content: "Your YouCut AI Dashboard" },
      {
        property: "og:description",
        content: "Credits, plan and background removal history in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { order_id: orderId } = Route.useSearch();
  const queryClient = useQueryClient();
  const fetchProfile = useServerFn(getMyProfile);
  const fetchJobs = useServerFn(listMyJobs);
  const fetchPaymentStatus = useServerFn(getPaymentStatus);

  const profile = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: () => fetchJobs() });
  const payment = useQuery({
    queryKey: ["payment-status", orderId],
    queryFn: () => fetchPaymentStatus({ data: { orderId: orderId ?? "" } }),
    enabled: Boolean(orderId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === "paid" || status === "failed" || status === "refunded") return false;
      return 3000;
    },
  });

  useEffect(() => {
    if (payment.data?.status === "paid") {
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
    }
  }, [payment.data?.status, queryClient]);

  const plan = PLANS[(profile.data?.plan ?? "free") as PlanId] ?? PLANS.free;

  return (
    <PageShell>
      <section className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">{profile.data?.email ?? ""}</p>

        {orderId ? (
          <div
            role="status"
            className={`mt-6 flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${
              payment.data?.status === "paid"
                ? "border-primary/30 bg-primary/10 text-primary"
                : payment.data?.status === "failed"
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : "border-border bg-muted/50 text-foreground"
            }`}
          >
            {payment.data?.status === "paid" ? (
              <>
                <CheckCircle2 className="size-4 shrink-0" />
                <span>Payment confirmed. Your credits have been added to your account.</span>
              </>
            ) : payment.data?.status === "failed" ? (
              <>
                <AlertCircle className="size-4 shrink-0" />
                <span>Your payment failed. No credits were charged.</span>
              </>
            ) : (
              <>
                <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
                <span>Verifying your payment… credits will appear here as soon as it clears.</span>
              </>
            )}
          </div>
        ) : null}

        {profile.isError ? (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              Couldn&apos;t load your account details.
            </span>
            <Button variant="outline" size="sm" onClick={() => void profile.refetch()}>
              Retry
            </Button>
          </div>
        ) : null}

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="card-soft p-5">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Sparkles className="size-4" /> Credits left
            </p>
            <p className="mt-2 font-display text-3xl font-bold">
              {profile.isLoading ? "—" : profile.isError ? "—" : (profile.data?.credits ?? 0)}
            </p>
          </div>
          <div className="card-soft p-5">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <CreditCard className="size-4" /> Current plan
            </p>
            <p className="mt-2 font-display text-3xl font-bold">
              {profile.isError ? "—" : plan.name}
            </p>
          </div>
          <div className="card-soft flex flex-col justify-between p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Need more?
            </p>
            <Button className="mt-3" asChild>
              <Link to="/pricing">Upgrade plan</Link>
            </Button>
          </div>
        </div>

        <div className="mt-10">
          <h2 className="text-xl font-semibold">Remove a background</h2>
          <div className="mt-4">
            <RemoveBgTool />
          </div>
        </div>

        <div className="mt-12">
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <History className="size-5" /> Processing history
          </h2>
          <div className="card-soft mt-4 divide-y divide-border">
            {jobs.isLoading ? (
              <p className="p-5 text-sm text-muted-foreground">Loading…</p>
            ) : jobs.isError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm text-destructive"
              >
                <span>Couldn&apos;t load your processing history.</span>
                <Button variant="outline" size="sm" onClick={() => void jobs.refetch()}>
                  Retry
                </Button>
              </div>
            ) : (jobs.data?.length ?? 0) === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">
                No images processed yet. Upload one above to get started.
              </p>
            ) : (
              jobs.data?.map((job) => {
                const safeDownloadUrl =
                  job.result_url && job.result_url.startsWith("https://") ? job.result_url : null;
                return (
                  <div key={job.id} className="flex items-center justify-between gap-4 p-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{job.file_name ?? "Image"}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(job.created_at).toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {safeDownloadUrl ? (
                        <Button variant="ghost" size="sm" asChild className="gap-1">
                          <a href={safeDownloadUrl} target="_blank" rel="noopener noreferrer">
                            <Download className="size-3.5" /> PNG
                          </a>
                        </Button>
                      ) : null}
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          job.status === "completed"
                            ? "bg-primary/15 text-primary"
                            : job.status === "failed"
                              ? "bg-destructive/10 text-destructive"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
