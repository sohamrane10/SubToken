import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { getModelById } from "@/data/models";
import {
  checkAndReserveDailySpend,
  checkRateLimit,
  reconcileActualDailySpend,
} from "@/lib/abuse/guards";
import { GEMINI_INTAKE_CONFIG } from "@/lib/gemini/config";
import {
  SPOT_CHECK_CONFIG,
  SpotCheckRequestSchema,
  computeResponseSimilarityPct,
} from "@/lib/schemas/spot-check";

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

interface SideOutcome {
  label: string;
  modelName: string;
  executedWith: string;
  latencyMs: number;
  wordCount: number;
  outputTokens: number;
  outputText: string;
}

async function runPromptComparisonSide(
  ai: GoogleGenAI,
  preferredModel: string,
  fallbackModel: string,
  systemInstruction: string,
  prompt: string
): Promise<{
  text: string;
  latencyMs: number;
  executedModel: string;
  inputTokens: number;
  outputTokens: number;
}> {
  const start = Date.now();
  try {
    const res = await ai.models.generateContent({
      model: preferredModel,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.3,
        maxOutputTokens: SPOT_CHECK_CONFIG.maxOutputTokens,
        abortSignal: AbortSignal.timeout(SPOT_CHECK_CONFIG.timeoutMs),
      },
    });
    const text = (res.text ?? "").trim() || "(Empty response)";
    return {
      text,
      latencyMs: Date.now() - start,
      executedModel: preferredModel,
      inputTokens: res.usageMetadata?.promptTokenCount ?? 0,
      outputTokens:
        res.usageMetadata?.candidatesTokenCount ??
        Math.ceil(text.split(/\s+/).length * 1.3),
    };
  } catch {
    const res = await ai.models.generateContent({
      model: fallbackModel,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.3,
        maxOutputTokens: SPOT_CHECK_CONFIG.maxOutputTokens,
        abortSignal: AbortSignal.timeout(SPOT_CHECK_CONFIG.timeoutMs),
      },
    });
    const text = (res.text ?? "").trim() || "(Empty response)";
    return {
      text,
      latencyMs: Date.now() - start,
      executedModel: fallbackModel,
      inputTokens: res.usageMetadata?.promptTokenCount ?? 0,
      outputTokens:
        res.usageMetadata?.candidatesTokenCount ??
        Math.ceil(text.split(/\s+/).length * 1.3),
    };
  }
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

  const parsed = SpotCheckRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          parsed.error.issues[0]?.message ?? "Spot-check prompt failed validation.",
      },
      { status: 400 }
    );
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit(
    `spotcheck:${ip}`,
    SPOT_CHECK_CONFIG.maxRequestsPerIpPerHour,
    3600
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Spot-check limit reached (${SPOT_CHECK_CONFIG.maxRequestsPerIpPerHour} per hour per IP).`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        ok: false,
        error: "Live spot-check is disabled because no Gemini API key is configured.",
      },
      { status: 503 }
    );
  }

  const spendCheck = await checkAndReserveDailySpend(
    SPOT_CHECK_CONFIG.worstCaseCostUsd,
    GEMINI_INTAKE_CONFIG.dailySpendCapUsd
  );
  if (!spendCheck.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "Daily AI spend cap reached ($4.80/day). Spot-check paused until UTC midnight.",
      },
      { status: 503 }
    );
  }

  const currentModel = getModelById(parsed.data.currentModelId)!;
  const recommendedModel = getModelById(parsed.data.recommendedModelId)!;

  const ai = new GoogleGenAI({ apiKey });

  try {
    const [currentRun, recommendedRun] = await Promise.all([
      runPromptComparisonSide(
        ai,
        "gemini-4-hydrogen",
        GEMINI_INTAKE_CONFIG.defaultModel,
        `Respond clearly and thoroughly as a ${currentModel.qualityTier}-tier assistant (under 180 words).`,
        parsed.data.prompt
      ),
      runPromptComparisonSide(
        ai,
        GEMINI_INTAKE_CONFIG.defaultModel,
        GEMINI_INTAKE_CONFIG.defaultModel,
        `Respond concisely and accurately as a ${recommendedModel.qualityTier}-tier cost-optimized assistant (under 150 words).`,
        parsed.data.prompt
      ),
    ]);

    const actualCostUsd =
      (currentRun.inputTokens * 1.5 +
        currentRun.outputTokens * 7.5 +
        recommendedRun.inputTokens * 0.3 +
        recommendedRun.outputTokens * 2.5) /
      1_000_000;
    await reconcileActualDailySpend(
      actualCostUsd,
      SPOT_CHECK_CONFIG.worstCaseCostUsd
    );

    const currentWords = currentRun.text.split(/\s+/).filter(Boolean).length;
    const recWords = recommendedRun.text.split(/\s+/).filter(Boolean).length;

    const currentSide: SideOutcome = {
      label: "Current Model",
      modelName: currentModel.name,
      executedWith: currentRun.executedModel,
      latencyMs: currentRun.latencyMs,
      wordCount: currentWords,
      outputTokens: currentRun.outputTokens,
      outputText: currentRun.text,
    };

    const recommendedSide: SideOutcome = {
      label: "Recommended Model",
      modelName: recommendedModel.name,
      executedWith: recommendedRun.executedModel,
      latencyMs: recommendedRun.latencyMs,
      wordCount: recWords,
      outputTokens: recommendedRun.outputTokens,
      outputText: recommendedRun.text,
    };

    const keywordSimilarityPct = computeResponseSimilarityPct(
      currentRun.text,
      recommendedRun.text
    );

    return NextResponse.json({
      ok: true,
      current: currentSide,
      recommended: recommendedSide,
      evaluation: {
        keywordSimilarityPct,
        latencyDeltaMs: currentRun.latencyMs - recommendedRun.latencyMs,
      },
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Spot-check timed out or failed upstream. Please try a shorter prompt.",
      },
      { status: 502 }
    );
  }
}
