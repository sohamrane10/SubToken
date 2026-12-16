import type { Metadata } from "next";
import { EmbedWidget } from "@/components/embed-widget";

export const metadata: Metadata = {
  title: "SubToken Embeddable Calculator",
  description: "Compact LLM cost estimator widget powered by SubToken.",
};

export default function EmbedPage() {
  return (
    <main className="bg-white p-2">
      <EmbedWidget />
    </main>
  );
}
