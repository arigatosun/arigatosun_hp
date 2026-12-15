// news_ai_drafts / work_ai_drafts に保存する AIチェック結果・足りない項目・部分修正履歴の型。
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

/** 直した箇所の前後（見比べ用）。label は「タイトル」「本文」など */
export interface AiRevisionDiff {
  label: string;
  before: string;
  after: string;
}

/** 修正前の記事とチェック結果（「元に戻す」で使う） */
export interface AiRevisionSnapshot {
  title: string;
  description: string | null;
  content: unknown;
  checks: AiCheck[];
  /** 実績：本文以外に直した項目の修正前の値（キャッチコピー・見出しなど） */
  fields?: Record<string, unknown>;
}

export interface AiRevision {
  at: string;
  /** answer = 足りない項目への回答 / chat = 確認する人の直しの依頼 */
  source: 'answer' | 'chat';
  answers: { question: string; answer: string }[];
  /** chat のときの依頼文 */
  instruction: string;
  changes: string[];
  diffs: AiRevisionDiff[];
  /** 番号の指定が不正などで当てられなかった編集の数 */
  skippedEdits: number;
  /** 修正前の状態（無い履歴は戻せない） */
  before: AiRevisionSnapshot | null;
  /** 修正後の記事の指紋。戻すときに、そのあと手で編集されていないかを確かめる */
  afterHash: string;
  /** 元に戻した日時 */
  undoneAt: string | null;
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
    const diffs = Array.isArray(r.diffs)
      ? r.diffs.flatMap((d) => {
          if (!d || typeof d !== 'object') return [];
          const o = d as Record<string, unknown>;
          return [{ label: String(o.label ?? ''), before: String(o.before ?? ''), after: String(o.after ?? '') }];
        })
      : [];
    const b = r.before && typeof r.before === 'object' && !Array.isArray(r.before) ? (r.before as Record<string, unknown>) : null;
    const before: AiRevisionSnapshot | null =
      b && typeof b.title === 'string'
        ? {
            title: b.title,
            description: typeof b.description === 'string' ? b.description : null,
            content: b.content,
            checks: parseAiChecks(b.checks),
            ...(b.fields && typeof b.fields === 'object' && !Array.isArray(b.fields)
              ? { fields: b.fields as Record<string, unknown> }
              : {}),
          }
        : null;
    return [
      {
        at: r.at,
        source: r.source === 'chat' ? 'chat' : 'answer',
        answers,
        instruction: typeof r.instruction === 'string' ? r.instruction : '',
        changes,
        diffs,
        skippedEdits: Number(r.skippedEdits) || 0,
        before,
        afterHash: typeof r.afterHash === 'string' ? r.afterHash : '',
        undoneAt: typeof r.undoneAt === 'string' ? r.undoneAt : null,
      },
    ];
  });
}

/** 「元に戻す」ができる修正（まだ戻していない一番新しい修正で、修正前の状態が残っているもの） */
export function getUndoableRevision(revisions: AiRevision[]): AiRevision | null {
  const latest = [...revisions].reverse().find((r) => !r.undoneAt && r.before);
  if (!latest) return null;
  // それより新しい「直さなかった」修正（before なし）があっても、記事は変わっていないので戻してよい
  return latest;
}
