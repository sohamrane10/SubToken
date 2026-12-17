"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { sanitizePlainText } from "@/lib/import/input-validators";
import { SPEND_BANDS } from "@/lib/schemas/leads";
import type { PortfolioCostReport, WorkloadLineInput } from "@/types/workload";

interface LeadCaptureCardProps {
  lines: WorkloadLineInput[];
  report: PortfolioCostReport;
}

export function LeadCaptureCard({ lines, report }: LeadCaptureCardProps) {
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedResult, setSavedResult] = useState<{
    reportPath: string;
    reportUrl: string;
    emailNote: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const isLean = report.tierSignal === "already_lean";
  const isHighSavings = report.tierSignal === "high_savings";

  const title = isLean
    ? "Notify Me When LLM Prices Drop"
    : isHighSavings
      ? "Save Your Report & Request a Meterline Savings Review"
      : "Save & Share This Cost Report";

  const description = isLean
    ? "Save your baseline stack and get an alert whenever OpenAI, Anthropic, Google, Mistral, DeepSeek, Groq, or Together cut token prices."
    : "Email yourself a permanent link to this analysis and generate a public, PII-free shareable URL for your team.";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          companyName,
          role,
          monthlySpendBand,
          alertOnly: isLean,
          includeMeterlineDiscount: report.includeMeterlineDiscount,
          lines,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Unable to save report right now.");
        return;
      }

      setSavedResult({
        reportPath: data.reportPath,
        reportUrl: data.reportUrl,
        emailNote: data.emailNote,
      });
    } catch {
      setError("Network error while saving report. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCopyLink() {
    if (!savedResult) return;
    try {
      await navigator.clipboard.writeText(savedResult.reportUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  }

  return (
    <Card className="border-border bg-card shadow-sm transition-colors hover:border-blue-500/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Mail className="h-5 w-5 text-blue-500" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent>
        {savedResult ? (
          <div className="space-y-4 rounded-lg border border-blue-500/40 bg-blue-500/10 p-4">
            <p className="text-sm font-medium">
              {savedResult.emailNote}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="rounded border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground">
                {savedResult.reportUrl}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-blue-500" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Link
                  </>
                )}
              </Button>
              <Button asChild size="sm">
                <Link href={savedResult.reportPath}>
                  Open Public Report
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-blue-500" />
              Your email and company name are stripped automatically from the public URL.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lead-email">
                  Email address <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="lead-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-company">Company name (optional)</Label>
                <Input
                  id="lead-company"
                  type="text"
                  maxLength={120}
                  value={companyName}
                  onChange={(e) => setCompanyName(sanitizePlainText(e.target.value))}
                  placeholder="Acme AI"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-role">Role (optional)</Label>
                <Input
                  id="lead-role"
                  type="text"
                  maxLength={80}
                  value={role}
                  onChange={(e) => setRole(sanitizePlainText(e.target.value))}
                  placeholder="CTO / Staff Engineer / Founder"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-spend-band">
                  Monthly LLM spend band (optional)
                </Label>
                <Select
                  id="lead-spend-band"
                  value={monthlySpendBand}
                  onChange={(e) => setMonthlySpendBand(e.target.value)}
                >
                  <option value="">Select spend band...</option>
                  {SPEND_BANDS.map((band) => (
                    <option key={band} value={band}>
                      {band}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {error && (
              <p className="text-sm font-medium text-destructive" role="alert">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? "Saving report..."
                  : isLean
                    ? "Save & Subscribe to Price Alerts"
                    : "Email & Generate Shareable Link"}
              </Button>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4" />
                Public links never expose your email or company name.
              </span>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
