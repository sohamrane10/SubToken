import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/abuse/guards";
import { getLiveCatalog } from "@/lib/pricing/live-sync";

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function GET() {
  const result = await getLiveCatalog();
  return NextResponse.json(
    {
      ok: true,
      catalog: result.catalog,
      lastSyncedAt: result.lastSyncedAt,
      source: result.source,
      updatedCount: result.updatedCount,
      warning: result.warning ?? null,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rateCheck = await checkRateLimit(`pricing-sync:${ip}`, 5, 3600);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Rate limit exceeded for live rate refresh. Try again later.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateCheck.retryAfterSeconds),
        },
      }
    );
  }

  const result = await getLiveCatalog({ forceRefresh: true });
  return NextResponse.json(
    {
      ok: true,
      catalog: result.catalog,
      lastSyncedAt: result.lastSyncedAt,
      source: result.source,
      updatedCount: result.updatedCount,
      warning: result.warning ?? null,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
