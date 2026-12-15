import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatAiCostYen } from '@/lib/ai-usage';
import { loadAiUsageSummary } from '@/lib/ai-usage-server';
import { createClient } from '@/lib/supabase/server';
import AiCostNote from '../../../../news/_components/AiCostNote';
import WorkAiAnswerStep from '../../../_components/WorkAiAnswerStep';
import { loadWorkAiDraft } from '../../../_lib/load';
import styles from '../../../works-admin.module.scss';

export const metadata: Metadata = {
  title: '足りない項目に答える',
};

interface QuestionsPageProps {
  params: Promise<{ id: string }>;
}

/** 担当者の画面：ロゴアーカイブの1件をAIで生成したあと、AI が出した「足りない項目」だけに答える */
export default async function ArchiveAiQuestionsPage({ params }: QuestionsPageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: entry }, draft, aiUsage] = await Promise.all([
    supabase.from('work_archive_entries').select('id, heading').eq('id', id).maybeSingle(),
    loadWorkAiDraft({ type: 'archive', id }),
    loadAiUsageSummary(id),
  ]);
  if (!entry || !draft) notFound();

  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href="/admin/works">実績一覧</Link>
        <span aria-hidden="true">/</span>
        <Link href="/admin/works/archive">ロゴアーカイブ</Link>
        <span aria-hidden="true">/</span>
        <span>足りない項目に答える</span>
      </nav>
      <div className={styles.header}>
        <h1 className={styles.title}>足りない項目に答える</h1>
      </div>
      <p className={styles.note}>
        ロゴアーカイブ：{entry.heading.replace(/\n/g, ' ')}{' '}
        <Link href="/admin/works/guide#writer" className={styles.guideLink}>
          使い方を見る
        </Link>
      </p>
      {aiUsage?.generateUsd != null && <AiCostNote text={`生成にかかったAIの利用料：${formatAiCostYen(aiUsage.generateUsd)}`} />}
      <WorkAiAnswerStep
        target={{ type: 'archive', id: entry.id }}
        questions={draft.questions.filter((q) => !q.resolved)}
      />
    </div>
  );
}
