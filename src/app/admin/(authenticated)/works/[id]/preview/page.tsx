import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { RELATED_WORKS_SUBTITLE, WORK_PUBLIC_COLUMNS, pickRelatedWorks, rowToDetail, toWorkKind } from '@/lib/works/mapping';
import WorkGenericDetail from '@/components/ui/WorkGenericDetail';
import styles from '../../works-admin.module.scss';

export const metadata: Metadata = {
  title: '実績のプレビュー',
};

interface WorkPreviewPageProps {
  params: Promise<{ id: string }>;
}

/**
 * 保存した実績（下書きを含む）を公開ページと同じ部品で表示する。
 * 管理者のセッションで読むので、公開前の下書きも見られる（公開ページは anon で読むので出ない）。
 */
export default async function WorkPreviewPage({ params }: WorkPreviewPageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: row }, { data: published }] = await Promise.all([
    supabase.from('works').select(WORK_PUBLIC_COLUMNS).eq('id', id).maybeSingle(),
    supabase
      .from('works')
      .select(WORK_PUBLIC_COLUMNS)
      .eq('status', 'published')
      .order('display_order', { ascending: true }),
  ]);
  if (!row) notFound();
  const detail = rowToDetail(row, []);
  if (!detail || detail.pattern !== 'generic') notFound();
  const kind = toWorkKind(row.kind);

  return (
    <div className={styles.root}>
      <div className={styles.previewBar}>
        <span>プレビュー（保存した内容）。公開ページの見た目と同じ部品で表示しています。</span>
        <Link href={`/admin/works/${id}/edit`}>編集に戻る</Link>
      </div>
      <div className={styles.previewFrame}>
        <WorkGenericDetail
          content={detail}
          relatedWorks={pickRelatedWorks(row, [row, ...(published ?? []).filter((w) => w.id !== row.id)])}
          relatedSubtitle={RELATED_WORKS_SUBTITLE[kind]}
        />
      </div>
    </div>
  );
}
