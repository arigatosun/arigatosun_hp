import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { parseStoredQuestions } from '@/lib/news/ai-review';
import AiAnswerStep from '../../_components/AiAnswerStep';
import styles from './page.module.scss';

export const metadata: Metadata = {
  title: '足りない項目に答える',
};

interface QuestionsPageProps {
  params: Promise<{ id: string }>;
}

/** 担当者の画面：AIで生成したあと、AI が出した「足りない項目」だけに答える */
export default async function NewsAiQuestionsPage({ params }: QuestionsPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: news }, { data: draft }] = await Promise.all([
    supabase.from('news').select('id, title').eq('id', id).maybeSingle(),
    supabase.from('news_ai_drafts').select('questions').eq('news_id', id).maybeSingle(),
  ]);
  if (!news || !draft) notFound();

  const openQuestions = parseStoredQuestions(draft.questions).filter((q) => !q.resolved);

  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumb} aria-label="パンくず">
        <Link href="/admin/news" className={styles.breadcrumbLink}>
          ニュース一覧
        </Link>
        <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
        <span>足りない項目に答える</span>
      </nav>
      <h1 className={styles.title}>足りない項目に答える</h1>
      <p className={styles.articleTitle}>記事：{news.title || '(タイトル未設定)'}</p>
      <Link href="/admin/news/guide#writer" className={styles.guideLink}>
        使い方を見る
      </Link>
      <AiAnswerStep newsId={news.id} questions={openQuestions} />
    </div>
  );
}
