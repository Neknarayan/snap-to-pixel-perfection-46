import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/page-shell";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — YouCut AI" },
      {
        name: "description",
        content:
          "The terms that apply when you use YouCut AI for background removal, including credits, plans and acceptable use.",
      },
      { property: "og:title", content: "Terms of Service — YouCut AI" },
      {
        property: "og:description",
        content: "Terms covering credits, plans and acceptable use of YouCut AI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Terms,
});

function Terms() {
  return (
    <PageShell>
      <article className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl font-bold">Terms of Service</h1>

        <h2 className="mt-10 text-2xl font-semibold">Using the service</h2>
        <p className="mt-3 text-muted-foreground">
          YouCut AI removes backgrounds from images you upload. You must have the right to use every
          image you process, and you must not upload unlawful or infringing content.
        </p>

        <h2 className="mt-10 text-2xl font-semibold">Credits and plans</h2>
        <p className="mt-3 text-muted-foreground">
          Each successful background removal uses one credit. If processing fails on our side, the
          credit is returned to your balance automatically. Paid plans add credits once payment is
          verified.
        </p>

        <h2 className="mt-10 text-2xl font-semibold">Payments and refunds</h2>
        <p className="mt-3 text-muted-foreground">
          Prices are in Indian Rupees and processed through Razorpay. If a charge looks wrong,
          contact us and we will review it.
        </p>

        <h2 className="mt-10 text-2xl font-semibold">Availability</h2>
        <p className="mt-3 text-muted-foreground">
          We work to keep the service running, but processing depends on third-party AI services and
          may occasionally be unavailable.
        </p>
      </article>
    </PageShell>
  );
}
