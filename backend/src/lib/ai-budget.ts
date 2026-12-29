export type AiModelTokenPricing = { input: number; output: number };

export const AI_BUDGET_RESERVATION_PREFIX = '__EDUFLOW_AI_BUDGET_RESERVATION__:';

/**
 * A deliberately conservative upper-bound estimate used before an AI call.
 * The final provider-reported token usage replaces this reservation afterwards.
 */
export function estimateMaximumAiRequestCost(
  instructions: string,
  input: string,
  maxOutputTokens: number,
  pricing: AiModelTokenPricing,
): number {
  const safeOutputTokens = Math.max(0, Math.floor(maxOutputTokens));
  const inputBytes = Buffer.byteLength(instructions, 'utf8') + Buffer.byteLength(input, 'utf8');
  // UTF-8 bytes provide a conservative byte-level token bound; the extra
  // 512 tokens cover provider message framing and hidden prompt overhead.
  const estimatedInputTokens = Math.max(512, inputBytes + 512);
  return Number(((estimatedInputTokens * pricing.input + safeOutputTokens * pricing.output) / 1_000_000).toFixed(8));
}
