import { ArrowUpRight } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { HeaderBackButton } from "@/components/edge-navigation";
import { EmbedSnippetCard } from "@/components/embed-snippet-card";
import { RateCardDrawer } from "@/components/rate-card-drawer";
import { Reveal } from "@/components/reveal";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { WorkloadOptimizer } from "@/components/workload-optimizer";

const FAQ_ITEMS = [
  {
    q: "Is my data stored?",
    a: "Draft inputs stay in browser localStorage unless you run Plain-English AI Intake or Prompt Spot-Check (sent server-side to Gemini) or explicitly save a report. Saving stores workload lines separately from private lead fields, though public report workload labels are displayed verbatim on /r/[slug].",
  },
  {
    q: "How accurate is this?",
    a: "Rates sync automatically every 6 hours from the live OpenRouter public pricing feed into Supabase alongside verified provider rate sheets, and entries still awaiting official rate confirmation are clearly marked Est. All savings math is 100% deterministic.",
  },
  {
    q: "Why does the order of savings levers matter?",
    a: "Levers interact. Prompt caching is calculated on the recommended target model (not the expensive model you are replacing), and batch discounts apply only to remaining async spend so savings are never double-counted.",
  },
  {
    q: "Do I need an account or API key to use SubToken?",
    a: "No login and no API key required. Email is requested only after you review your results if you want a saved link or price-drop alerts.",
  },
  {
    q: "What if AI extraction is unavailable or estimates a value?",
    a: "Any value inferred from your plain-English description is tagged with a blue Inferred badge for review before math runs, and you can edit or skip straight to the manual calculator at any time.",
  },
];

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      {/* Subtle obsidian radial blue ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[440px] bg-[radial-gradient(ellipse_65%_50%_at_50%_-10%,rgba(37,99,235,0.22),transparent)]"
      />

      {/* Minimalist Top Bar */}
      <header className="sticky top-0 z-20 border-b border-border/80 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <HeaderBackButton />
            <BrandLogo size={28} />
            <span className="truncate text-sm font-semibold tracking-tight">
              SubToken
            </span>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              / by Meterline
            </span>
          </div>
          <nav
            aria-label="Primary"
            className="flex shrink-0 items-center gap-2.5 text-xs font-medium text-muted-foreground sm:gap-4"
          >
            <a
              href="#optimizer"
              className="hidden transition-colors hover:text-foreground sm:inline whitespace-nowrap"
            >
              Calculator
            </a>
            <a
              href="#faq"
              className="whitespace-nowrap transition-colors hover:text-foreground"
            >
              FAQ
            </a>
            <RateCardDrawer />
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <Reveal>
          <section className="mb-10 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge className="bg-blue-600 text-white hover:bg-blue-600">
                Meterline Cost Optimizer
              </Badge>
              <span className="font-mono text-xs text-muted-foreground">
                7 providers · 21 models · No login required
              </span>
            </div>
            <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
              Stop overpaying on your{" "}
              <span className="text-shine">LLM API bill.</span>
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
              Break down your monthly AI spend across model downgrades, smart
              routing, prompt caching, and batch pricing using verified list
              rates with zero double-counting.
            </p>
          </section>
        </Reveal>

        <Reveal delayMs={80}>
          <div id="optimizer">
            <WorkloadOptimizer />
          </div>
        </Reveal>

        {/* Minimalist FAQ */}
        <Reveal delayMs={100}>
          <section
            id="faq"
            aria-labelledby="faq-heading"
            className="mt-20 border-t border-border pt-12"
          >
            <h2
              id="faq-heading"
              className="text-xl font-semibold tracking-tight"
            >
              Frequently Asked Questions
            </h2>
            <dl className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {FAQ_ITEMS.map((item) => (
                <div
                  key={item.q}
                  className="space-y-1.5 rounded-xl border border-border bg-card p-4 transition-colors hover:border-blue-500/40"
                >
                  <dt className="text-sm font-semibold">{item.q}</dt>
                  <dd className="text-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </dd>
                </div>
              ))}
            </dl>
            <EmbedSnippetCard />
          </section>
        </Reveal>

        <footer className="mt-14 border-t border-border pt-6 text-xs text-muted-foreground">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <p>
              SubToken: Official provider rate cards &amp; Artificial Analysis
              tier placements. Free calculator, email requested only when saving
              a report.
            </p>
            <p className="flex items-center gap-1.5 font-medium text-foreground">
              <span>Built by Soham Rane</span>
              <span className="text-muted-foreground">·</span>
              <a
                href="https://sohamrane10.github.io/My-Portfolio/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-blue-500 transition-colors hover:text-blue-400 hover:underline"
              >
                Portfolio
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
}
