import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/page-shell";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About YouCut AI — One-Click Background Removal" },
      {
        name: "description",
        content:
          "YouCut AI is built around a single promise: remove any image background in one click and download a clean transparent PNG.",
      },
      { property: "og:title", content: "About YouCut AI" },
      {
        property: "og:description",
        content: "Why YouCut AI does one thing — background removal — extremely well.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: About,
});

function About() {
  return (
    <PageShell>
      <article className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl font-bold">About YouCut AI</h1>
        <p className="mt-5 text-muted-foreground">
          YouCut AI exists for one reason: removing an image background should take one click, not
          an afternoon in complicated editing software.
        </p>
        <h2 className="mt-10 text-2xl font-semibold">What we do</h2>
        <p className="mt-3 text-muted-foreground">
          You upload a photo. Our AI workflow detects the main subject, cuts it out cleanly, and
          hands you back a transparent PNG ready for a store listing, a slide, a thumbnail or an ad.
        </p>
        <h2 className="mt-10 text-2xl font-semibold">What we deliberately don't do</h2>
        <p className="mt-3 text-muted-foreground">
          No filters, no template marketplace, no general-purpose editor. Every feature we add has
          to make background removal faster, cleaner or easier to trust.
        </p>
        <h2 className="mt-10 text-2xl font-semibold">Who it's for</h2>
        <p className="mt-3 text-muted-foreground">
          E-commerce sellers, small business owners, designers, marketers, students and creators —
          anyone who needs a transparent image right now.
        </p>
        <div className="mt-10 flex gap-3">
          <Button asChild>
            <Link to="/">Try it free</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/contact">Contact us</Link>
          </Button>
        </div>
      </article>
    </PageShell>
  );
}
