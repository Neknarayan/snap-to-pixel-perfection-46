import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/page-shell";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — YouCut AI" },
      {
        name: "description",
        content:
          "How YouCut AI handles your uploaded images, account details and payment information.",
      },
      { property: "og:title", content: "Privacy Policy — YouCut AI" },
      {
        property: "og:description",
        content: "How YouCut AI handles uploaded images, accounts and payments.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <PageShell>
      <article className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl font-bold">Privacy Policy</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          This policy explains what YouCut AI collects and why.
        </p>

        <h2 className="mt-10 text-2xl font-semibold">Images you upload</h2>
        <p className="mt-3 text-muted-foreground">
          Images are sent to our secure processing workflow purely to remove the background. They
          are not sold, published or used to train models. Processed results are kept only as long
          as needed to deliver your download and history.
        </p>

        <h2 className="mt-10 text-2xl font-semibold">Account information</h2>
        <p className="mt-3 text-muted-foreground">
          We store your email address, plan and remaining credits so you can sign in and use the
          service. Passwords are stored only as secure hashes by our authentication provider.
        </p>

        <h2 className="mt-10 text-2xl font-semibold">Payments</h2>
        <p className="mt-3 text-muted-foreground">
          Payments are processed by Razorpay. We never see or store your card details — we keep only
          the order reference, plan and payment status.
        </p>

        <h2 className="mt-10 text-2xl font-semibold">Your choices</h2>
        <p className="mt-3 text-muted-foreground">
          You can request deletion of your account and associated records at any time by contacting
          us.
        </p>
      </article>
    </PageShell>
  );
}
