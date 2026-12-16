import { NextResponse } from "next/server";
import { MODEL_CATALOG, PROVIDERS } from "@/data/models";
import { getDailySpendStatus } from "@/lib/abuse/guards";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = getSupabaseAdmin();
  let supabaseOk = false;

  if (supabase) {
    try {
      const { error } = await supabase.from("reports").select("id").limit(1);
      supabaseOk = !error;
    } catch {
      supabaseOk = false;
    }
  }

  const spend = await getDailySpendStatus();

  return NextResponse.json({
    ok: true,
    timestamp: new Date().toISOString(),
    catalog: {
      providers: PROVIDERS.length,
      models: MODEL_CATALOG.length,
    },
    services: {
      supabaseConfigured: Boolean(supabase),
      supabaseConnected: supabaseOk,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      resendConfigured: Boolean(process.env.RESEND_API_KEY),
    },
    aiBudget: spend,
  });
}
