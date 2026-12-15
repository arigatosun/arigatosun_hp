import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { parseWorkImage } from '@/lib/works/mapping';
import { WORK_KIND_LABELS } from '@/lib/works/admin-form';
import { deleteWork, moveWork } from '../../_actions/works';
import StatusBadge, { resolveDisplayStatus } from '../news/_components/StatusBadge';
import ConfirmForm from '../../_components/ConfirmForm';
import PendingSubmitButton from '../../_components/PendingSubmitButton';
import styles from './works-admin.module.scss';

export const metadata: Metadata = {
  title: '実績一覧',
};

interface WorksListPageProps {
  searchParams: Promise<{ error?: string; deleted?: string }>;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default async function WorksListPage({ searchParams }: WorksListPageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: works, error: fetchError } = await supabase
    .from('works')
    .select('id, slug, kind, status, published_at, updated_at, client_name, card, legacy_layout')
    .order('display_order', { ascending: true })
    .order('published_at', { ascending: false });
  // Server Component は request 単位で1回だけ実行されるため Date.now() の非冪等性は問題にならない
  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now();

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <h1 className={styles.title}>実績管理</h1>
        <div className={styles.headerActions}>
          <Link href="/admin/works/archive" className={styles.secondaryLink}>
            ロゴアーカイブ
          </Link>
          <Link href="/admin/works/options" className={styles.secondaryLink}>
            CREDIT の選択肢
          </Link>
          <Link href="/admin/works/guide" className={styles.secondaryLink}>
            AIで作成の使い方
          </Link>
          <Link href="/admin/works/ai" className={styles.secondaryLink}>
            ✦ AIで作成
          </Link>
          <Link href="/admin/works/new" className={styles.primaryLink}>
            + 新規作成
          </Link>
        </div>
      </header>

      {params.deleted === '1' && (
        <p className={styles.successBanner} role="status">
          実績を削除しました
        </p>
      )}
      {params.error && (
        <p className={styles.errorBanner} role="alert">
          {params.error}
        </p>
      )}
      {fetchError && (
        <p className={styles.errorBanner} role="alert">
          実績の取得に失敗しました: {fetchError.message}
        </p>
      )}

      <p className={styles.note}>
        上から順に /works の一覧に並びます（↑↓で並べ替え）。新しく作った実績は先頭に入ります。
        「専用レイアウト」の実績は、本文とメイン画像をエンジニアが管理しています。
      </p>

      {works && works.length > 0 ? (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>並び</th>
                <th>カード</th>
                <th>実績</th>
                <th>形</th>
                <th>状態</th>
                <th>公開日時</th>
                <th>最終更新</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {works.map((work, index) => {
                const card = work.card && typeof work.card === 'object' && !Array.isArray(work.card) ? work.card : {};
                const image = parseWorkImage((card as { image?: unknown }).image);
                const title = typeof (card as { title?: unknown }).title === 'string' ? (card as { title: string }).title : '';
                return (
                  <tr key={work.id}>
                    <td>
                      <div className={styles.actions}>
                        {(['up', 'down'] as const).map((direction) => (
                          <form key={direction} action={moveWork} className={styles.inlineForm}>
                            <input type="hidden" name="id" value={work.id} />
                            <input type="hidden" name="direction" value={direction} />
                            <button
                              type="submit"
                              className={styles.smallButton}
                              disabled={direction === 'up' ? index === 0 : index === works.length - 1}
                              aria-label={direction === 'up' ? '1つ上へ' : '1つ下へ'}
                            >
                              {direction === 'up' ? '↑' : '↓'}
                            </button>
                          </form>
                        ))}
                      </div>
                    </td>
                    <td>
                      {image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={image.src} alt="" className={styles.thumb} />
                      ) : (
                        <span className={styles.thumb} />
                      )}
                    </td>
                    <td>
                      <Link href={`/admin/works/${work.id}/edit`} className={styles.nameLink}>
                        {work.client_name || '(クライアント名未設定)'}
                      </Link>
                      <span className={styles.sub}>{title.replace(/\n/g, '')}</span>
                      <span className={styles.sub}>
                        /works/{work.slug}
                        {work.legacy_layout ? '・専用レイアウト' : ''}
                      </span>
                    </td>
                    <td>
                      <span className={styles.tag}>
                        {WORK_KIND_LABELS[work.kind as keyof typeof WORK_KIND_LABELS] ?? work.kind}
                      </span>
                    </td>
                    <td>
                      <StatusBadge
                        status={resolveDisplayStatus(work.status as 'draft' | 'published', work.published_at, nowMs)}
                      />
                    </td>
                    <td>{formatDate(work.published_at)}</td>
                    <td>{formatDate(work.updated_at)}</td>
                    <td>
                      <div className={styles.actions}>
                        <Link href={`/admin/works/${work.id}/edit`} className={styles.smallLink}>
                          編集
                        </Link>
                        <ConfirmForm
                          action={deleteWork}
                          message={`「${work.client_name}」の実績を完全に削除します。よろしいですか？この操作は取り消せません。`}
                          className={styles.inlineForm}
                        >
                          <input type="hidden" name="id" value={work.id} />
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
        <p className={styles.empty}>実績がまだありません。</p>
      )}
    </div>
  );
}
