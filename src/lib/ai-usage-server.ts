import 'server-only';

import { createClient } from '@/lib/supabase/server';
import { summarizeAiUsage, type AiUsageSummary } from './ai-usage';

/** 下書き1件（news.id / works.id / work_archive_entries.id）の AI 利用料のまとめ。記録がなければ null */
export async function loadAiUsageSummary(targetId: string): Promise<AiUsageSummary | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('ai_usage_logs').select('action, cost_usd').eq('target_id', targetId);
  if (error) return null;
  return summarizeAiUsage((data ?? []).map((r) => ({ action: r.action, cost_usd: r.cost_usd === null ? null : Number(r.cost_usd) })));
}
