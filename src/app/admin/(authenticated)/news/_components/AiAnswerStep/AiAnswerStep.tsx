'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { AiQuestion } from '@/lib/news/ai-review';
import AiQuestionAnswers from '../AiQuestionAnswers';
import styles from './AiAnswerStep.module.scss';

interface AiAnswerStepProps {
  newsId: string;
  /** まだ答えていない足りない項目 */
  questions: AiQuestion[];
}

/**
 * 担当者の画面（AIで生成したあと）。AI が出した「足りない項目」だけを見せ、分かるものに答えてもらう。
 * AIチェックの結果と公開の操作は、確認する人の編集画面にだけ出す。
 */
export default function AiAnswerStep({ newsId, questions }: AiAnswerStepProps) {
  const [finished, setFinished] = useState(false);
  const done = finished || questions.length === 0;

  if (done) {
    return (
      <div className={styles.root}>
        <p className={styles.done} role="status">
          下書きを保存しました。確認する人に伝えてください。
        </p>
        <div className={styles.links}>
          <Link href="/admin/news" className={styles.link}>
            ニュース一覧へ
          </Link>
          <Link href="/admin/news/ai" className={styles.link}>
            もう1件AIで作成する
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.root}>
      <p className={styles.lead}>
        AIが記事の下書きを作りました。AIが「足りない」と判断した項目に、分かるものだけ答えてください。答えると、AIが該当する箇所だけを直します。
      </p>
      <AiQuestionAnswers newsId={newsId} questions={questions} />
      <div className={styles.finish}>
        <button type="button" className={styles.finishButton} onClick={() => setFinished(true)}>
          答え終わった（ここで終える）
        </button>
        <span className={styles.hint}>分からない項目は空欄のままで大丈夫です。「公開する」は押さないでください。</span>
      </div>
    </div>
  );
}
