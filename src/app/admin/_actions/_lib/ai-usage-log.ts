import 'server-only';

import { calcAiCostUsd, type AiUsage } from '@/lib/ai-usage';
import type { requireAdminUser } from './auth-guard';

type AdminSupabase = Awaited<ReturnType<typeof requireAdminUser>>['supabase'];

export type AiUsageFeature = 'news' | 'works';
export type AiUsageAction = 'generate' | 'revise' | 'chat';

/**
 * AI を1回呼んだ利用料を ai_usage_logs に残し、金額（ドル）と記録の id を返す。
 * 記録に失敗しても本来の処理は止めない（金額の表示が出ないだけ）。
 */
export async function recordAiUsage(
  supabase: AdminSupabase,
  feature: AiUsageFeature,
  action: AiUsageAction,
  targetId: string | null,
  usage: AiUsage | null,
): Promise<{ costUsd: number | null; logId: string | null }> {
  if (!usage) return { costUsd: null, logId: null };
  const costUsd = calcAiCostUsd(usage);
  const { data, error } = await supabase
    .from('ai_usage_logs')
    .insert({
    feature,
    action,
    target_id: targetId,
    model: usage.model,
    input_tokens: usage.inputTokens,
    output_tokens: usage.outputTokens,
    cache_creation_input_tokens: usage.cacheCreationInputTokens,
    cache_read_input_tokens: usage.cacheReadInputTokens,
    cost_usd: costUsd,
    })
    .select('id')
    .single();
  if (error) console.error('[ai-usage] 利用料の記録に失敗', error);
  return { costUsd, logId: data?.id ?? null };
}

/** 生成のように、記録したあとで対象（下書きの id）が決まるときに結び付ける */
export async function linkAiUsage(supabase: AdminSupabase, logId: string | null, targetId: string): Promise<void> {
  if (!logId) return;
  const { error } = await supabase.from('ai_usage_logs').update({ target_id: targetId }).eq('id', logId);
  if (error) console.error('[ai-usage] 利用料の記録の更新に失敗', error);
}
