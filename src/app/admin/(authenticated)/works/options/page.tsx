import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { addWorkOption, deleteWorkOption, moveWorkOption } from '../../../_actions/works';
import ConfirmForm from '../../../_components/ConfirmForm';
import styles from '../works-admin.module.scss';

export const metadata: Metadata = {
  title: 'CREDIT の選択肢',
};

const GROUPS = [
  { kind: 'scope', title: 'SCOPE（担当範囲）', placeholder: '例：PACKAGE' },
  { kind: 'role', title: '役割', placeholder: '例：ILLUSTRATION' },
  { kind: 'member', title: 'メンバー', placeholder: '例：TARO YAMADA' },
] as const;

interface OptionsPageProps {
  searchParams: Promise<{ error?: string; saved?: string; deleted?: string }>;
}

/** 実績の CREDIT で選ぶ選択肢（表記の揺れをなくすため選択式にしている） */
export default async function WorkOptionsPage({ searchParams }: OptionsPageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: options, error } = await supabase
    .from('work_options')
    .select('id, kind, label')
    .order('display_order', { ascending: true });

  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href="/admin/works">実績一覧</Link>
        <span aria-hidden="true">/</span>
        <span>CREDIT の選択肢</span>
      </nav>
      <h1 className={styles.title}>CREDIT の選択肢</h1>
      <p className={styles.note}>
        実績と ロゴアーカイブの CREDIT で選ぶ候補です。英字は大文字で保存されます（SCOPE は「TAGLINE」、槌賀さんは「KOUSHI
        TSUCHIGA」のように表記をそろえます）。消しても、すでに保存した実績の CREDIT は変わりません。
      </p>
      {params.saved === '1' && <p className={styles.successBanner}>選択肢を追加しました</p>}
      {params.deleted === '1' && <p className={styles.successBanner}>選択肢を削除しました</p>}
      {(params.error || error) && (
        <p className={styles.errorBanner} role="alert">
          {params.error ?? `選択肢の取得に失敗しました: ${error?.message}`}
        </p>
      )}

      <div className={styles.optionGroups}>
        {GROUPS.map((group) => {
          const items = (options ?? []).filter((o) => o.kind === group.kind);
          return (
            <section key={group.kind} className={styles.optionGroup}>
              <h2 className={styles.optionTitle}>{group.title}</h2>
              <ul className={styles.optionList}>
                {items.map((item, index) => (
                  <li key={item.id} className={styles.optionItem}>
                    <span>{item.label}</span>
                    {(['up', 'down'] as const).map((direction) => (
                      <form key={direction} action={moveWorkOption} className={styles.inlineForm}>
                        <input type="hidden" name="id" value={item.id} />
                        <input type="hidden" name="kind" value={group.kind} />
                        <input type="hidden" name="direction" value={direction} />
                        <button
                          type="submit"
                          className={styles.smallButton}
                          disabled={direction === 'up' ? index === 0 : index === items.length - 1}
                          aria-label={direction === 'up' ? '1つ上へ' : '1つ下へ'}
                        >
                          {direction === 'up' ? '↑' : '↓'}
                        </button>
                      </form>
                    ))}
                    <ConfirmForm
                      action={deleteWorkOption}
                      message={`選択肢「${item.label}」を削除しますか？`}
                      className={styles.inlineForm}
                    >
                      <input type="hidden" name="id" value={item.id} />
                      <button type="submit" className={styles.dangerSmall}>
                        削除
                      </button>
                    </ConfirmForm>
                  </li>
                ))}
              </ul>
              <form action={addWorkOption} className={styles.addForm}>
                <input type="hidden" name="kind" value={group.kind} />
                <input name="label" required maxLength={80} placeholder={group.placeholder} className={styles.input} />
                <button type="submit" className={styles.smallButton}>
                  追加
                </button>
              </form>
            </section>
          );
        })}
      </div>
    </div>
  );
}
