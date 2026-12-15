import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { deleteWork } from '../../../../_actions/works';
import ConfirmForm from '../../../../_components/ConfirmForm';
import PendingSubmitButton from '../../../../_components/PendingSubmitButton';
import StatusBadge, { resolveDisplayStatus } from '../../../news/_components/StatusBadge';
import WorkForm from '../../_components/WorkForm';
import WorkAiReviewPanel from '../../_components/WorkAiReviewPanel';
import { loadCreditOptions, loadOtherWorks, loadWorkAiDraft, workRowToFormValues } from '../../_lib/load';
import styles from '../../works-admin.module.scss';

interface EditWorkPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; saved?: string }>;
}

export async function generateMetadata({ params }: EditWorkPageProps): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from('works').select('client_name').eq('id', id).maybeSingle();
  return { title: data?.client_name ? `${data.client_name} の実績を編集` : '実績を編集' };
}

export default async function EditWorkPage({ params, searchParams }: EditWorkPageProps) {
  const { id } = await params;
  const { created, saved } = await searchParams;
  const supabase = await createClient();
  const [{ data: work }, options, otherWorks, aiDraft] = await Promise.all([
    supabase.from('works').select('*').eq('id', id).maybeSingle(),
    loadCreditOptions(),
    loadOtherWorks(id),
    loadWorkAiDraft({ type: 'work', id }),
  ]);
  if (!work) notFound();

  const successMessage =
    created === '1'
      ? '実績を作成しました。続けて編集できます。'
      : saved === 'published'
        ? '公開設定と変更内容を保存しました（公開ページへの反映は最大1分ほどかかります）。'
        : saved === 'draft'
          ? '下書きとして保存しました。'
          : null;
  // 下書きの汎用レイアウトは管理画面のプレビューで、それ以外は公開ページで確かめる
  const previewHref = work.legacy_layout ? `/works/${work.slug}` : `/admin/works/${work.id}/preview`;

  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href="/admin/works">実績一覧</Link>
        <span aria-hidden="true">/</span>
        <span>編集</span>
      </nav>

      <div className={styles.header}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{work.client_name || '(クライアント名未設定)'}</h1>
          <StatusBadge
            status={resolveDisplayStatus(
              work.status as 'draft' | 'published',
              work.published_at,
              // Server Component は request 単位で1回実行されるため Date.now() の非冪等性は問題にならない
              // eslint-disable-next-line react-hooks/purity
              Date.now(),
            )}
          />
        </div>
        {(!work.legacy_layout || work.status === 'published') && (
          <div className={styles.headerActions}>
            <Link href={previewHref} target="_blank" rel="noopener noreferrer" className={styles.secondaryLink}>
              {work.legacy_layout ? '公開ページを見る' : '保存した内容をプレビュー'}
            </Link>
          </div>
        )}
      </div>

      {successMessage && (
        <p className={styles.successBanner} role="status">
          {successMessage}
        </p>
      )}

      {aiDraft && (
        <WorkAiReviewPanel
          target={{ type: 'work', id: work.id }}
          isPublished={work.status === 'published'}
          {...aiDraft}
        />
      )}

      {/* 保存のたびにフォームを作り直して、保存した内容を表示する */}
      <WorkForm key={work.updated_at} values={workRowToFormValues(work)} options={options} otherWorks={otherWorks} />

      <section className={styles.dangerZone}>
        <h2 className={styles.dangerTitle}>危険な操作</h2>
        <p className={styles.note}>削除すると元に戻せません。公開中なら /works からも消えます。</p>
        <ConfirmForm
          action={deleteWork}
          message={`「${work.client_name}」の実績を完全に削除します。よろしいですか？この操作は取り消せません。`}
        >
          <input type="hidden" name="id" value={work.id} />
          <PendingSubmitButton className={styles.dangerButton} pendingLabel="削除中...">
            この実績を削除する
          </PendingSubmitButton>
        </ConfirmForm>
      </section>
    </div>
  );
}
