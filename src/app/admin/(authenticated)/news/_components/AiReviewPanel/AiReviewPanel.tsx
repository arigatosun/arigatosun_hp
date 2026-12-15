'use client';

import { useState, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { chatReviseNewsArticle, undoNewsRevision } from '../../../../_actions/ai-compose';
import { formatAiCostYen } from '@/lib/ai-usage';
import { getUndoableRevision, type AiCheck, type AiQuestion, type AiRevision, type AiRevisionDiff } from '@/lib/news/ai-review';
import AiQuestionAnswers, { type ReviseAnswers } from '../AiQuestionAnswers';
import AiCostNote from '../AiCostNote';
import RevisionDiffs from '../RevisionDiffs';
import styles from './AiReviewPanel.module.scss';

interface AiReviewPanelProps {
  newsId: string;
  isPublished: boolean;
  checks: AiCheck[];
  questions: AiQuestion[];
  revisions: AiRevision[];
  /** 担当者の入力（AI に渡したテキスト） */
  inputText: string;
  /** 実績の画面から使うときの差し替え（既定はニュース） */
  actions?: {
    revise: ReviseAnswers;
    chat: (instruction: string) => ReturnType<typeof chatReviseNewsArticle>;
    undo: (revisionAt: string) => ReturnType<typeof undoNewsRevision>;
  };
  noun?: string;
  guideHref?: string | null;
  chatPlaceholder?: string;
  /** チェック結果の下に足す内容（実績のキャッチコピーの案など） */
  children?: ReactNode;
  /** この下書きでこれまでに使った AI の利用料（記録がなければ出さない） */
  usageText?: string | null;
}

const UNSAVED_WARNING = '下のフォームで保存していない編集は消えます。よろしいですか？';

export default function AiReviewPanel({
  newsId,
  isPublished,
  checks,
  questions,
  revisions,
  inputText,
  actions,
  noun = '記事',
  guideHref = '/admin/news/guide#reviewer',
  chatPlaceholder = '例：タイトルを短く／2段落目を削る',
  children,
  usageText,
}: AiReviewPanelProps) {
  const router = useRouter();
  const [instruction, setInstruction] = useState('');
  const [chatting, startChat] = useTransition();
  const [undoing, startUndo] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [chatResult, setChatResult] = useState<{
    changes: string[];
    diffs: AiRevisionDiff[];
    skipped: number;
    costUsd: number | null;
  } | null>(null);

  const needsCheck = checks.filter((c) => c.status === '要確認');
  const okChecks = checks.filter((c) => c.status === 'OK');
  const openQuestions = questions.filter((q) => !q.resolved);
  const undoable = getUndoableRevision(revisions);
  const busy = chatting || undoing;

  const handleChat = () => {
    if (!window.confirm(`依頼に関係する箇所だけをAIが直して保存します。\n${UNSAVED_WARNING}`)) return;
    setError(null);
    setChatResult(null);
    startChat(async () => {
      const res = await (actions ? actions.chat(instruction) : chatReviseNewsArticle(newsId, instruction));
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setInstruction('');
      setChatResult({ changes: res.changes, diffs: res.diffs, skipped: res.skipped, costUsd: res.costUsd });
      router.refresh();
    });
  };

  const handleUndo = (revision: AiRevision) => {
    if (!window.confirm(`この修正の前の${noun}とAIチェックの結果に戻します。\n${UNSAVED_WARNING}`)) return;
    setError(null);
    setChatResult(null);
    startUndo(async () => {
      const res = await (actions ? actions.undo(revision.at) : undoNewsRevision(newsId, revision.at));
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  };

  return (
    <section className={styles.root} aria-label="AIチェックの結果">
      <h2 className={styles.title}>AIチェックの結果</h2>
      <p className={styles.note}>
        要確認 {needsCheck.length} 件 / OK {okChecks.length} 件。内容を確かめてから「公開する」を押してください。{' '}
        {guideHref && (
          <Link href={guideHref} className={styles.guideLink}>
            使い方を見る
          </Link>
        )}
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

      {children}

      <h3 className={styles.subTitle}>残っている足りない項目</h3>
      {openQuestions.length === 0 ? (
        <p className={styles.note}>足りない項目はありません。</p>
      ) : isPublished ? (
        <p className={styles.note}>公開中の{noun}は自動で直せません。下書きに戻してから回答してください。</p>
      ) : (
        <>
          <p className={styles.note}>
            分かるものだけ答えてください。答えた項目に関係する箇所だけをAIが直します（{noun}全体は作り直しません）。
          </p>
          <AiQuestionAnswers
            newsId={newsId}
            revise={actions?.revise}
            questions={openQuestions}
            confirmMessage={`回答をもとに、${noun}の該当箇所だけをAIが直して保存します。\n${UNSAVED_WARNING}`}
          />
        </>
      )}

      <h3 className={styles.subTitle}>AIに直してもらう</h3>
      {isPublished ? (
        <p className={styles.note}>公開中の{noun}は自動で直せません。下書きに戻してから依頼してください。</p>
      ) : (
        <>
          <p className={styles.note}>
            直したいことを書くと、AIが該当する箇所だけを直し、AIチェックをやり直します。書いた事実は{noun}の材料として使われます。
          </p>
          <textarea
            className={styles.textarea}
            rows={3}
            value={instruction}
            placeholder={chatPlaceholder}
            aria-label="AIへの直しの依頼"
            onChange={(e) => setInstruction(e.target.value)}
          />
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.button}
              onClick={handleChat}
              disabled={busy || !instruction.trim()}
            >
              {chatting ? 'AIが直しています…' : 'AIに直してもらう'}
            </button>
          </div>
          <AiCostNote kind="revise" />
        </>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {chatResult && (
        <div className={styles.result} role="status">
          <p className={styles.checkName}>直した箇所</p>
          <RevisionDiffs changes={chatResult.changes} diffs={chatResult.diffs} skipped={chatResult.skipped} />
          {chatResult.costUsd !== null && <AiCostNote text={`今回の利用料：${formatAiCostYen(chatResult.costUsd)}`} />}
        </div>
      )}
      {usageText && <AiCostNote text={usageText} />}

      {revisions.length > 0 && (
        <details className={styles.details}>
          <summary>やり取りと修正の履歴（{revisions.length} 回）</summary>
          {revisions
            .slice()
            .reverse()
            .map((r) => (
              <div key={r.at} className={styles.revision}>
                <p className={styles.checkDetail}>
                  {new Date(r.at).toLocaleString('ja-JP')}　{r.source === 'chat' ? '直しの依頼' : '足りない項目への回答'}
                  {r.undoneAt && '（元に戻しました）'}
                </p>
                {r.instruction && <p className={styles.checkDetail}>依頼：{r.instruction}</p>}
                {r.answers.length > 0 && (
                  <ul>
                    {r.answers.map((a, i) => (
                      <li key={`a-${i}`}>
                        {a.question} → {a.answer}
                      </li>
                    ))}
                  </ul>
                )}
                <RevisionDiffs changes={r.changes} diffs={r.diffs} skipped={r.skippedEdits} />
                {!isPublished && undoable?.at === r.at && (
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => handleUndo(r)}
                      disabled={busy}
                    >
                      {undoing ? '戻しています…' : 'この修正を元に戻す'}
                    </button>
                  </div>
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
