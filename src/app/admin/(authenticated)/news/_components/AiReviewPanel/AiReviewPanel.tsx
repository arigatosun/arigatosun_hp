'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { reviseNewsArticle } from '../../../../_actions/ai-compose';
import type { AiCheck, AiQuestion, AiRevision } from '@/lib/news/ai-review';
import styles from './AiReviewPanel.module.scss';

interface AiReviewPanelProps {
  newsId: string;
  isPublished: boolean;
  checks: AiCheck[];
  questions: AiQuestion[];
  revisions: AiRevision[];
  /** 担当者の入力（AI に渡したテキスト） */
  inputText: string;
}

export default function AiReviewPanel({
  newsId,
  isPublished,
  checks,
  questions,
  revisions,
  inputText,
}: AiReviewPanelProps) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [revising, startRevise] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ changes: string[]; skipped: number } | null>(null);

  const needsCheck = checks.filter((c) => c.status === '要確認');
  const okChecks = checks.filter((c) => c.status === 'OK');
  const openQuestions = questions.filter((q) => !q.resolved);
  const hasAnswer = openQuestions.some((q) => answers[q.id]?.trim());

  const handleRevise = () => {
    const message =
      '回答をもとに、記事の該当箇所だけをAIが直して保存します。\n下のフォームで保存していない編集は消えます。よろしいですか？';
    if (!window.confirm(message)) return;
    setError(null);
    setResult(null);
    startRevise(async () => {
      const res = await reviseNewsArticle(
        newsId,
        openQuestions.map((q) => ({ id: q.id, answer: answers[q.id] ?? '' })),
      );
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setAnswers({});
      setResult({ changes: res.changes, skipped: res.skipped });
      router.refresh();
    });
  };

  return (
    <section className={styles.root} aria-label="AIチェックの結果">
      <h2 className={styles.title}>AIチェックの結果</h2>
      <p className={styles.note}>
        要確認 {needsCheck.length} 件 / OK {okChecks.length} 件。内容を確かめてから「公開する」を押してください。
      </p>

      {needsCheck.length > 0 && (
        <ul className={styles.checkList}>
          {needsCheck.map((c, i) => (
            <li key={`${c.item}-${i}`} className={styles.checkItem} data-status="needs-check">
              <span className={styles.badge}>要確認</span>
              <div>
                <p className={styles.checkName}>{c.item}</p>
                {c.detail && <p className={styles.checkDetail}>{c.detail}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {okChecks.length > 0 && (
        <details className={styles.details}>
          <summary>OK の項目（{okChecks.length} 件）</summary>
          <ul className={styles.checkList}>
            {okChecks.map((c, i) => (
              <li key={`${c.item}-${i}`} className={styles.checkItem} data-status="ok">
                <span className={styles.badge}>OK</span>
                <div>
                  <p className={styles.checkName}>{c.item}</p>
                  {c.detail && <p className={styles.checkDetail}>{c.detail}</p>}
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}

      <h3 className={styles.subTitle}>足りない項目</h3>
      {openQuestions.length === 0 ? (
        <p className={styles.note}>足りない項目はありません。</p>
      ) : isPublished ? (
        <p className={styles.note}>公開中の記事は自動で直せません。下書きに戻してから回答してください。</p>
      ) : (
        <>
          <p className={styles.note}>
            分かるものだけ答えてください。答えた項目に関係する箇所だけをAIが直します（記事全体は作り直しません）。
          </p>
          {openQuestions.map((q, i) => (
            <div key={q.id} className={styles.question}>
              <label htmlFor={`ai-answer-${q.id}`} className={styles.questionLabel}>
                {i + 1}. {q.question}
              </label>
              <textarea
                id={`ai-answer-${q.id}`}
                className={styles.textarea}
                rows={2}
                value={answers[q.id] ?? ''}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
              />
            </div>
          ))}
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.button}
              onClick={handleRevise}
              disabled={revising || !hasAnswer}
            >
              {revising ? 'AIが直しています…' : '回答を反映する（該当箇所だけ直す）'}
            </button>
          </div>
        </>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {result && (
        <div className={styles.result} role="status">
          <p className={styles.checkName}>直した箇所</p>
          {result.changes.length > 0 ? (
            <ul>
              {result.changes.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          ) : (
            <p className={styles.checkDetail}>直す必要のある箇所はありませんでした。</p>
          )}
          {result.skipped > 0 && (
            <p className={styles.checkDetail}>
              AIの指定が不正だったため、{result.skipped} 件の修正は当てていません。本文を確認してください。
            </p>
          )}
        </div>
      )}

      {revisions.length > 0 && (
        <details className={styles.details}>
          <summary>回答と修正の履歴（{revisions.length} 回）</summary>
          {revisions
            .slice()
            .reverse()
            .map((r) => (
              <div key={r.at} className={styles.revision}>
                <p className={styles.checkDetail}>{new Date(r.at).toLocaleString('ja-JP')}</p>
                <ul>
                  {r.answers.map((a, i) => (
                    <li key={`a-${i}`}>
                      {a.question} → {a.answer}
                    </li>
                  ))}
                </ul>
                {r.changes.length > 0 && (
                  <ul>
                    {r.changes.map((c, i) => (
                      <li key={`c-${i}`}>直した箇所：{c}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
        </details>
      )}

      <details className={styles.details}>
        <summary>担当者の入力を見る</summary>
        <pre className={styles.input}>{inputText}</pre>
      </details>
    </section>
  );
}
