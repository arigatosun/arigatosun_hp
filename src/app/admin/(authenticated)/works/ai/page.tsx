import type { Metadata } from 'next';
import Link from 'next/link';
import WorkAiComposer from '../_components/WorkAiComposer';
import { loadCreditOptions } from '../_lib/load';
import styles from '../works-admin.module.scss';

export const metadata: Metadata = {
  title: '実績をAIで作成',
};

export default async function WorkAiComposePage() {
  const options = await loadCreditOptions();
  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href="/admin/works">実績一覧</Link>
        <span aria-hidden="true">/</span>
        <span>AIで作成</span>
      </nav>
      <div className={styles.header}>
        <h1 className={styles.title}>実績をAIで作成</h1>
      </div>
      <p className={styles.note}>
        担当者が下の欄を埋めて「AIで生成する」を押すと、AIが実績ページの下書きと公開前のチェック結果を作り、
        下書きとして保存します。担当者は、そのあとAIが出した「足りない項目」に答えてください。
        チェック結果の確認と公開は、確認する人が編集画面で行います。{' '}
        <Link href="/admin/works/guide#writer" className={styles.guideLink}>
          使い方を見る
        </Link>
      </p>
      <WorkAiComposer options={options} />
    </div>
  );
}
