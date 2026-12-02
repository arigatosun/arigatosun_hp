// news_ai_drafts に保存する AIチェック結果・足りない項目・部分修正履歴の型。
// サーバー（ai-compose）と編集画面（AiReviewPanel）で共有する。

export interface AiCheck {
  item: string;
  status: 'OK' | '要確認';
  detail: string;
}

export interface AiQuestion {
  id: string;
  question: string;
  answer: string;
  resolved: boolean;
}

export interface AiRevision {
  at: string;
  answers: { question: string; answer: string }[];
  changes: string[];
  /** 番号の指定が不正などで当てられなかった編集の数 */
  skippedEdits: number;
}

export function parseAiChecks(raw: unknown): AiCheck[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((c) => {
    if (!c || typeof c !== 'object') return [];
    const o = c as Record<string, unknown>;
    const item = String(o.item ?? '').trim();
    if (!item) return [];
    return [{ item, status: o.status === 'OK' ? 'OK' : '要確認', detail: String(o.detail ?? '').trim() }];
  });
}

export function parseAiQuestions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((q) => String(q ?? '').trim()).filter(Boolean);
}

/** news_ai_drafts.questions を読み取る */
export function parseStoredQuestions(raw: unknown): AiQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const q = item as Record<string, unknown>;
    if (typeof q.id !== 'string' || typeof q.question !== 'string') return [];
    return [
      { id: q.id, question: q.question, answer: typeof q.answer === 'string' ? q.answer : '', resolved: q.resolved === true },
    ];
  });
}

/** news_ai_drafts.revisions を読み取る */
export function parseStoredRevisions(raw: unknown): AiRevision[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const r = item as Record<string, unknown>;
    if (typeof r.at !== 'string') return [];
    const answers = Array.isArray(r.answers)
      ? r.answers.flatMap((a) =>
          a && typeof a === 'object'
            ? [{ question: String((a as Record<string, unknown>).question ?? ''), answer: String((a as Record<string, unknown>).answer ?? '') }]
            : [],
        )
      : [];
    const changes = Array.isArray(r.changes) ? r.changes.map((c) => String(c)) : [];
    return [{ at: r.at, answers, changes, skippedEdits: Number(r.skippedEdits) || 0 }];
  });
}
