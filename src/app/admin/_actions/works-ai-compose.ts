'use server';

import { createHash } from 'node:crypto';
import type Anthropic from '@anthropic-ai/sdk';
import { revalidatePath } from 'next/cache';
import { callAiTool } from './_lib/ai-tool';
import { requireAdminUser } from './_lib/auth-guard';
import { fetchUrlText } from './_lib/fetch-url';
import { INTERVIEW_EXISTS, INTERVIEW_FIELD_ID, INTERVIEW_SLUG_FIELD_ID } from '@/data/works-ai-input';
import {
  extractLinkUrls,
  formatWorkAiInput,
  getStopReason,
  getWorkAiKind,
  isDetailKind,
  parseWorkAiInput,
  validateWorkAiInput,
  wantsArchive,
  wantsCatchcopyOptions,
  type WorkAiInput,
} from '@/lib/works/ai-compose-input';
import {
  WORK_AI_CHAT_INSTRUCTIONS,
  WORK_AI_INSTRUCTIONS,
  WORK_AI_REVISION_INSTRUCTIONS,
} from '@/lib/works/ai-compose-prompt';
import {
  WORK_DESCRIPTION_MAX,
  WORK_SLUG_MAX,
  WORK_SLUG_PATTERN,
  WORK_SUMMARY_MAX,
  composeCardTerm,
  composeCardTitle,
  splitParagraphs,
} from '@/lib/works/admin-form';
import { normalizeCredit, parseWorkCredit, type WorkCredit } from '@/lib/works/credit';
import {
  applyBlockEdits,
  getTopLevelNodes,
  markdownToTiptap,
  nodeToMarkdown,
  parseBlockEdits,
  tiptapToNumberedBlocks,
  type MarkdownImage,
} from '@/lib/news/ai-markdown';
import {
  getUndoableRevision,
  parseAiChecks,
  parseAiQuestions,
  parseStoredQuestions,
  parseStoredRevisions,
  type AiQuestion,
  type AiRevision,
  type AiRevisionDiff,
} from '@/lib/news/ai-review';
import type { WorkDetail, WorkLink, WorksCategory } from '@/types/work';
import type { Json, TablesInsert } from '@/types/supabase';
import { linkAiUsage, recordAiUsage } from './_lib/ai-usage-log';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const SHORT_TEXT_MAX = 300;
const CHAT_INSTRUCTION_MAX = 2000;

/** 管理画面で AI の下書きを扱う対象（実績の詳細ページ / ロゴアーカイブの1件） */
export type WorkAiTarget = { type: 'work' | 'archive'; id: string };

const CATEGORIES_BY_KIND: Record<'development' | 'design' | 'both', WorksCategory[]> = {
  development: ['AI / DEVELOPMENT'],
  design: ['DESIGN / BRANDING'],
  both: ['AI / DEVELOPMENT', 'DESIGN / BRANDING'],
};

function str(raw: unknown, max = SHORT_TEXT_MAX): string {
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, WORK_SLUG_MAX);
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

const PAGE_TOOL: Anthropic.Tool = {
  name: 'submit_work_page',
  description: '実績ページ（詳細ページ／ロゴアーカイブの1件）の下書きと、公開前のチェック結果を提出する。',
  input_schema: {
    type: 'object',
    properties: {
      stop: { type: 'boolean', description: '「0. 最初に判断すること」でページを作らないとき true' },
      stopReason: { type: 'string', description: 'ページを作らない理由' },
      detail: {
        type: 'object',
        description: '実績の詳細ページ（開発／デザイン・ブランディング／開発＋デザイン のとき）',
        properties: {
          slug: { type: 'string', description: '半角英小文字・数字・ハイフン' },
          clientName: {
            type: 'string',
            description: 'ページと一覧カードに出すクライアント名（正式名称。「社名を伏せれば可」のときは業種や規模の表現）',
          },
          cardTitle: { type: 'string', description: '一覧カードの文（キャッチコピー｜何をしたかを一言で）' },
          cardDevelopment: { type: 'string', description: '一覧カードの開発でしたこと（しなかったら空）' },
          cardDesign: { type: 'string', description: '一覧カードのデザインでしたこと（しなかったら空）' },
          catchcopy: { type: 'string' },
          catchcopyOptions: { type: 'array', items: { type: 'string' }, description: '「AIに案を出してもらう」のときの3案' },
          summary: { type: 'string', description: 'サブタイトル（35字以内）' },
          description: { type: 'string', description: '説明文（120字以内）' },
          heroAlt: { type: 'string', description: 'メイン画像の代替テキスト' },
          body: { type: 'string', description: '本文（決められた書き方のマークダウン）' },
          creditClient: { type: 'string', description: 'CREDIT の CLIENT の表記（英字の大文字）' },
          links: {
            type: 'array',
            items: {
              type: 'object',
              properties: { label: { type: 'string' }, url: { type: 'string' } },
              required: ['url'],
            },
          },
        },
      },
      archive: {
        type: 'object',
        description: 'ロゴアーカイブの1件（「ロゴアーカイブに追加」または「ロゴアーカイブにも載せる」のとき）',
        properties: {
          heading: { type: 'string', description: '見出し（■業種「名前」のロゴ・VI設計）' },
          body: { type: 'string', description: '説明（段落は空行で区切る）' },
          logoAlt: { type: 'string', description: 'ロゴ画像の代替テキスト' },
          creditClient: { type: 'string', description: 'CREDIT の CLIENT の表記（英字の大文字）' },
        },
      },
      checks: CHECKS_SCHEMA,
      questions: QUESTIONS_SCHEMA,
    },
    required: ['stop'],
  },
};

const REVISION_TOOL: Anthropic.Tool = {
  name: 'submit_work_revision',
  description: '足りない項目への回答や直しの依頼を反映した、部分的な修正を提出する。直さない項目は空にする。',
  input_schema: {
    type: 'object',
    properties: {
      catchcopy: { type: 'string' },
      summary: { type: 'string', description: 'サブタイトル（35字以内）' },
      cardTitle: { type: 'string', description: '一覧カードの文' },
      description: { type: 'string', description: '説明文（120字以内）' },
      clientName: { type: 'string', description: 'ページと一覧カードに出すクライアント名' },
      creditClient: { type: 'string', description: 'CREDIT の CLIENT の表記' },
      heading: { type: 'string', description: 'ロゴアーカイブの見出し' },
      archiveBody: { type: 'string', description: 'ロゴアーカイブの説明全体（段落は空行で区切る）' },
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

function toQuestions(raw: unknown): AiQuestion[] {
  return parseAiQuestions(raw).map((question) => ({ id: crypto.randomUUID(), question, answer: '', resolved: false }));
}

/** 本文に入れる図・写真（PC 用を基本に、スマホ用があれば SP で差し替える） */
function figureImages(input: WorkAiInput): MarkdownImage[] {
  return input.figures.map((f) => {
    const main = f.pc ?? f.sp;
    return {
      url: main?.src ?? '',
      width: main?.width ?? null,
      height: main?.height ?? null,
      spUrl: f.pc && f.sp ? f.sp.src : null,
    };
  });
}

/** AI が出した関連URLのうち、担当者の入力にある http(s) の URL だけを使う */
function pickLinks(raw: unknown, inputLinks: string): WorkLink[] {
  const allowed = extractLinkUrls(inputLinks);
  const fromAi = Array.isArray(raw)
    ? raw.flatMap((l) => {
        if (!l || typeof l !== 'object') return [];
        const o = l as Record<string, unknown>;
        const url = str(o.url, 2000);
        return allowed.includes(url) ? [{ label: str(o.label), url }] : [];
      })
    : [];
  const missing = allowed.filter((url) => !fromAi.some((l) => l.url === url)).map((url) => ({ label: '', url }));
  return [...fromAi, ...missing];
}

async function loadLinkPages(input: WorkAiInput) {
  const urls = extractLinkUrls(input.values.links ?? '');
  const results = await Promise.all(urls.map(async (url) => ({ url, res: await fetchUrlText(url) })));
  return results.filter((p) => p.res.ok).map((p) => ({ url: p.url, text: p.res.ok ? p.res.text : '' }));
}

type AdminSupabase = Awaited<ReturnType<typeof requireAdminUser>>['supabase'];

async function nextDisplayOrder(supabase: AdminSupabase, table: 'works' | 'work_archive_entries'): Promise<number> {
  const { data } = await supabase
    .from(table)
    .select('display_order')
    .order('display_order', { ascending: true })
    .limit(1)
    .maybeSingle();
  return (data?.display_order ?? 10) - 10;
}

export type GenerateWorkDraftResult =
  | { ok: true; next: string }
  | { ok: false; stopped: true; reason: string }
  | { ok: false; stopped?: false; error: string };

/**
 * 担当者の入力から実績ページ（とロゴアーカイブの1件）の下書きとチェック結果を作り、下書きとして保存する。
 * 保存後、担当者は「足りない項目」だけに答え、確認する人が編集画面で確認・修正・公開する。
 */
export async function generateWorkDraft(rawInput: unknown): Promise<GenerateWorkDraftResult> {
  const { supabase } = await requireAdminUser();

  const input = parseWorkAiInput(rawInput, SUPABASE_URL);
  if (!input) return { ok: false, error: '入力内容を読み取れませんでした。画面を再読み込みしてください' };
  const invalid = validateWorkAiInput(input);
  if (invalid) return { ok: false, error: invalid };
  const stopReason = getStopReason(input.values);
  if (stopReason) return { ok: false, stopped: true, reason: stopReason };
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, error: 'ANTHROPIC_API_KEY が未設定です（サーバー環境変数を確認してください）' };
  }

  const kind = getWorkAiKind(input.values);
  const linkPageTexts = isDetailKind(kind) ? await loadLinkPages(input) : [];
  const res = await callAiTool(
    WORK_AI_INSTRUCTIONS,
    PAGE_TOOL,
    `# 担当者の入力\n${formatWorkAiInput(input, { linkPageTexts })}`,
  );
  // 失敗しても課金されるので、まず記録する（下書きができたら、あとで下書きの id を結び付ける）
  const { logId } = await recordAiUsage(supabase, 'works', 'generate', null, res.usage);
  if (!res.ok) return { ok: false, error: res.error };
  const out = res.input;
  if (out.stop === true) {
    return { ok: false, stopped: true, reason: str(out.stopReason, 2000) || 'AIがページを作らないと判断しました' };
  }

  const checks = parseAiChecks(out.checks);
  const questions = toQuestions(out.questions);
  const detail = out.detail && typeof out.detail === 'object' ? (out.detail as Record<string, unknown>) : null;
  const archive = out.archive && typeof out.archive === 'object' ? (out.archive as Record<string, unknown>) : null;

  let workId: string | null = null;
  let catchcopyOptions: string[] = [];
  if (isDetailKind(kind)) {
    const body = str(detail?.body, 100000);
    const catchcopy = str(detail?.catchcopy);
    if (!detail || !body || !catchcopy) return { ok: false, error: 'ページの生成に失敗しました。もう一度お試しください' };

    catchcopyOptions = wantsCatchcopyOptions(input.values)
      ? (Array.isArray(detail.catchcopyOptions) ? detail.catchcopyOptions : []).map((c) => str(c)).filter(Boolean).slice(0, 3)
      : [];
    const summary = str(detail.summary);
    const description = str(detail.description, 1000);
    if (summary.length > WORK_SUMMARY_MAX) {
      checks.unshift({ item: 'サブタイトルの字数', status: '要確認', detail: `${summary.length}字あります。${WORK_SUMMARY_MAX}字以内に直してください` });
    }
    if (description.length > WORK_DESCRIPTION_MAX) {
      checks.unshift({ item: '説明文の字数', status: '要確認', detail: `${description.length}字あります。${WORK_DESCRIPTION_MAX}字以内に直してください` });
    }

    const credit: WorkCredit = normalizeCredit({ ...input.credit, client: str(detail.creditClient) || input.credit.client });
    const details: WorkDetail[] = [
      ...(str(detail.cardDesign) ? [{ label: 'D / B：', value: str(detail.cardDesign) }] : []),
      ...(str(detail.cardDevelopment) ? [{ label: 'AI / D：', value: str(detail.cardDevelopment) }] : []),
    ];
    const cardImage = input.hero.pc ?? input.hero.sp;
    const interviewSlug =
      input.values[INTERVIEW_FIELD_ID] === INTERVIEW_EXISTS ? input.values[INTERVIEW_SLUG_FIELD_ID] || null : null;

    const row: Omit<TablesInsert<'works'>, 'slug'> = {
      kind,
      client_name: str(detail.clientName) || input.values.clientName.trim(),
      client_name_en: input.credit.client || null,
      project_name: input.values.projectName?.trim() || null,
      catchcopy,
      summary: summary || null,
      description: description || null,
      categories: CATEGORIES_BY_KIND[kind],
      card: {
        title: composeCardTitle(str(detail.cardTitle), catchcopy, summary),
        details,
        term: composeCardTerm('', credit),
        ...(cardImage ? { image: cardImage } : {}),
      } as unknown as Json,
      hero: (input.hero.pc || input.hero.sp
        ? { pc: input.hero.pc, sp: input.hero.sp, alt: str(detail.heroAlt) }
        : null) as unknown as Json,
      body: markdownToTiptap(body, figureImages(input)),
      credit: credit as unknown as Json,
      links: pickLinks(detail.links, input.values.links ?? '') as unknown as Json,
      interview_slug: interviewSlug,
      related_work_ids: [],
      status: 'draft',
      published_at: null,
      display_order: await nextDisplayOrder(supabase, 'works'),
    };

    // 同じスラッグがあれば末尾に番号を付けて保存し直す
    const baseSlug = sanitizeSlug(str(detail.slug)) || `work-${Date.now()}`;
    for (let attempt = 1; attempt <= 5 && !workId; attempt++) {
      const slug = attempt === 1 ? baseSlug : `${baseSlug.slice(0, WORK_SLUG_MAX - 3)}-${attempt}`;
      if (!WORK_SLUG_PATTERN.test(slug)) break;
      const { data, error } = await supabase.from('works').insert({ ...row, slug }).select('id').single();
      if (data) workId = data.id;
      else if (error?.code !== '23505') {
        console.error('[works-ai-compose] works insert error', error);
        return { ok: false, error: '下書きの保存に失敗しました' };
      }
    }
    if (!workId) return { ok: false, error: '同じスラッグの実績が多いため保存できませんでした' };
  }

  let archiveId: string | null = null;
  if (wantsArchive(input.values)) {
    const heading = str(archive?.heading);
    const body = splitParagraphs(str(archive?.body, 20000));
    if (!archive || !heading) {
      if (workId) {
        checks.unshift({
          item: 'ロゴアーカイブの1件',
          status: '要確認',
          detail: 'AIがアーカイブ側の1件を作りませんでした。「ロゴアーカイブ」から手動で追加してください',
        });
      } else {
        return { ok: false, error: 'ページの生成に失敗しました。もう一度お試しください' };
      }
    } else {
      const credit = normalizeCredit({ ...input.credit, client: str(archive.creditClient) || input.credit.client });
      const { data, error } = await supabase
        .from('work_archive_entries')
        .insert({
          heading,
          body,
          images: input.logos,
          credit: [],
          credit_data: credit as unknown as Json,
          extended: false,
          card_aspect: null,
          source_work_id: workId,
          status: 'draft',
          published_at: null,
          display_order: await nextDisplayOrder(supabase, 'work_archive_entries'),
        })
        .select('id')
        .single();
      if (error || !data) {
        console.error('[works-ai-compose] archive insert error', error);
        if (workId) await supabase.from('works').delete().eq('id', workId);
        return { ok: false, error: '下書きの保存に失敗しました' };
      }
      archiveId = data.id;
    }
  }

  // AIチェックの結果と足りない項目は、詳細ページがあればそちらに持たせる（アーカイブ側には同じチェック結果だけ）
  const drafts: TablesInsert<'work_ai_drafts'>[] = [];
  if (workId) {
    drafts.push({
      work_id: workId,
      input: input as unknown as Json,
      checks: checks as unknown as Json,
      questions: questions as unknown as Json,
      catchcopy_options: catchcopyOptions,
    });
  }
  if (archiveId) {
    drafts.push({
      archive_entry_id: archiveId,
      input: input as unknown as Json,
      checks: checks as unknown as Json,
      questions: (workId ? [] : questions) as unknown as Json,
    });
  }
  const { error: draftError } = await supabase.from('work_ai_drafts').insert(drafts);
  if (draftError) {
    console.error('[works-ai-compose] work_ai_drafts insert error', draftError);
    // チェック結果を残せない下書きは混乱のもとなので消して、やり直してもらう
    if (workId) await supabase.from('works').delete().eq('id', workId);
    if (archiveId) await supabase.from('work_archive_entries').delete().eq('id', archiveId);
    return { ok: false, error: 'AIチェック結果の保存に失敗しました（DBの更新が済んでいるか確認してください）' };
  }

  await linkAiUsage(supabase, logId, (workId ?? archiveId) as string);
  revalidatePath('/admin/works');
  revalidatePath('/admin/works/archive');
  return {
    ok: true,
    next: workId ? `/admin/works/${workId}/questions` : `/admin/works/archive/${archiveId}/questions`,
  };
}

// ── 部分修正（足りない項目への回答 / 確認する人の直しの依頼）──

export type ReviseWorkDraftResult =
  | { ok: true; changes: string[]; diffs: AiRevisionDiff[]; skipped: number; costUsd: number | null }
  | { ok: false; error: string };

/** 直す対象の今の中身（DB から読んだ値） */
type WorkFields = {
  catchcopy: string | null;
  summary: string | null;
  description: string | null;
  client_name: string;
  card: Json;
  credit: Json | null;
  body: Json | null;
};
type ArchiveFields = { heading: string; body: Json; credit_data: Json | null };

const WORK_FIELD_COLUMNS = 'catchcopy, summary, description, client_name, card, credit, body' as const;
const ARCHIVE_FIELD_COLUMNS = 'heading, body, credit_data' as const;

function hashOf(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function asRecord(value: Json | null): Record<string, Json> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, Json>) : {};
}

function archiveBodyText(body: Json): string {
  return (Array.isArray(body) ? body.filter((p): p is string => typeof p === 'string') : []).join('\n\n');
}

async function loadTarget(supabase: AdminSupabase, target: WorkAiTarget) {
  if (target.type === 'work') {
    const [{ data: row }, { data: draft }] = await Promise.all([
      supabase.from('works').select(`id, slug, status, ${WORK_FIELD_COLUMNS}`).eq('id', target.id).maybeSingle(),
      supabase.from('work_ai_drafts').select('*').eq('work_id', target.id).maybeSingle(),
    ]);
    return row && draft ? { kind: 'work' as const, row, draft } : null;
  }
  const [{ data: row }, { data: draft }] = await Promise.all([
    supabase.from('work_archive_entries').select(`id, status, ${ARCHIVE_FIELD_COLUMNS}`).eq('id', target.id).maybeSingle(),
    supabase.from('work_ai_drafts').select('*').eq('archive_entry_id', target.id).maybeSingle(),
  ]);
  return row && draft ? { kind: 'archive' as const, row, draft } : null;
}

function revalidateTarget(target: WorkAiTarget) {
  if (target.type === 'work') {
    revalidatePath(`/admin/works/${target.id}/edit`);
    revalidatePath(`/admin/works/${target.id}/questions`);
    revalidatePath('/admin/works');
  } else {
    revalidatePath(`/admin/works/archive/${target.id}/edit`);
    revalidatePath(`/admin/works/archive/${target.id}/questions`);
    revalidatePath('/admin/works/archive');
  }
}

type RevisionRequest =
  | { source: 'answer'; answers: { id: string; answer: string }[] }
  | { source: 'chat'; instruction: string };

async function runRevision(target: WorkAiTarget, request: RevisionRequest): Promise<ReviseWorkDraftResult> {
  const { supabase } = await requireAdminUser();
  const loaded = await loadTarget(supabase, target);
  if (!loaded) return { ok: false, error: 'ページが見つかりません' };
  const { draft } = loaded;
  if (loaded.row.status === 'published') {
    return { ok: false, error: '公開中のページは自動で直せません。下書きに戻してからお試しください' };
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, error: 'ANTHROPIC_API_KEY が未設定です（サーバー環境変数を確認してください）' };
  }
  const input = parseWorkAiInput(draft.input, SUPABASE_URL);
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
    instructions = WORK_AI_REVISION_INSTRUCTIONS;
    requestText = `# 足りない項目への回答\n${answered.map((q) => `■${q.question}\n${answerById.get(q.id)}`).join('\n')}`;
  } else {
    const instruction = request.instruction.trim().slice(0, CHAT_INSTRUCTION_MAX);
    if (!instruction) return { ok: false, error: '直したいことを入力してください' };
    instructions = WORK_AI_CHAT_INSTRUCTIONS;
    requestText = `# 確認する人の直しの依頼\n${instruction}`;
  }

  const catchcopyOptions = Array.isArray(draft.catchcopy_options)
    ? draft.catchcopy_options.filter((c): c is string => typeof c === 'string')
    : [];
  let currentPage: string;
  if (loaded.kind === 'work') {
    const r = loaded.row;
    const card = asRecord(r.card);
    currentPage = [
      '# いまの実績ページ',
      `クライアント名：${r.client_name}`,
      `キャッチコピー：${r.catchcopy ?? ''}`,
      ...(catchcopyOptions.length > 0 ? [`キャッチコピーの案：${catchcopyOptions.map((c, i) => `${i + 1}案目「${c}」`).join('／')}`] : []),
      `サブタイトル：${r.summary ?? ''}`,
      `一覧カードの文：${typeof card.title === 'string' ? card.title : ''}`,
      `説明文：${r.description ?? ''}`,
      `CREDIT の CLIENT：${parseWorkCredit(r.credit)?.client ?? ''}`,
      `本文：\n${tiptapToNumberedBlocks(r.body ?? null)}`,
    ].join('\n');
  } else {
    const r = loaded.row;
    currentPage = [
      '# いまのロゴアーカイブの1件',
      `見出し：${r.heading}`,
      `説明：\n${archiveBodyText(r.body)}`,
      `CREDIT の CLIENT：${parseWorkCredit(r.credit_data)?.client ?? ''}`,
    ].join('\n');
  }

  const userText = [
    instructions,
    `# 担当者の入力\n${formatWorkAiInput(input)}`,
    currentPage,
    `# まだ答えが出ていない足りない項目\n${
      questions
        .filter((q) => !q.resolved && !answered.includes(q))
        .map((q) => `・${q.question}`)
        .join('\n') || '（なし）'
    }`,
    requestText,
  ].join('\n\n');

  const res = await callAiTool(WORK_AI_INSTRUCTIONS, REVISION_TOOL, userText);
  const { costUsd } = await recordAiUsage(
    supabase,
    'works',
    request.source === 'answer' ? 'revise' : 'chat',
    target.id,
    res.usage,
  );
  if (!res.ok) return { ok: false, error: res.error };
  const out = res.input;
  const changes = Array.isArray(out.changes) ? out.changes.map((c) => String(c)).filter(Boolean) : [];
  const diffs: AiRevisionDiff[] = [];
  let skippedCount = 0;
  let before: Record<string, unknown>;
  let afterHash = '';

  if (loaded.kind === 'work') {
    const r = loaded.row;
    before = { catchcopy: r.catchcopy, summary: r.summary, description: r.description, client_name: r.client_name, card: r.card, credit: r.credit, body: r.body };
    const update: Partial<WorkFields> = {};
    const setText = (key: 'catchcopy' | 'summary' | 'description' | 'client_name', label: string, raw: unknown, max = SHORT_TEXT_MAX) => {
      const next = str(raw, max);
      const prev = (r[key] ?? '') as string;
      if (next && next !== prev) {
        update[key] = next;
        diffs.push({ label, before: prev, after: next });
      }
    };
    setText('client_name', 'クライアント名', out.clientName);
    setText('catchcopy', 'キャッチコピー', out.catchcopy);
    setText('summary', 'サブタイトル', out.summary);
    setText('description', '説明文', out.description, 1000);

    // 一覧カードの文：指定がなければ、今の文が「キャッチコピー｜一言」のままのときだけ作り直す
    const card = asRecord(r.card);
    const prevTitle = typeof card.title === 'string' ? card.title : '';
    const derived = prevTitle === composeCardTitle('', r.catchcopy ?? '', r.summary ?? '');
    const nextTitle =
      str(out.cardTitle) ||
      (derived ? composeCardTitle('', update.catchcopy ?? r.catchcopy ?? '', update.summary ?? r.summary ?? '') : prevTitle);
    if (nextTitle && nextTitle !== prevTitle) {
      update.card = { ...card, title: nextTitle } as Json;
      diffs.push({ label: '一覧カードの文', before: prevTitle, after: nextTitle });
    }

    const creditClient = str(out.creditClient);
    const credit = parseWorkCredit(r.credit);
    if (creditClient && credit && creditClient !== credit.client) {
      update.credit = { ...credit, client: creditClient } as unknown as Json;
      diffs.push({ label: 'CREDIT の CLIENT', before: credit.client, after: creditClient });
    }

    const { doc, applied, skipped } = applyBlockEdits(r.body ?? null, parseBlockEdits(out.edits), figureImages(input));
    skippedCount = skipped.length;
    if (applied.length > 0) {
      const originalBlocks = getTopLevelNodes(r.body ?? null);
      update.body = doc;
      for (const edit of applied) {
        diffs.push({
          label:
            edit.op === 'insert_after'
              ? edit.block === 0
                ? '本文（先頭に追加）'
                : `本文（ブロック${edit.block}の後ろに追加）`
              : edit.op === 'delete'
                ? `本文（ブロック${edit.block}を削除）`
                : `本文（ブロック${edit.block}）`,
          before: edit.op === 'insert_after' ? '' : nodeToMarkdown(originalBlocks[edit.block - 1]),
          after: edit.op === 'delete' ? '' : edit.text.trim(),
        });
      }
    }

    if (diffs.length > 0) {
      const { data: saved, error } = await supabase
        .from('works')
        .update({ ...update, updated_at: new Date().toISOString() })
        .eq('id', target.id)
        .select(WORK_FIELD_COLUMNS)
        .single();
      if (error || !saved) {
        console.error('[works-ai-compose] revise works update error', error);
        return { ok: false, error: 'ページの更新に失敗しました' };
      }
      afterHash = hashOf(saved);
    }
  } else {
    const r = loaded.row;
    before = { heading: r.heading, body: r.body, credit_data: r.credit_data };
    const update: Partial<ArchiveFields> = {};
    const heading = str(out.heading);
    if (heading && heading !== r.heading) {
      update.heading = heading;
      diffs.push({ label: '見出し', before: r.heading, after: heading });
    }
    const bodyText = str(out.archiveBody, 20000);
    if (bodyText && bodyText !== archiveBodyText(r.body)) {
      update.body = splitParagraphs(bodyText);
      diffs.push({ label: '説明', before: archiveBodyText(r.body), after: bodyText });
    }
    const creditClient = str(out.creditClient);
    const credit = parseWorkCredit(r.credit_data);
    if (creditClient && credit && creditClient !== credit.client) {
      update.credit_data = { ...credit, client: creditClient } as unknown as Json;
      diffs.push({ label: 'CREDIT の CLIENT', before: credit.client, after: creditClient });
    }
    if (diffs.length > 0) {
      const { data: saved, error } = await supabase
        .from('work_archive_entries')
        .update({ ...update, updated_at: new Date().toISOString() })
        .eq('id', target.id)
        .select(ARCHIVE_FIELD_COLUMNS)
        .single();
      if (error || !saved) {
        console.error('[works-ai-compose] revise archive update error', error);
        return { ok: false, error: 'ページの更新に失敗しました' };
      }
      afterHash = hashOf(saved);
    }
  }

  const nextQuestions: AiQuestion[] = [
    ...questions.filter((q) => q.resolved),
    ...answered.map((q) => ({ ...q, answer: answerById.get(q.id) ?? '', resolved: true })),
    ...toQuestions(out.questions),
  ];
  const changed = diffs.length > 0;
  const revision: AiRevision = {
    at: new Date().toISOString(),
    source: request.source,
    answers: answered.map((q) => ({ question: q.question, answer: answerById.get(q.id) ?? '' })),
    instruction: request.source === 'chat' ? request.instruction.trim().slice(0, CHAT_INSTRUCTION_MAX) : '',
    changes,
    diffs,
    skippedEdits: skippedCount,
    before: changed ? { title: '', description: null, content: null, checks: parseAiChecks(draft.checks), fields: before } : null,
    afterHash,
    undoneAt: null,
  };

  const { error: draftError } = await supabase
    .from('work_ai_drafts')
    .update({
      checks: parseAiChecks(out.checks) as unknown as Json,
      questions: nextQuestions as unknown as Json,
      revisions: [...parseStoredRevisions(draft.revisions), revision] as unknown as Json,
      updated_at: new Date().toISOString(),
    })
    .eq('id', draft.id);
  if (draftError) {
    console.error('[works-ai-compose] revise draft update error', draftError);
    return { ok: false, error: 'ページは直しましたが、チェック結果の保存に失敗しました' };
  }

  revalidateTarget(target);
  return {
    ok: true,
    changes: changes.length > 0 ? changes : changed ? ['ページを直しました'] : [],
    diffs,
    skipped: skippedCount,
    costUsd,
  };
}

/** 足りない項目への回答を受けて、ページの該当箇所だけを直す（担当者の画面・確認する人の画面の両方） */
export async function reviseWorkDraft(
  target: WorkAiTarget,
  answers: { id: string; answer: string }[],
): Promise<ReviseWorkDraftResult> {
  return runRevision(target, { source: 'answer', answers });
}

/** 確認する人の直しの依頼（「キャッチコピーを2案目に」など）を受けて、ページの該当箇所だけを直す */
export async function chatReviseWorkDraft(target: WorkAiTarget, instruction: string): Promise<ReviseWorkDraftResult> {
  return runRevision(target, { source: 'chat', instruction });
}

export type UndoWorkRevisionResult = { ok: true } | { ok: false; error: string };

/**
 * AI の修正を1回分元に戻す（ページとAIチェックの結果を、その修正の前に戻す）。
 * 戻せるのは、まだ戻していない一番新しい修正だけ。そのあと手で編集・保存されていたら戻さない。
 */
export async function undoWorkRevision(target: WorkAiTarget, revisionAt: string): Promise<UndoWorkRevisionResult> {
  const { supabase } = await requireAdminUser();
  const loaded = await loadTarget(supabase, target);
  if (!loaded) return { ok: false, error: 'ページが見つかりません' };
  if (loaded.row.status === 'published') {
    return { ok: false, error: '公開中のページは戻せません。下書きに戻してからお試しください' };
  }
  const revisions = parseStoredRevisions(loaded.draft.revisions);
  const latest = getUndoableRevision(revisions);
  if (!latest || latest.at !== revisionAt || !latest.before?.fields) {
    return { ok: false, error: '戻せるのは、一番新しいAIの修正だけです' };
  }

  const fields = latest.before.fields;
  const updatedAt = new Date().toISOString();
  if (loaded.kind === 'work') {
    const r = loaded.row;
    const current = { catchcopy: r.catchcopy, summary: r.summary, description: r.description, client_name: r.client_name, card: r.card, credit: r.credit, body: r.body };
    if (hashOf(current) !== latest.afterHash) {
      return { ok: false, error: 'この修正のあとにページが手で編集・保存されているため、自動では戻せません' };
    }
    const { error } = await supabase
      .from('works')
      .update({ ...(fields as Partial<WorkFields>), updated_at: updatedAt })
      .eq('id', target.id);
    if (error) {
      console.error('[works-ai-compose] undo works update error', error);
      return { ok: false, error: 'ページを戻せませんでした' };
    }
  } else {
    const r = loaded.row;
    if (hashOf({ heading: r.heading, body: r.body, credit_data: r.credit_data }) !== latest.afterHash) {
      return { ok: false, error: 'この修正のあとにページが手で編集・保存されているため、自動では戻せません' };
    }
    const { error } = await supabase
      .from('work_archive_entries')
      .update({ ...(fields as Partial<ArchiveFields>), updated_at: updatedAt })
      .eq('id', target.id);
    if (error) {
      console.error('[works-ai-compose] undo archive update error', error);
      return { ok: false, error: 'ページを戻せませんでした' };
    }
  }

  const { error: draftError } = await supabase
    .from('work_ai_drafts')
    .update({
      checks: latest.before.checks as unknown as Json,
      revisions: revisions.map((r) => (r.at === latest.at ? { ...r, undoneAt: updatedAt } : r)) as unknown as Json,
      updated_at: updatedAt,
    })
    .eq('id', loaded.draft.id);
  if (draftError) {
    console.error('[works-ai-compose] undo draft update error', draftError);
    return { ok: false, error: 'ページは戻しましたが、履歴の保存に失敗しました' };
  }
  revalidateTarget(target);
  return { ok: true };
}
