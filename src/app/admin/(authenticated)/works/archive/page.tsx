import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { deleteArchiveEntry, moveArchiveEntry } from '../../../_actions/works';
import StatusBadge, { resolveDisplayStatus } from '../../news/_components/StatusBadge';
import ConfirmForm from '../../../_components/ConfirmForm';
import PendingSubmitButton from '../../../_components/PendingSubmitButton';
import styles from '../works-admin.module.scss';

export const metadata: Metadata = {
  title: 'ロゴアーカイブ',
};

interface ArchiveListPageProps {
  searchParams: Promise<{ error?: string; deleted?: string }>;
}

/** /works/logo-archive に並ぶ1件ずつの一覧（追加・並べ替え） */
export default async function ArchiveListPage({ searchParams }: ArchiveListPageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: entries, error } = await supabase
    .from('work_archive_entries')
    .select('id, heading, images, status, published_at')
    .order('display_order', { ascending: true })
    .order('published_at', { ascending: false });
  // Server Component は request 単位で1回だけ実行されるため Date.now() の非冪等性は問題にならない
  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now();

  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href="/admin/works">実績一覧</Link>
        <span aria-hidden="true">/</span>
        <span>ロゴアーカイブ</span>
      </nav>
      <header className={styles.header}>
        <h1 className={styles.title}>ロゴアーカイブ</h1>
        <div className={styles.headerActions}>
          <Link href="/works/logo-archive" target="_blank" rel="noopener noreferrer" className={styles.secondaryLink}>
            公開ページを見る
          </Link>
          <Link href="/admin/works/archive/new" className={styles.primaryLink}>
            + 1件追加
          </Link>
        </div>
      </header>
      <p className={styles.note}>上から順に /works/logo-archive に並びます（↑↓で並べ替え）。新しく追加した1件は先頭に入ります。</p>
      {params.deleted === '1' && <p className={styles.successBanner}>削除しました</p>}
      {(params.error || error) && (
        <p className={styles.errorBanner} role="alert">
          {params.error ?? `取得に失敗しました: ${error?.message}`}
        </p>
      )}

      {entries && entries.length > 0 ? (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>並び</th>
                <th>画像</th>
                <th>見出し</th>
                <th>状態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, index) => {
                const firstImage = Array.isArray(entry.images) && typeof entry.images[0] === 'string' ? entry.images[0] : null;
                return (
                  <tr key={entry.id}>
                    <td>
                      <div className={styles.actions}>
                        {(['up', 'down'] as const).map((direction) => (
                          <form key={direction} action={moveArchiveEntry} className={styles.inlineForm}>
                            <input type="hidden" name="id" value={entry.id} />
                            <input type="hidden" name="direction" value={direction} />
                            <button
                              type="submit"
                              className={styles.smallButton}
                              disabled={direction === 'up' ? index === 0 : index === entries.length - 1}
                              aria-label={direction === 'up' ? '1つ上へ' : '1つ下へ'}
                            >
                              {direction === 'up' ? '↑' : '↓'}
                            </button>
                          </form>
                        ))}
                      </div>
                    </td>
                    <td>
                      {firstImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={firstImage} alt="" className={styles.thumb} />
                      ) : (
                        <span className={styles.thumb} />
                      )}
                    </td>
                    <td>
                      <Link href={`/admin/works/archive/${entry.id}/edit`} className={styles.nameLink}>
                        {entry.heading.replace(/\n/g, ' ') || '(見出し未設定)'}
                      </Link>
                    </td>
                    <td>
                      <StatusBadge
                        status={resolveDisplayStatus(entry.status as 'draft' | 'published', entry.published_at, nowMs)}
                      />
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <Link href={`/admin/works/archive/${entry.id}/edit`} className={styles.smallLink}>
                          編集
                        </Link>
                        <ConfirmForm
                          action={deleteArchiveEntry}
                          message="この1件を完全に削除します。よろしいですか？この操作は取り消せません。"
                          className={styles.inlineForm}
                        >
                          <input type="hidden" name="id" value={entry.id} />
                          <PendingSubmitButton className={styles.dangerSmall} pendingLabel="削除中...">
                            削除
                          </PendingSubmitButton>
                        </ConfirmForm>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.empty}>まだありません。</p>
      )}
    </div>
  );
}
