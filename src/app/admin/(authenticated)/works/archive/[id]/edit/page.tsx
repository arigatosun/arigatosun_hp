import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { deleteArchiveEntry } from '../../../../../_actions/works';
import ConfirmForm from '../../../../../_components/ConfirmForm';
import PendingSubmitButton from '../../../../../_components/PendingSubmitButton';
import StatusBadge, { resolveDisplayStatus } from '../../../../news/_components/StatusBadge';
import ArchiveEntryForm from '../../../_components/ArchiveEntryForm';
import WorkAiReviewPanel from '../../../_components/WorkAiReviewPanel';
import { archiveRowToFormValues, loadCreditOptions, loadWorkAiDraft } from '../../../_lib/load';
import styles from '../../../works-admin.module.scss';

export const metadata: Metadata = {
  title: 'ロゴアーカイブを編集',
};

interface EditArchiveEntryPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; saved?: string }>;
}

export default async function EditArchiveEntryPage({ params, searchParams }: EditArchiveEntryPageProps) {
  const { id } = await params;
  const { created, saved } = await searchParams;
  const supabase = await createClient();
  const [{ data: entry }, options, aiDraft] = await Promise.all([
    supabase.from('work_archive_entries').select('*').eq('id', id).maybeSingle(),
    loadCreditOptions(),
    loadWorkAiDraft({ type: 'archive', id }),
  ]);
  if (!entry) notFound();

  const successMessage =
    created === '1'
      ? '追加しました。続けて編集できます。'
      : saved === 'published'
        ? '公開設定と変更内容を保存しました（公開ページへの反映は最大1分ほどかかります）。'
        : saved === 'draft'
          ? '下書きとして保存しました。'
          : null;

  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href="/admin/works">実績一覧</Link>
        <span aria-hidden="true">/</span>
        <Link href="/admin/works/archive">ロゴアーカイブ</Link>
        <span aria-hidden="true">/</span>
        <span>編集</span>
      </nav>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{entry.heading.replace(/\n/g, ' ') || '(見出し未設定)'}</h1>
          <StatusBadge
            status={resolveDisplayStatus(
              entry.status as 'draft' | 'published',
              entry.published_at,
              // Server Component は request 単位で1回実行されるため Date.now() の非冪等性は問題にならない
              // eslint-disable-next-line react-hooks/purity
              Date.now(),
            )}
          />
        </div>
      </div>
      {successMessage && (
        <p className={styles.successBanner} role="status">
          {successMessage}
        </p>
      )}

      {aiDraft && (
        <WorkAiReviewPanel
          target={{ type: 'archive', id: entry.id }}
          isPublished={entry.status === 'published'}
          {...aiDraft}
        />
      )}

      <ArchiveEntryForm key={entry.updated_at} values={archiveRowToFormValues(entry)} options={options} />

      <section className={styles.dangerZone}>
        <h2 className={styles.dangerTitle}>危険な操作</h2>
        <p className={styles.note}>削除すると元に戻せません。</p>
        <ConfirmForm action={deleteArchiveEntry} message="この1件を完全に削除します。よろしいですか？この操作は取り消せません。">
          <input type="hidden" name="id" value={entry.id} />
          <PendingSubmitButton className={styles.dangerButton} pendingLabel="削除中...">
            この1件を削除する
          </PendingSubmitButton>
        </ConfirmForm>
      </section>
    </div>
  );
}
