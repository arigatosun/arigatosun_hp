'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { AiQuestion } from '@/lib/news/ai-review';
import AiQuestionAnswers, { type ReviseAnswers } from '../AiQuestionAnswers';
import styles from './AiAnswerStep.module.scss';

interface AiAnswerStepProps {
  newsId: string;
  /** まだ答えていない足りない項目 */
  questions: AiQuestion[];
  /** 実績の画面から使うときの差し替え（既定はニュース） */
  revise?: ReviseAnswers;
  noun?: string;
  links?: { href: string; label: string }[];
}

const NEWS_LINKS = [
  { href: '/admin/news', label: 'ニュース一覧へ' },
  { href: '/admin/news/ai', label: 'もう1件AIで作成する' },
];

/**
 * 担当者の画面（AIで生成したあと）。AI が出した「足りない項目」だけを見せ、分かるものに答えてもらう。
 * AIチェックの結果と公開の操作は、確認する人の編集画面にだけ出す。
 */
export default function AiAnswerStep({
  newsId,
  questions,
  revise,
  noun = '記事',
  links = NEWS_LINKS,
}: AiAnswerStepProps) {
  const [finished, setFinished] = useState(false);
  const done = finished || questions.length === 0;

  if (done) {
    return (
      <div className={styles.root}>
        <p className={styles.done} role="status">
          下書きを保存しました。確認する人に伝えてください。
        </p>
        <div className={styles.links}>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={styles.link}>
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.root}>
      <p className={styles.lead}>
        AIが{noun}の下書きを作りました。AIが「足りない」と判断した項目に、分かるものだけ答えてください。答えると、AIが該当する箇所だけを直します。
      </p>
      <AiQuestionAnswers newsId={newsId} revise={revise} questions={questions} />
      <div className={styles.finish}>
        <button type="button" className={styles.finishButton} onClick={() => setFinished(true)}>
          答え終わった（ここで終える）
        </button>
        <span className={styles.hint}>分からない項目は空欄のままで大丈夫です。「公開する」は押さないでください。</span>
      </div>
    </div>
  );
}
