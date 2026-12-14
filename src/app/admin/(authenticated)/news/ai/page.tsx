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
        下書きとして保存します。担当者は、そのあとAIが出した「足りない項目」に答えてください。
        チェック結果の確認と公開は、確認する人が編集画面で行います。{' '}
        <Link href="/admin/news/guide#writer" className={styles.guideLink}>
          使い方を見る
        </Link>
      </p>
      <AiComposer />
    </div>
  );
}
