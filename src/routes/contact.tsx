import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageShell } from "@/components/page-shell";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact YouCut AI Support" },
      {
        name: "description",
        content:
          "Questions about background removal, credits or billing? Send the YouCut AI team a message and we'll get back to you.",
      },
      { property: "og:title", content: "Contact YouCut AI" },
      {
        property: "og:description",
        content: "Get help with background removal, credits or billing.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Contact,
});

function Contact() {
  const [sent, setSent] = useState(false);

  return (
    <PageShell>
      <section className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="text-4xl font-bold">Contact us</h1>
        <p className="mt-4 text-muted-foreground">
          Questions about credits, billing or image quality? Send a message and the team will reply
          by email.
        </p>

        {sent ? (
          <div className="card-soft mt-8 p-6">
            <p className="font-semibold">Thanks — your message is noted.</p>
            <p className="mt-2 text-sm text-muted-foreground">
              We'll get back to you at the email address you provided.
            </p>
          </div>
        ) : (
          <form
            className="card-soft mt-8 space-y-4 p-6"
            onSubmit={(e) => {
              e.preventDefault();
              setSent(true);
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="message">Message</Label>
              <Textarea id="message" rows={5} required />
            </div>
            <Button type="submit" className="w-full">
              Send message
            </Button>
          </form>
        )}
      </section>
    </PageShell>
  );
}
