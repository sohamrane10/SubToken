import { z } from "zod";
import { WorkloadPortfolioSchema } from "@/lib/schemas/workload";

export const SPEND_BANDS = [
  "< $500/mo",
  "$500 – $2,000/mo",
  "$2,000 – $10,000/mo",
  "$10,000 – $50,000/mo",
  "$50,000+/mo",
] as const;

export const SaveReportAndLeadSchema = z.object({
  email: z.string().trim().email("Please enter a valid work or personal email."),
  companyName: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(80).optional().default(""),
  monthlySpendBand: z.string().trim().max(40).optional().default(""),
  alertOnly: z.boolean().optional().default(false),
  includeMeterlineDiscount: z.boolean().optional().default(true),
  lines: WorkloadPortfolioSchema,
});

export type SaveReportAndLeadInput = z.infer<typeof SaveReportAndLeadSchema>;
