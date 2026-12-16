import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/abuse/guards";
import { sendReportEmail } from "@/lib/email/resend";
import { saveReportWithLead } from "@/lib/reports/repository";
import { SaveReportAndLeadSchema } from "@/lib/schemas/leads";

const MAX_LEAD_SUBMISSIONS_PER_IP_PER_HOUR = 5;
const recentSubmissionCache = new Map<
  string,
  { slug: string; emailSent: boolean; emailNote: string; expiresAt: number }
>();

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function resolveAppBaseUrl(request: Request): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = SaveReportAndLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid submission fields.",
      },
      { status: 400 }
    );
  }

  const baseUrl = resolveAppBaseUrl(request);
  const digest = crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        email: parsed.data.email.toLowerCase(),
        includeMeterlineDiscount: parsed.data.includeMeterlineDiscount,
        lines: parsed.data.lines,
      })
    )
    .digest("hex");

  const existing = recentSubmissionCache.get(digest);
  if (existing && existing.expiresAt > Date.now()) {
    return NextResponse.json({
      ok: true,
      slug: existing.slug,
      reportPath: `/r/${existing.slug}`,
      reportUrl: `${baseUrl}/r/${existing.slug}`,
      emailSent: existing.emailSent,
      emailNote: existing.emailNote,
      deduplicated: true,
    });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit(
    `leads:${ip}`,
    MAX_LEAD_SUBMISSIONS_PER_IP_PER_HOUR,
    3600
  );

  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Too many report save requests from this IP. Please try again in an hour.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSeconds),
        },
      }
    );
  }

  try {
    const saved = await saveReportWithLead(parsed.data);
    const reportUrl = `${baseUrl}/r/${saved.slug}`;

    const emailResult = await sendReportEmail({
      to: parsed.data.email,
      reportUrl,
      currentMonthlyCost: saved.report.totals.currentMonthlyCost,
      optimizedMonthlyCost: saved.report.totals.optimizedMonthlyCost,
      annualSavingsTotal: saved.report.totals.annualSavingsTotal,
      alertOnly: parsed.data.alertOnly,
    });

    recentSubmissionCache.set(digest, {
      slug: saved.slug,
      emailSent: emailResult.sent,
      emailNote: emailResult.note,
      expiresAt: Date.now() + 60_000,
    });

    return NextResponse.json({
      ok: true,
      slug: saved.slug,
      reportPath: `/r/${saved.slug}`,
      reportUrl,
      emailSent: emailResult.sent,
      emailNote: emailResult.note,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Unable to save report right now.",
      },
      { status: 500 }
    );
  }
}
