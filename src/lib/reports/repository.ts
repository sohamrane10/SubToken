import crypto from "node:crypto";
import { calculatePortfolioReport } from "@/lib/cost-engine";
import { getLiveCatalog } from "@/lib/pricing/live-sync";
import type { SaveReportAndLeadInput } from "@/lib/schemas/leads";
import { WorkloadPortfolioSchema } from "@/lib/schemas/workload";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import type { PortfolioCostReport, WorkloadLineInput } from "@/types/workload";

export interface PublicReportRecord {
  slug: string;
  createdAt: string;
  lines: WorkloadLineInput[];
  report: PortfolioCostReport;
}

export interface SaveReportResult {
  reportId: string;
  slug: string;
  report: PortfolioCostReport;
}

/** In-memory fallback store used only when Supabase env vars are absent */
const memoryReports = new Map<string, PublicReportRecord>();

export function generateReportSlug(): string {
  return crypto.randomBytes(6).toString("base64url");
}

/**
 * Strips any PII (email, companyName, role) and keeps only public workload & deterministic math.
 */
export function toPublicReportRecord(
  slug: string,
  createdAt: string,
  lines: WorkloadLineInput[],
  report: PortfolioCostReport
): PublicReportRecord {
  return {
    slug,
    createdAt,
    lines,
    report,
  };
}

export async function saveReportWithLead(
  input: SaveReportAndLeadInput
): Promise<SaveReportResult> {
  // Always recompute costs deterministically on the server so clients cannot spoof totals
  const validatedLines = WorkloadPortfolioSchema.parse(input.lines);
  const { catalog } = await getLiveCatalog();
  const report = calculatePortfolioReport(validatedLines, {
    includeMeterlineDiscount: input.includeMeterlineDiscount ?? true,
    catalogModels: catalog,
  });
  const slug = generateReportSlug();

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const fallbackRecord = toPublicReportRecord(
      slug,
      new Date().toISOString(),
      validatedLines,
      report
    );
    memoryReports.set(slug, fallbackRecord);
    return { reportId: slug, slug, report };
  }

  const { data: reportRow, error: reportError } = await supabase
    .from("reports")
    .insert({
      slug,
      workload_lines: validatedLines,
      report_summary: report,
      current_monthly_cost: Number(report.totals.currentMonthlyCost.toFixed(4)),
      optimized_monthly_cost: Number(report.totals.optimizedMonthlyCost.toFixed(4)),
      annual_savings: Number(report.totals.annualSavingsTotal.toFixed(4)),
    })
    .select("id, slug")
    .single();

  if (reportError || !reportRow) {
    throw new Error(
      reportError?.message ?? "Failed to persist report in Supabase."
    );
  }

  const { error: leadError } = await supabase.from("leads").insert({
    report_id: reportRow.id,
    email: input.email.toLowerCase(),
    company_name: input.companyName || null,
    role: input.role || null,
    monthly_spend_band: input.monthlySpendBand || null,
    alert_only: input.alertOnly,
  });

  if (leadError) {
    throw new Error(leadError.message);
  }

  return {
    reportId: reportRow.id,
    slug: reportRow.slug,
    report,
  };
}

/**
 * Loads a public report by slug. Queries ONLY the `reports` table (never `leads`),
 * guaranteeing email and company name cannot leak into public RSC or OG endpoints.
 */
export async function getPublicReportBySlug(
  slug: string
): Promise<PublicReportRecord | null> {
  if (!slug || !/^[A-Za-z0-9_-]{6,32}$/.test(slug)) {
    return null;
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return memoryReports.get(slug) ?? null;
  }

  const { data, error } = await supabase
    .from("reports")
    .select("slug, created_at, workload_lines, report_summary")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !data) {
    return memoryReports.get(slug) ?? null;
  }

  return toPublicReportRecord(
    data.slug,
    data.created_at,
    data.workload_lines as WorkloadLineInput[],
    data.report_summary as PortfolioCostReport
  );
}
