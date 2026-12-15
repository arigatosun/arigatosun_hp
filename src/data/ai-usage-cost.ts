/**
 * 管理画面の「AIで作成」で、AI（Anthropic API）を呼ぶボタンの近くに出す利用料の目安。
 *
 * 前提: モデル claude-sonnet-4-6（入力 $3 / 出力 $15 per 1M tokens）、1ドル≒150円。
 * - 生成: 入力 約0.8万〜2.6万トークン（指示文＋担当者の入力＋関連URL最大3件）、出力 約0.3万〜0.8万トークン → 約$0.07〜0.20
 * - 修正: 入力 約1万トークン（指示文＋今の本文）、出力 約0.1万〜0.3万トークン → 約$0.03〜0.08
 * モデルや単価を変えたら、この金額も見直すこと。
 */
export const AI_COST_NOTES = {
  generate:
    '「AIで生成する」を押すたびに、AI（Anthropic API）の利用料がかかります。目安は1回 約10〜30円です（関連URLの数や本文の長さで変わります）。',
  revise: 'AIに直してもらうたびに、AI（Anthropic API）の利用料がかかります。目安は1回 約5〜15円です。',
} as const;

export type AiCostKind = keyof typeof AI_COST_NOTES;
