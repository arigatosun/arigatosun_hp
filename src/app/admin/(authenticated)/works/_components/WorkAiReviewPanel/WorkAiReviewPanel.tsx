'use client';

import type { AiCheck, AiQuestion, AiRevision } from '@/lib/news/ai-review';
import {
  chatReviseWorkDraft,
  reviseWorkDraft,
  undoWorkRevision,
  type WorkAiTarget,
} from '../../../../_actions/works-ai-compose';
import AiReviewPanel from '../../../news/_components/AiReviewPanel';
import styles from './WorkAiReviewPanel.module.scss';

interface WorkAiReviewPanelProps {
  target: WorkAiTarget;
  isPublished: boolean;
  checks: AiCheck[];
  questions: AiQuestion[];
  revisions: AiRevision[];
  inputText: string;
  /** 「AIに案を出してもらう」のときのキャッチコピー3案 */
  catchcopyOptions: string[];
  /** これまでに使った AI の利用料（記録がなければ null） */
  usageText: string | null;
}

/** 確認する人の画面（実績の編集画面の上）。AIチェックの結果・足りない項目・AIとのやり取り欄 */
export default function WorkAiReviewPanel({ target, catchcopyOptions, ...rest }: WorkAiReviewPanelProps) {
  return (
    <AiReviewPanel
      newsId={target.id}
      {...rest}
      actions={{
        revise: (answers) => reviseWorkDraft(target, answers),
        chat: (instruction) => chatReviseWorkDraft(target, instruction),
        undo: (revisionAt) => undoWorkRevision(target, revisionAt),
      }}
      noun="ページ"
      guideHref="/admin/works/guide#reviewer"
      chatPlaceholder="例：キャッチコピーを2案目に／この見出しを短く"
    >
      {catchcopyOptions.length > 0 && (
        <div className={styles.options}>
          <p className={styles.optionsTitle}>キャッチコピーの案（今は1案目が入っています）</p>
          <ol className={styles.optionsList}>
            {catchcopyOptions.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ol>
          <p className={styles.optionsNote}>
            ほかの案にするときは、下の「AIに直してもらう」に「キャッチコピーを2案目に」のように書くか、フォームで直接書き換えてください。
          </p>
        </div>
      )}
    </AiReviewPanel>
  );
}
