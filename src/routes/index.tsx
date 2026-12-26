import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Building2,
  Camera,
  Download,
  Gauge,
  Layers,
  MousePointerClick,
  Presentation,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/page-shell";
import { RemoveBgTool } from "@/components/remove-bg-tool";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "YouCut AI — Remove Image Backgrounds in One Click" },
      {
        name: "description",
        content:
          "Upload any photo and let YouCut AI remove the background instantly. Download a clean transparent PNG in seconds — no editing skills needed.",
      },
      { property: "og:title", content: "YouCut AI — Remove Backgrounds in One Click" },
      {
        property: "og:description",
        content:
          "AI background removal for e-commerce, social media and marketing images. Upload, remove, download a transparent PNG.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const STEPS = [
  {
    num: "01",
    title: "Upload",
    body: "Choose the image you want to process.",
    icon: Upload,
  },
  {
    num: "02",
    title: "Remove",
    body: "AI automatically detects the subject and removes the background.",
    icon: Wand2,
  },
  {
    num: "03",
    title: "Download",
    body: "Download your clean transparent PNG.",
    icon: Download,
  },
];

const FEATURES = [
  {
    icon: MousePointerClick,
    title: "One-Click Removal",
    body: "Remove image backgrounds without complicated editing software.",
  },
  {
    icon: Sparkles,
    title: "AI-Powered",
    body: "Automatically detect the main subject and remove the background.",
  },
  {
    icon: Layers,
    title: "High-Quality Output",
    body: "Get clean transparent PNG images.",
  },
  {
    icon: Gauge,
    title: "Fast Processing",
    body: "Process images quickly through optimized AI workflows.",
  },
  {
    icon: Wand2,
    title: "Easy To Use",
    body: "Designed for beginners and professionals.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Processing",
    body: "Your images are handled through secure processing and storage.",
  },
];

const USE_CASES = [
  { icon: ShoppingBag, title: "E-commerce", body: "Create clean product images for online stores." },
  { icon: Camera, title: "Social Media", body: "Prepare profile photos and social media content." },
  { icon: Sparkles, title: "Marketing", body: "Create professional promotional visuals." },
  {
    icon: Presentation,
    title: "Presentations",
    body: "Create clean images for presentations and projects.",
  },
  {
    icon: Building2,
    title: "Small Businesses",
    body: "Get professional-looking product images without hiring a designer.",
  },
  { icon: Layers, title: "Content Creators", body: "Quickly prepare images for your content." },
];

function Home() {
  return (
    <PageShell>
      <section className="surface-hero relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-4 pt-16 pb-20 sm:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium">
              <Sparkles className="size-3.5" /> Remove Backgrounds. In One Click.
            </span>
            <h1 className="mt-5 text-4xl font-bold sm:text-6xl">
              Remove Backgrounds in <span className="text-gradient">One Click</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base opacity-85 sm:text-lg">
              Upload your image and let AI remove the background instantly. Get a clean, transparent
              image without complicated editing software.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <a href="#tool">Remove Background</a>
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="border-white/30 bg-transparent text-inherit hover:bg-white/10 hover:text-white"
              >
                <a href="#how-it-works">How It Works</a>
              </Button>
            </div>
          </div>
        </div>

        <div className="mx-auto -mb-24 max-w-4xl px-4 pb-4">
          <RemoveBgTool />
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-6xl px-4 pt-36 pb-20">
        <div className="text-center">
          <h2 className="text-3xl font-bold sm:text-4xl">How It Works</h2>
          <p className="mt-3 text-muted-foreground">Three steps. No editing skills required.</p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.num} className="card-soft p-6 transition-transform hover:-translate-y-1">
              <div className="flex items-center justify-between">
                <span className="font-display text-3xl font-bold text-primary/30">{step.num}</span>
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary/12 text-primary">
                  <step.icon className="size-5" />
                </span>
              </div>
              <h3 className="mt-5 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="bg-muted/40 py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-center">
            <h2 className="text-3xl font-bold sm:text-4xl">Built for one job, done well</h2>
            <p className="mt-3 text-muted-foreground">
              Everything YouCut AI does supports one promise: clean transparent images, fast.
            </p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="card-soft p-6">
                <span className="flex size-11 items-center justify-center rounded-xl bg-accent/20 text-accent-foreground">
                  <feature.icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{feature.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <div className="text-center">
          <h2 className="text-3xl font-bold sm:text-4xl">Who uses YouCut AI</h2>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {USE_CASES.map((item) => (
            <div key={item.title} className="rounded-2xl border border-border p-6">
              <item.icon className="size-5 text-primary" />
              <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24">
        <div className="surface-hero flex flex-col items-center gap-5 rounded-3xl px-6 py-14 text-center">
          <h2 className="text-3xl font-bold sm:text-4xl">Ready for a clean cut-out?</h2>
          <p className="max-w-xl opacity-85">
            Start free with 5 background removals. Upgrade whenever you need more.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" asChild>
              <a href="#tool">Remove Background</a>
            </Button>
            <Button
              size="lg"
              variant="outline"
              asChild
              className="border-white/30 bg-transparent text-inherit hover:bg-white/10 hover:text-white"
            >
              <Link to="/pricing">See pricing</Link>
            </Button>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
