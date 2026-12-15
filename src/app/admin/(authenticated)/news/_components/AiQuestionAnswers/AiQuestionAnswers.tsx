'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { reviseNewsArticle } from '../../../../_actions/ai-compose';
import { formatAiCostYen } from '@/lib/ai-usage';
import type { AiQuestion, AiRevisionDiff } from '@/lib/news/ai-review';
import AiCostNote from '../AiCostNote';
import RevisionDiffs from '../RevisionDiffs';
import styles from './AiQuestionAnswers.module.scss';

export type ReviseAnswers = (
  answers: { id: string; answer: string }[],
) => Promise<
  | { ok: true; changes: string[]; diffs: AiRevisionDiff[]; skipped: number; costUsd: number | null }
  | { ok: false; error: string }
>;

interface AiQuestionAnswersProps {
  newsId: string;
  /** 回答を反映する処理（既定はニュース。実績の画面から差し替える） */
  revise?: ReviseAnswers;
  /** まだ答えていない足りない項目 */
  questions: AiQuestion[];
  /** 反映前に確認ダイアログを出すときの文面 */
  confirmMessage?: string;
  /** 反映が終わったとき */
  onRevised?: () => void;
}

/** 足りない項目に答えてもらい、AI が該当箇所だけを直す（担当者の画面・確認する人の画面で共有） */
export default function AiQuestionAnswers({
  newsId,
  revise,
  questions,
  confirmMessage,
  onRevised,
}: AiQuestionAnswersProps) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [revising, startRevise] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    changes: string[];
    diffs: AiRevisionDiff[];
    skipped: number;
    costUsd: number | null;
  } | null>(null);

  const hasAnswer = questions.some((q) => answers[q.id]?.trim());

  const handleRevise = () => {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    setError(null);
    setResult(null);
    startRevise(async () => {
      const payload = questions.map((q) => ({ id: q.id, answer: answers[q.id] ?? '' }));
      const res = await (revise ? revise(payload) : reviseNewsArticle(newsId, payload));
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setAnswers({});
      setResult({ changes: res.changes, diffs: res.diffs, skipped: res.skipped, costUsd: res.costUsd });
      onRevised?.();
      router.refresh();
    });
  };

  return (
    <div className={styles.root}>
      {questions.map((q, i) => (
        <div key={q.id} className={styles.question}>
          <label htmlFor={`ai-answer-${q.id}`} className={styles.questionLabel}>
            {i + 1}. {q.question}
          </label>
          <textarea
            id={`ai-answer-${q.id}`}
            className={styles.textarea}
            rows={2}
            value={answers[q.id] ?? ''}
            placeholder="分からなければ空欄のままで大丈夫です"
            onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
          />
        </div>
      ))}
      {questions.length > 0 && (
        <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={handleRevise} disabled={revising || !hasAnswer}>
            {revising ? 'AIが直しています…' : '回答を反映する（該当箇所だけ直す）'}
          </button>
        </div>
      )}
      {questions.length > 0 && <AiCostNote kind="revise" />}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {result && (
        <div className={styles.result} role="status">
          <p className={styles.resultTitle}>直した箇所</p>
          <RevisionDiffs changes={result.changes} diffs={result.diffs} skipped={result.skipped} />
          {result.costUsd !== null && <AiCostNote text={`今回の利用料：${formatAiCostYen(result.costUsd)}`} />}
        </div>
      )}
    </div>
  );
}
