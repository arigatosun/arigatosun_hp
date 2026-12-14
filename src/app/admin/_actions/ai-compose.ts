'use server';

import { createHash } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { revalidatePath } from 'next/cache';
import { requireAdminUser } from './_lib/auth-guard';
import { fetchUrlText } from './_lib/fetch-url';
import {
  extractInternalUrls,
  formatNewsAiInput,
  getStopReason,
  parseNewsAiInput,
  validateNewsAiInput,
  type NewsAiInput,
} from '@/lib/news/ai-compose-input';
import {
  applyBlockEdits,
  getTopLevelNodes,
  markdownToTiptap,
  nodeToMarkdown,
  tiptapToMarkdown,
  tiptapToNumberedBlocks,
  type BlockEdit,
} from '@/lib/news/ai-markdown';
import {
  getUndoableRevision,
  parseAiChecks,
  parseAiQuestions,
  parseStoredQuestions,
  parseStoredRevisions,
  type AiCheck,
  type AiQuestion,
  type AiRevision,
  type AiRevisionDiff,
} from '@/lib/news/ai-review';
import {
  NEWS_AI_CHAT_INSTRUCTIONS,
  NEWS_AI_INSTRUCTIONS,
  NEWS_AI_REVISION_INSTRUCTIONS,
} from '@/lib/news/ai-compose-prompt';
import type { Json, TablesInsert } from '@/types/supabase';

// 記事生成・部分修正に使う Claude モデル。env で上書き可。
const AI_MODEL = process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-4-6';
const MAX_TOKENS = 16000;
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const SLUG_MAX = 100;
const TITLE_MAX = 200;
const DESCRIPTION_MAX = 200;
const THUMBNAIL_ALT_MAX = 150;
const CHAT_INSTRUCTION_MAX = 2000;
// お手本記事（依頼書「記事の形」で指定された記事）
const EXAMPLE_ARTICLE_SLUG = 'ai-seminar-arkade';

const CATEGORY_SLUG_BY_AI_LABEL: Record<string, string> = {
  EVENTS: 'events',
  COLUMN: 'column',
  INFORMATION: 'information',
};

// 半角英小文字・数字・ハイフンのみの slug に正規化する。
function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX);
}

const CHECKS_SCHEMA = {
  type: 'array',
  description: 'AIチェックの結果',
  items: {
    type: 'object',
    properties: {
      item: { type: 'string', description: 'チェック項目' },
      status: { type: 'string', enum: ['OK', '要確認'] },
      detail: { type: 'string', description: '要確認のときは理由と該当箇所。OKなら空でよい' },
    },
    required: ['item', 'status'],
  },
} as const;

const QUESTIONS_SCHEMA = {
  type: 'array',
  description: '足りない項目（担当者か確認する人に聞く短い質問）',
  items: { type: 'string' },
} as const;

const ARTICLE_TOOL: Anthropic.Tool = {
  name: 'submit_news_article',
  description: 'ニュース記事の下書きと、公開前のチェック結果を提出する。',
  input_schema: {
    type: 'object',
    properties: {
      stop: { type: 'boolean', description: '「0. 最初に判断すること」で記事を作らないとき true' },
      stopReason: { type: 'string', description: '記事を作らない理由' },
      title: { type: 'string' },
      slug: { type: 'string', description: '半角英小文字・数字・ハイフン' },
      category: { type: 'string', enum: ['EVENTS', 'COLUMN', 'INFORMATION', '要確認'] },
      description: { type: 'string', description: '説明文（120字以内）' },
      thumbnailImage: { type: 'integer', description: 'サムネイルにする画像の番号。画像がなければ 0' },
      thumbnailAlt: { type: 'string', description: 'サムネイルの代替テキスト' },
      body: { type: 'string', description: '本文（決められた書き方のマークダウン）' },
      checks: CHECKS_SCHEMA,
      questions: QUESTIONS_SCHEMA,
    },
    required: ['stop'],
  },
};

const REVISION_TOOL: Anthropic.Tool = {
  name: 'submit_news_revision',
  description: '足りない項目への回答や直しの依頼を反映した、部分的な修正を提出する。',
  input_schema: {
    type: 'object',
    properties: {
      title: { type: 'string', description: '新しいタイトル。直さないときは空' },
      description: { type: 'string', description: '新しい説明文。直さないときは空' },
      edits: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            op: { type: 'string', enum: ['replace', 'insert_after', 'delete'] },
            block: { type: 'integer', description: 'ブロック番号（insert_after の 0 は先頭）' },
            text: { type: 'string', description: 'replace / insert_after のテキスト' },
          },
          required: ['op', 'block'],
        },
      },
      changes: { type: 'array', items: { type: 'string' }, description: '直した箇所の説明' },
      checks: CHECKS_SCHEMA,
      questions: QUESTIONS_SCHEMA,
    },
    required: ['edits', 'changes', 'checks', 'questions'],
  },
};

async function callTool(tool: Anthropic.Tool, userText: string): Promise<
  { ok: true; input: Record<string, unknown> } | { ok: false; error: string }
> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  let message: Anthropic.Message;
  try {
    message = await client.messages.create({
      model: AI_MODEL,
      max_tokens: MAX_TOKENS,
      // 指示文 + ツール定義は毎回同じなのでプロンプトキャッシュに載せる
      system: [{ type: 'text', text: NEWS_AI_INSTRUCTIONS, cache_control: { type: 'ephemeral' } }],
      tools: [{ ...tool, cache_control: { type: 'ephemeral' } } as Anthropic.Tool],
      tool_choice: { type: 'tool', name: tool.name },
      messages: [{ role: 'user', content: userText }],
    });
  } catch (err) {
    console.error('[ai-compose] Anthropic API error', err);
    const msg = err instanceof Error ? err.message : '生成に失敗しました';
    return { ok: false, error: `AI生成に失敗しました: ${msg}` };
  }

  if (message.stop_reason === 'max_tokens') {
    return { ok: false, error: 'AIの出力が長すぎて途中で切れました。材料を短くして、もう一度お試しください' };
  }
  const toolUse = message.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use' && b.name === tool.name,
  );
  if (!toolUse) {
    return { ok: false, error: 'AIが結果を返しませんでした。もう一度お試しください' };
  }
  return { ok: true, input: toolUse.input as Record<string, unknown> };
}

type AdminSupabase = Awaited<ReturnType<typeof requireAdminUser>>['supabase'];

/** お手本記事（公開済み）を本文テキストにして返す。無ければ空 */
async function loadExampleArticle(supabase: AdminSupabase): Promise<string> {
  const { data } = await supabase
    .from('news')
    .select('title, description, content')
    .eq('slug', EXAMPLE_ARTICLE_SLUG)
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return '';
  return [`タイトル：${data.title}`, `説明文：${data.description ?? ''}`, '本文：', tiptapToMarkdown(data.content)].join('\n');
}

/** 参考URL・関連する自社ページの中身を取りに行く（失敗しても生成は止めない） */
async function loadPageTexts(input: NewsAiInput) {
  const referenceUrl = input.values.referenceUrl?.trim();
  const [reference, internal] = await Promise.all([
    referenceUrl ? fetchUrlText(referenceUrl) : Promise.resolve(null),
    Promise.all(
      extractInternalUrls(input.values.internalLinks ?? '').map(async (url) => ({ url, res: await fetchUrlText(url) })),
    ),
  ]);
  return {
    referencePageText: reference
      ? reference.ok
        ? reference.text
        : `（自動取得できませんでした: ${reference.error}）`
      : undefined,
    internalPageTexts: internal.filter((p) => p.res.ok).map((p) => ({ url: p.url, text: p.res.ok ? p.res.text : '' })),
  };
}

function toQuestions(raw: unknown): AiQuestion[] {
  return parseAiQuestions(raw).map((question) => ({
    id: crypto.randomUUID(),
    question,
    answer: '',
    resolved: false,
  }));
}

export type GenerateNewsArticleResult =
  | { ok: true; newsId: string }
  | { ok: false; stopped: true; reason: string }
  | { ok: false; stopped?: false; error: string };

/**
 * 担当者の入力から記事の下書きとチェック結果を作り、下書きとして保存する。
 * 保存後、担当者は「足りない項目」だけに答え（/admin/news/[id]/questions）、
 * 確認する人が編集画面（/admin/news/[id]/edit）で確認・修正・公開する。
 */
export async function generateNewsArticle(rawInput: unknown): Promise<GenerateNewsArticleResult> {
  const { supabase } = await requireAdminUser();

  const input = parseNewsAiInput(rawInput);
  if (!input) return { ok: false, error: '入力内容を読み取れませんでした。画面を再読み込みしてください' };
  const invalid = validateNewsAiInput(input);
  if (invalid) return { ok: false, error: invalid };

  // 「0. 最初に判断すること」のうち入力だけで決まるものは、AI を呼ばずに止める
  const stopReason = getStopReason(input.values);
  if (stopReason) return { ok: false, stopped: true, reason: stopReason };

  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, error: 'ANTHROPIC_API_KEY が未設定です（サーバー環境変数を確認してください）' };
  }

  const [example, pages] = await Promise.all([loadExampleArticle(supabase), loadPageTexts(input)]);
  const userText = [
    example ? `# お手本の記事\n${example}` : '',
    `# 担当者の入力\n${formatNewsAiInput(input, pages)}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const res = await callTool(ARTICLE_TOOL, userText);
  if (!res.ok) return res;
  const out = res.input;

  if (out.stop === true) {
    return { ok: false, stopped: true, reason: String(out.stopReason ?? '').trim() || 'AIが記事を作らないと判断しました' };
  }

  const title = String(out.title ?? '').trim().slice(0, TITLE_MAX);
  const body = String(out.body ?? '').trim();
  if (!title || !body) return { ok: false, error: '記事の生成に失敗しました。もう一度お試しください' };

  const checks: AiCheck[] = parseAiChecks(out.checks);

  // カテゴリー：「その他」などで【要確認】のときは未設定のまま下書き保存する
  const aiCategory = String(out.category ?? '');
  const categorySlug = CATEGORY_SLUG_BY_AI_LABEL[aiCategory];
  let category_id: string | null = null;
  if (categorySlug) {
    const { data: cat } = await supabase.from('categories').select('id').eq('slug', categorySlug).maybeSingle();
    category_id = cat?.id ?? null;
  }
  if (!category_id) {
    checks.unshift({
      item: 'カテゴリー',
      status: '要確認',
      detail: categorySlug
        ? `カテゴリー「${aiCategory}」が見つからないため未設定です。編集画面で選んでください`
        : 'カテゴリーが【要確認】のため未設定です。公開する前に編集画面で選んでください',
    });
  }

  const thumbIndex = Number(out.thumbnailImage);
  const thumbnail = Number.isInteger(thumbIndex) && thumbIndex >= 1 ? input.images[thumbIndex - 1] : undefined;

  const baseSlug = sanitizeSlug(String(out.slug ?? '')) || `news-${Date.now()}`;
  const newsInsert: Omit<TablesInsert<'news'>, 'slug'> = {
    title,
    category_id,
    description: String(out.description ?? '').trim().slice(0, DESCRIPTION_MAX) || null,
    thumbnail_url: thumbnail?.url ?? null,
    thumbnail_alt: thumbnail ? String(out.thumbnailAlt ?? '').trim().slice(0, THUMBNAIL_ALT_MAX) || null : null,
    content: markdownToTiptap(body, input.images),
    status: 'draft',
    published_at: null,
    slug_year: 0, // DB トリガー (news_set_slug_year) で上書きされる
  };

  // 同じ年に同じスラッグがあれば末尾に番号を付けて保存し直す
  let newsId: string | null = null;
  for (let attempt = 1; attempt <= 5 && !newsId; attempt++) {
    const slug = attempt === 1 ? baseSlug : `${baseSlug.slice(0, SLUG_MAX - 3)}-${attempt}`;
    if (!SLUG_PATTERN.test(slug)) break;
    const { data, error } = await supabase.from('news').insert({ ...newsInsert, slug }).select('id').single();
    if (data) newsId = data.id;
    else if (error?.code !== '23505') {
      console.error('[ai-compose] news insert error', error);
      return { ok: false, error: '下書きの保存に失敗しました' };
    }
  }
  if (!newsId) return { ok: false, error: '同じスラッグの記事が多いため保存できませんでした' };

  const { error: draftError } = await supabase.from('news_ai_drafts').insert({
    news_id: newsId,
    input: input as unknown as Json,
    checks: checks as unknown as Json,
    questions: toQuestions(out.questions) as unknown as Json,
    revisions: [],
  });
  if (draftError) {
    console.error('[ai-compose] news_ai_drafts insert error', draftError);
    // チェック結果を残せない下書きは混乱のもとなので消して、やり直してもらう
    await supabase.from('news').delete().eq('id', newsId);
    return { ok: false, error: 'AIチェック結果の保存に失敗しました（DBの更新が済んでいるか確認してください）' };
  }

  revalidatePath('/admin/news');
  return { ok: true, newsId };
}

export type ReviseNewsArticleResult =
  | { ok: true; changes: string[]; diffs: AiRevisionDiff[]; skipped: number }
  | { ok: false; error: string };

/** 記事の中身の指紋（DB から読んだ値で取る。jsonb はキー順が変わるので、書いた値では比べない） */
function contentHash(news: { title: string; description: string | null; content: Json }): string {
  return createHash('sha256')
    .update(JSON.stringify([news.title, news.description ?? '', news.content]))
    .digest('hex');
}

type RevisionRequest =
  | { source: 'answer'; answers: { id: string; answer: string }[] }
  | { source: 'chat'; instruction: string };

/**
 * 記事の該当箇所だけを AI に直させる（足りない項目への回答 / 確認する人の直しの依頼）。
 * 保存済みの本文に対して番号付きブロックの編集を当てるので、触らない箇所はそのまま残る。
 * 直すたびに AIチェックをやり直し、修正前の状態を履歴に残す（「元に戻す」用）。
 */
async function runRevision(newsId: string, request: RevisionRequest): Promise<ReviseNewsArticleResult> {
  const { supabase } = await requireAdminUser();

  const [{ data: news }, { data: draft }] = await Promise.all([
    supabase.from('news').select('id, title, description, content, status').eq('id', newsId).maybeSingle(),
    supabase.from('news_ai_drafts').select('*').eq('news_id', newsId).maybeSingle(),
  ]);
  if (!news || !draft) return { ok: false, error: '記事が見つかりません' };
  if (news.status === 'published') {
    return { ok: false, error: '公開中の記事は自動で直せません。下書きに戻してからお試しください' };
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, error: 'ANTHROPIC_API_KEY が未設定です（サーバー環境変数を確認してください）' };
  }

  const input = parseNewsAiInput(draft.input);
  if (!input) return { ok: false, error: '担当者の入力を読み取れませんでした' };

  const questions = parseStoredQuestions(draft.questions);
  let answered: AiQuestion[] = [];
  let answerById = new Map<string, string>();
  let requestText: string;
  let instructions: string;
  if (request.source === 'answer') {
    answerById = new Map(request.answers.map((a) => [a.id, a.answer.trim()]));
    answered = questions.filter((q) => !q.resolved && answerById.get(q.id));
    if (answered.length === 0) return { ok: false, error: '回答を1つ以上入力してください' };
    instructions = NEWS_AI_REVISION_INSTRUCTIONS;
    requestText = `# 足りない項目への回答\n${answered.map((q) => `■${q.question}\n${answerById.get(q.id)}`).join('\n')}`;
  } else {
    const instruction = request.instruction.trim().slice(0, CHAT_INSTRUCTION_MAX);
    if (!instruction) return { ok: false, error: '直したいことを入力してください' };
    instructions = NEWS_AI_CHAT_INSTRUCTIONS;
    requestText = `# 確認する人の直しの依頼\n${instruction}`;
  }

  const userText = [
    instructions,
    `# 担当者の入力\n${formatNewsAiInput(input)}`,
    `# いまの記事\nタイトル：${news.title}\n説明文：${news.description ?? ''}\n本文：\n${tiptapToNumberedBlocks(news.content)}`,
    `# まだ答えが出ていない足りない項目\n${
      questions
        .filter((q) => !q.resolved && !answered.includes(q))
        .map((q) => `・${q.question}`)
        .join('\n') || '（なし）'
    }`,
    requestText,
  ].join('\n\n');

  const res = await callTool(REVISION_TOOL, userText);
  if (!res.ok) return res;
  const out = res.input;

  const edits = parseEdits(out.edits);
  const { doc, applied, skipped } = applyBlockEdits(news.content, edits, input.images);
  const changes = Array.isArray(out.changes) ? out.changes.map((c) => String(c)).filter(Boolean) : [];

  // 直した箇所の前後（見比べ用）
  const originalBlocks = getTopLevelNodes(news.content);
  const diffs: AiRevisionDiff[] = [];
  const update: { content: Json; updated_at: string; title?: string; description?: string } = {
    content: doc,
    updated_at: new Date().toISOString(),
  };
  const newTitle = String(out.title ?? '').trim().slice(0, TITLE_MAX);
  const newDescription = String(out.description ?? '').trim().slice(0, DESCRIPTION_MAX);
  if (newTitle && newTitle !== news.title) {
    update.title = newTitle;
    diffs.push({ label: 'タイトル', before: news.title, after: newTitle });
  }
  if (newDescription && newDescription !== (news.description ?? '')) {
    update.description = newDescription;
    diffs.push({ label: '説明文', before: news.description ?? '', after: newDescription });
  }
  for (const edit of applied) {
    const before = edit.op === 'insert_after' ? '' : nodeToMarkdown(originalBlocks[edit.block - 1]);
    const after = edit.op === 'delete' ? '' : edit.text.trim();
    const label =
      edit.op === 'insert_after'
        ? edit.block === 0
          ? '本文（先頭に追加）'
          : `本文（ブロック${edit.block}の後ろに追加）`
        : edit.op === 'delete'
          ? `本文（ブロック${edit.block}を削除）`
          : `本文（ブロック${edit.block}）`;
    diffs.push({ label, before, after });
  }

  // 何も直さなかったときは記事に触れない（チェック結果と足りない項目だけ更新する）
  const changed = diffs.length > 0;
  let afterHash = '';
  if (changed) {
    // updated_at は編集画面のフォームを作り直すキーにも使うので明示的に更新する
    const { data: saved, error: newsError } = await supabase
      .from('news')
      .update(update)
      .eq('id', newsId)
      .select('title, description, content')
      .single();
    if (newsError || !saved) {
      console.error('[ai-compose] revise news update error', newsError);
      return { ok: false, error: '記事の更新に失敗しました' };
    }
    afterHash = contentHash(saved);
  }

  // 答えた質問は回答付きで残し、未回答の質問は AI が返した「まだ足りない項目」で置き換える
  const nextQuestions: AiQuestion[] = [
    ...questions.filter((q) => q.resolved),
    ...answered.map((q) => ({ ...q, answer: answerById.get(q.id) ?? '', resolved: true })),
    ...toQuestions(out.questions),
  ];

  const revision: AiRevision = {
    at: new Date().toISOString(),
    source: request.source,
    answers: answered.map((q) => ({ question: q.question, answer: answerById.get(q.id) ?? '' })),
    instruction: request.source === 'chat' ? request.instruction.trim().slice(0, CHAT_INSTRUCTION_MAX) : '',
    changes,
    diffs,
    skippedEdits: skipped.length,
    before: changed
      ? { title: news.title, description: news.description, content: news.content, checks: parseAiChecks(draft.checks) }
      : null,
    afterHash,
    undoneAt: null,
  };
  const prevRevisions = parseStoredRevisions(draft.revisions);

  const { error: draftError } = await supabase
    .from('news_ai_drafts')
    .update({
      checks: parseAiChecks(out.checks) as unknown as Json,
      questions: nextQuestions as unknown as Json,
      revisions: [...prevRevisions, revision] as unknown as Json,
      updated_at: new Date().toISOString(),
    })
    .eq('news_id', newsId);
  if (draftError) {
    console.error('[ai-compose] revise draft update error', draftError);
    return { ok: false, error: '記事は直しましたが、チェック結果の保存に失敗しました' };
  }

  revalidatePath(`/admin/news/${newsId}/edit`);
  revalidatePath(`/admin/news/${newsId}/questions`);
  revalidatePath('/admin/news');
  return {
    ok: true,
    changes: changes.length > 0 ? changes : applied.length > 0 ? ['本文を直しました'] : [],
    diffs,
    skipped: skipped.length,
  };
}

/** 足りない項目への回答を受けて、記事の該当箇所だけを直す（担当者の画面・確認する人の画面の両方） */
export async function reviseNewsArticle(
  newsId: string,
  answers: { id: string; answer: string }[],
): Promise<ReviseNewsArticleResult> {
  return runRevision(newsId, { source: 'answer', answers });
}

/** 確認する人の直しの依頼（「タイトルを短く」など）を受けて、記事の該当箇所だけを直す */
export async function chatReviseNewsArticle(newsId: string, instruction: string): Promise<ReviseNewsArticleResult> {
  return runRevision(newsId, { source: 'chat', instruction });
}

export type UndoNewsRevisionResult = { ok: true } | { ok: false; error: string };

/**
 * AI の修正を1回分元に戻す（記事とAIチェックの結果を、その修正の前に戻す）。
 * 戻せるのは、まだ戻していない一番新しい修正だけ。そのあと手で編集・保存されていたら戻さない。
 */
export async function undoNewsRevision(newsId: string, revisionAt: string): Promise<UndoNewsRevisionResult> {
  const { supabase } = await requireAdminUser();

  const [{ data: news }, { data: draft }] = await Promise.all([
    supabase.from('news').select('id, title, description, content, status').eq('id', newsId).maybeSingle(),
    supabase.from('news_ai_drafts').select('*').eq('news_id', newsId).maybeSingle(),
  ]);
  if (!news || !draft) return { ok: false, error: '記事が見つかりません' };
  if (news.status === 'published') {
    return { ok: false, error: '公開中の記事は戻せません。下書きに戻してからお試しください' };
  }

  const revisions = parseStoredRevisions(draft.revisions);
  const latest = getUndoableRevision(revisions);
  if (!latest || latest.at !== revisionAt || !latest.before) {
    return { ok: false, error: '戻せるのは、一番新しいAIの修正だけです' };
  }
  if (contentHash(news) !== latest.afterHash) {
    return { ok: false, error: 'この修正のあとに記事が手で編集・保存されているため、自動では戻せません' };
  }

  const { error: newsError } = await supabase
    .from('news')
    .update({
      title: latest.before.title,
      description: latest.before.description,
      content: latest.before.content as Json,
      updated_at: new Date().toISOString(),
    })
    .eq('id', newsId);
  if (newsError) {
    console.error('[ai-compose] undo news update error', newsError);
    return { ok: false, error: '記事を戻せませんでした' };
  }

  const undoneAt = new Date().toISOString();
  const { error: draftError } = await supabase
    .from('news_ai_drafts')
    .update({
      checks: latest.before.checks as unknown as Json,
      revisions: revisions.map((r) => (r.at === latest.at ? { ...r, undoneAt } : r)) as unknown as Json,
      updated_at: undoneAt,
    })
    .eq('news_id', newsId);
  if (draftError) {
    console.error('[ai-compose] undo draft update error', draftError);
    return { ok: false, error: '記事は戻しましたが、履歴の保存に失敗しました' };
  }

  revalidatePath(`/admin/news/${newsId}/edit`);
  revalidatePath('/admin/news');
  return { ok: true };
}

function parseEdits(raw: unknown): BlockEdit[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item): BlockEdit[] => {
    if (!item || typeof item !== 'object') return [];
    const e = item as Record<string, unknown>;
    const block = Number(e.block);
    const text = typeof e.text === 'string' ? e.text : '';
    if (e.op === 'delete') return [{ op: 'delete', block }];
    if ((e.op === 'replace' || e.op === 'insert_after') && text.trim()) return [{ op: e.op, block, text }];
    return [];
  });
}
