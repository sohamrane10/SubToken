/**
 * Gemini API intake safety & quota guard configuration.
 * Free-tier quota details (RPM / RPD) should be verified in Google AI Studio;
 * on paid tier or fallback, we enforce a strict <= $4.80/day cost ceiling.
 */
export const GEMINI_INTAKE_CONFIG = {
  defaultModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  maxInputChars: 1500,
  maxOutputTokens: 1200,
  timeoutMs: 8000,
  /** Hard daily cap in USD (under the $5/day assignment safety constraint) */
  dailySpendCapUsd: Number(process.env.LLM_DAILY_SPEND_CAP_USD || "4.80"),
  /** Conservative worst-case cost reservation per intake call */
  worstCaseCostPerCallUsd: 0.015,
  /** IP rate limit for /api/intake */
  maxRequestsPerIpPerHour: 10,
} as const;
