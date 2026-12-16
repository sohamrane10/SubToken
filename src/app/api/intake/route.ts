import { NextResponse } from "next/server";
import {
  checkAndReserveDailySpend,
  checkRateLimit,
  reconcileActualDailySpend,
} from "@/lib/abuse/guards";
import { GEMINI_INTAKE_CONFIG } from "@/lib/gemini/config";
import { extractWorkloadFromPlainEnglish } from "@/lib/gemini/intake";
import { IntakeRequestSchema } from "@/lib/schemas/intake";

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, fallback: true, reason: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsedInput = IntakeRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        reason:
          parsedInput.error.issues[0]?.message ??
          "Workload description failed validation.",
      },
      { status: 400 }
    );
  }

  const ip = getClientIp(request);
  const rateCheck = await checkRateLimit(
    `intake:${ip}`,
    GEMINI_INTAKE_CONFIG.maxRequestsPerIpPerHour,
    3600
  );

  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        reason: `Rate limit reached (${GEMINI_INTAKE_CONFIG.maxRequestsPerIpPerHour} AI extractions per hour). Please enter your workload manually below.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateCheck.retryAfterSeconds),
        },
      }
    );
  }

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json({
      ok: false,
      fallback: true,
      reason:
        "AI intake is currently turned off. Please enter your workload manually below.",
    });
  }

  const spendCheck = await checkAndReserveDailySpend();
  if (!spendCheck.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        reason:
          "Daily AI intake spend cap reached ($4.80/day). Please use the manual workload form below.",
      },
      { status: 503 }
    );
  }

  const outcome = await extractWorkloadFromPlainEnglish(
    parsedInput.data.description
  );

  if (outcome.actualCostUsd !== undefined) {
    await reconcileActualDailySpend(
      outcome.actualCostUsd,
      GEMINI_INTAKE_CONFIG.worstCaseCostPerCallUsd
    );
  }

  return NextResponse.json({
    ok: outcome.ok,
    fallback: outcome.fallback,
    ...(outcome.ok ? { lines: outcome.lines } : { reason: outcome.reason }),
  });
}
