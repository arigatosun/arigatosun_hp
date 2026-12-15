import { AI_MODEL_PRICES, AI_USD_JPY } from '@/data/ai-usage-cost';

/** AI を1回呼んだときに使ったトークン数（Anthropic API の usage と同じ区分） */
export interface AiUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheCreationInputTokens: number;
  cacheReadInputTokens: number;
}

const CACHE_WRITE_RATE = 1.25;
const CACHE_READ_RATE = 0.1;

/** 単価表から金額（ドル）を出す。単価が分からないモデルは null */
export function calcAiCostUsd(usage: AiUsage): number | null {
  // API が日付付きの名前（例: claude-sonnet-4-6-20260101）を返しても引けるよう、前方一致でも探す
  const price =
    AI_MODEL_PRICES[usage.model] ??
    Object.entries(AI_MODEL_PRICES).find(([model]) => usage.model.startsWith(model))?.[1];
  if (!price) return null;
  const input =
    usage.inputTokens +
    usage.cacheCreationInputTokens * CACHE_WRITE_RATE +
    usage.cacheReadInputTokens * CACHE_READ_RATE;
  return (input * price.input + usage.outputTokens * price.output) / 1_000_000;
}

/** 画面に出す円の表記（例: 「約12円」「1円未満」） */
export function formatAiCostYen(usd: number): string {
  const yen = usd * AI_USD_JPY;
  if (yen < 1) return '1円未満';
  return `約${Math.round(yen).toLocaleString('ja-JP')}円`;
}

/** 1つの下書きについての、これまでの AI 利用料のまとめ */
export interface AiUsageSummary {
  /** 金額が分かった分の合計（ドル） */
  totalUsd: number;
  generateCount: number;
  reviseCount: number;
  /** 生成1回分（ドル）。記録がなければ null */
  generateUsd: number | null;
}

export function summarizeAiUsage(rows: { action: string; cost_usd: number | null }[]): AiUsageSummary | null {
  if (rows.length === 0) return null;
  const generates = rows.filter((r) => r.action === 'generate');
  return {
    totalUsd: rows.reduce((sum, r) => sum + (r.cost_usd ?? 0), 0),
    generateCount: generates.length,
    reviseCount: rows.length - generates.length,
    generateUsd: generates.length > 0 ? generates.reduce((sum, r) => sum + (r.cost_usd ?? 0), 0) : null,
  };
}

/** 編集画面に出す「このページのAI利用料」の文 */
export function formatAiUsageSummary(summary: AiUsageSummary, noun: string): string {
  const counts = [
    summary.generateCount > 0 ? `生成${summary.generateCount}回` : '',
    summary.reviseCount > 0 ? `修正${summary.reviseCount}回` : '',
  ]
    .filter(Boolean)
    .join('・');
  return `この${noun}で使ったAIの利用料：合計 ${formatAiCostYen(summary.totalUsd)}（${counts}）`;
}
