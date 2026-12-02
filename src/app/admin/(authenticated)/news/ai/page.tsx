import type { Metadata } from 'next';
import Link from 'next/link';
import AiComposer from '../_components/AiComposer';
import styles from './page.module.scss';

export const metadata: Metadata = {
  title: 'AIで作成',
};

export default function NewsAiComposePage() {
  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href="/admin/news" className={styles.breadcrumbLink}>
          ニュース一覧
        </Link>
        <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
        <span>AIで作成</span>
      </nav>
      <h1 className={styles.title}>AIでニュースを作成</h1>
      <p className={styles.lead}>
        担当者が下の欄を埋めて「AIで生成する」を押すと、AIが記事の下書きと公開前のチェック結果を作り、
        下書きとして保存します。編集画面でチェック結果と足りない項目を確認・修正してから公開してください。
        「公開する」は西本さんが押す運用です。
      </p>
      <AiComposer />
    </div>
  );
}
