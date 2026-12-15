/**
 * 管理画面の「AIで作成」で、AI（Anthropic API）を呼ぶボタンの近くとマニュアルに出す利用料の目安。
 *
 * 前提: モデル claude-sonnet-4-6（入力 $3 / 出力 $15 per 1M tokens）、1ドル≒150円。
 * - 生成: 入力 約0.8万〜2.6万トークン（指示文＋担当者の入力＋関連URL最大3件）、出力 約0.3万〜0.8万トークン → 約$0.07〜0.20
 * - 修正: 入力 約1万トークン（指示文＋今の本文）、出力 約0.1万〜0.3万トークン → 約$0.03〜0.08
 * モデルや単価を変えたら、この金額も見直すこと。
 */
const AI_COST_YEN = { generate: '約10〜30円', revise: '約5〜15円' } as const;

export const AI_COST_NOTES = {
  generate: `「AIで生成する」を押すたびに、AI（Anthropic API）の利用料がかかります。目安は1回 ${AI_COST_YEN.generate}です（関連URLの数や本文の長さで変わります）。`,
  revise: `AIに直してもらうたびに、AI（Anthropic API）の利用料がかかります。目安は1回 ${AI_COST_YEN.revise}です。`,
} as const;

export type AiCostKind = keyof typeof AI_COST_NOTES;

/** マニュアル（使い方ページ）の「知っておくこと」に出す利用料の説明 */
export const AI_COST_GUIDE_TIP = {
  title: 'AIを使うたびに利用料がかかります',
  body: `「AIで生成する」「回答を反映する」「AIに直してもらう」を押すたびに、AI（Anthropic API）の利用料がかかります。目安は、生成1回 ${AI_COST_YEN.generate}、修正1回 ${AI_COST_YEN.revise}です（関連URLの数や本文の長さで変わります）。実際にかかった金額は、生成・修正のあとと編集画面に表示されます。「元に戻す」と手で直して保存するのは無料です。同じ依頼を何度も押さず、直したいことはまとめて1回で伝えてください。`,
} as const;

/** 利用料を円で出すときのドル円（おおよそ）。大きく動いたら見直す */
export const AI_USD_JPY = 150;

/**
 * モデルごとの単価（ドル / 100万トークン）。プロンプトキャッシュは書き込みが入力の1.25倍、読み込みが0.1倍。
 * ここにないモデルを使うと金額は出せない（トークン数だけ記録する）。
 */
export const AI_MODEL_PRICES: Record<string, { input: number; output: number }> = {
  'claude-sonnet-4-6': { input: 3, output: 15 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-opus-5-5': { input: 4, output: 20 },
};
