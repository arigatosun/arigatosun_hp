import 'server-only';

import Anthropic from '@anthropic-ai/sdk';
import type { AiUsage } from '@/lib/ai-usage';

// 「AIで作成」（ニュース・実績）で使う Claude の呼び出し。ツールを1つ強制して、その入力を受け取る。

// 生成・部分修正に使う Claude モデル。env で上書き可。
const AI_MODEL = process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-4-6';
const MAX_TOKENS = 16000;

/** usage: 実際に使ったトークン数（API 呼び出し自体に失敗したときだけ null）。失敗しても課金されるので記録に使う */
export type AiToolResult = ({ ok: true; input: Record<string, unknown> } | { ok: false; error: string }) & {
  usage: AiUsage | null;
};

function toUsage(message: Anthropic.Message): AiUsage {
  return {
    model: message.model,
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens,
    cacheCreationInputTokens: message.usage.cache_creation_input_tokens ?? 0,
    cacheReadInputTokens: message.usage.cache_read_input_tokens ?? 0,
  };
}

export async function callAiTool(system: string, tool: Anthropic.Tool, userText: string): Promise<AiToolResult> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  let message: Anthropic.Message;
  try {
    message = await client.messages.create({
      model: AI_MODEL,
      max_tokens: MAX_TOKENS,
      // 指示文 + ツール定義は毎回同じなのでプロンプトキャッシュに載せる
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      tools: [{ ...tool, cache_control: { type: 'ephemeral' } } as Anthropic.Tool],
      tool_choice: { type: 'tool', name: tool.name },
      messages: [{ role: 'user', content: userText }],
    });
  } catch (err) {
    console.error('[ai-compose] Anthropic API error', err);
    const msg = err instanceof Error ? err.message : '生成に失敗しました';
    return { ok: false, error: `AI生成に失敗しました: ${msg}`, usage: null };
  }

  const usage = toUsage(message);
  if (message.stop_reason === 'max_tokens') {
    return { ok: false, error: 'AIの出力が長すぎて途中で切れました。材料を短くして、もう一度お試しください', usage };
  }
  const toolUse = message.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use' && b.name === tool.name,
  );
  if (!toolUse) {
    return { ok: false, error: 'AIが結果を返しませんでした。もう一度お試しください', usage };
  }
  return { ok: true, input: toolUse.input as Record<string, unknown>, usage };
}
