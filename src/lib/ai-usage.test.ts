import { describe, expect, it } from 'vitest';
import { calcAiCostUsd, formatAiCostYen, formatAiUsageSummary, summarizeAiUsage } from './ai-usage';

describe('calcAiCostUsd', () => {
  it('入力・出力・キャッシュを単価どおりに足す', () => {
    const usd = calcAiCostUsd({
      model: 'claude-sonnet-4-6',
      inputTokens: 10_000,
      outputTokens: 4_000,
      cacheCreationInputTokens: 8_000,
      cacheReadInputTokens: 0,
    });
    // 入力 (10000 + 8000×1.25) × $3 + 出力 4000 × $15 = 0.06 + 0.06
    expect(usd).toBeCloseTo(0.12, 6);
  });

  it('キャッシュ読み込みは入力の0.1倍', () => {
    const usd = calcAiCostUsd({
      model: 'claude-sonnet-4-6',
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationInputTokens: 0,
      cacheReadInputTokens: 100_000,
    });
    expect(usd).toBeCloseTo(0.03, 6);
  });

  it('日付付きのモデル名でも単価を引ける', () => {
    const usd = calcAiCostUsd({
      model: 'claude-sonnet-4-6-20260101',
      inputTokens: 1_000_000,
      outputTokens: 0,
      cacheCreationInputTokens: 0,
      cacheReadInputTokens: 0,
    });
    expect(usd).toBeCloseTo(3, 6);
  });

  it('単価が分からないモデルは null', () => {
    expect(
      calcAiCostUsd({ model: 'unknown', inputTokens: 1, outputTokens: 1, cacheCreationInputTokens: 0, cacheReadInputTokens: 0 }),
    ).toBeNull();
  });
});

describe('formatAiCostYen', () => {
  it('円に直して四捨五入する', () => {
    expect(formatAiCostYen(0.12)).toBe('約18円');
  });
  it('1円未満はそう書く', () => {
    expect(formatAiCostYen(0.001)).toBe('1円未満');
  });
});

describe('summarizeAiUsage / formatAiUsageSummary', () => {
  it('生成と修正を分けて数え、合計を出す', () => {
    const summary = summarizeAiUsage([
      { action: 'generate', cost_usd: 0.1 },
      { action: 'revise', cost_usd: 0.04 },
      { action: 'chat', cost_usd: 0.06 },
    ]);
    expect(summary).toEqual({ totalUsd: 0.2, generateCount: 1, reviseCount: 2, generateUsd: 0.1 });
    expect(formatAiUsageSummary(summary!, 'ページ')).toBe('このページで使ったAIの利用料：合計 約30円（生成1回・修正2回）');
  });
  it('記録がなければ null', () => {
    expect(summarizeAiUsage([])).toBeNull();
  });
});
