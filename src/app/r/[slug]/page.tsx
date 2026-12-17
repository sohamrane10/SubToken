import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { HeaderBackButton } from "@/components/edge-navigation";
import { ResultsDashboard } from "@/components/results-dashboard";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";
import { getPublicReportBySlug } from "@/lib/reports/repository";

export const dynamic = "force-dynamic";

interface PublicReportPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PublicReportPageProps): Promise<Metadata> {
  const { slug } = await params;
  const record = await getPublicReportBySlug(slug);

  if (!record) {
    return {
      title: "Report Not Found | SubToken",
    };
  }

  const { totals, lines } = record.report;
  const title = `Save ${formatMoney(totals.annualSavingsTotal)}/yr on LLM APIs | SubToken Report`;
  const description = `Cut monthly LLM spend from ${formatMoney(totals.currentMonthlyCost)}/mo to ${formatMoney(totals.optimizedMonthlyCost)}/mo across ${lines.length} workload ${lines.length === 1 ? "line" : "lines"}.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicReportPage({
  params,
}: PublicReportPageProps) {
  const { slug } = await params;
  const record = await getPublicReportBySlug(slug);

  if (!record) {
    notFound();
  }

  const createdDate = new Date(record.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <BrandLogo size={24} />
            <Badge variant="secondary">Public Cost Report</Badge>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-500" />
              Email &amp; company info stripped · Generated {createdDate}
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            SubToken Optimization Report
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <HeaderBackButton alwaysVisible />
          <ThemeToggle />
          <Button asChild variant="outline" size="sm">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Analyze Your Own Stack
            </Link>
          </Button>
        </div>
      </div>

      <ResultsDashboard report={record.report} isPublicView />

      <footer className="mt-14 border-t border-border pt-6 text-xs text-muted-foreground">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <p>SubToken public report · Deterministic cost model</p>
          <p className="flex items-center gap-1.5 font-medium text-foreground">
            <span>Built by Soham Rane</span>
            <span className="text-muted-foreground">·</span>
            <a
              href="https://sohamrane10.github.io/My-Portfolio/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-blue-500 hover:underline"
            >
              Portfolio
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </p>
        </div>
      </footer>
    </main>
  );
}
