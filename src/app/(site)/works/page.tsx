import type { Metadata } from 'next';
import WorksListSection from '@/components/ui/WorksListSection';
import { getAllWorks } from '@/lib/works/queries';
import styles from './page.module.scss';

// 実績は Supabase の works テーブルから読む。管理画面での更新を60秒以内に反映する
export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Works',
  alternates: { canonical: '/works' },
  description:
    '株式会社アリガトサンの実績一覧。AI開発・デザイン・ブランディング・IPコンテンツ等のクリエイティブワークをご紹介します。',
};

export default async function WorksPage() {
  const works = await getAllWorks();

  return (
    <div className={styles.page}>
      <WorksListSection works={works} />
    </div>
  );
}
