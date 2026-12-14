'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdminUser } from './_lib/auth-guard';
import type { Json, TablesInsert, TablesUpdate } from '@/types/supabase';
import {
  WORK_DESCRIPTION_MAX,
  WORK_SLUG_MAX,
  WORK_SLUG_PATTERN,
  WORK_SUMMARY_MAX,
  WORKS_CATEGORIES,
  composeCardTerm,
  composeCardTitle,
  parseCardDetails,
  parseCreditField,
  parseImageField,
  parseJson,
  parseLinks,
  reorder,
  splitParagraphs,
} from '@/lib/works/admin-form';
import { archiveLinesToCredit, groupsToCredit, isEmptyCredit, sameCredit, type WorkCredit } from '@/lib/works/credit';
import { INTERVIEWS } from '@/data/interviews';

export type WorkFormState =
  | { ok: false; error: string; fieldErrors?: Record<string, string> }
  | { idle: true };

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? '').trim();
}

/** 下書き / 公開 の決め方はニュースと同じ（公開日時が未来なら予約公開） */
function resolveStatus(formData: FormData): { status: 'draft' | 'published'; published_at: string | null } | null {
  const intent = formData.getAll('intent').map(String).at(-1) === 'publish' ? 'publish' : 'draft';
  if (intent === 'draft') return { status: 'draft', published_at: null };
  const raw = text(formData, 'published_at');
  if (raw && Number.isNaN(Date.parse(raw))) return null;
  return { status: 'published', published_at: raw ? new Date(raw).toISOString() : new Date().toISOString() };
}

/** 専用レイアウトの CREDIT 欄（読み取った初期値と同じなら差し替えない） */
function legacyCredit(layout: Json | null): WorkCredit | null {
  if (!layout || typeof layout !== 'object' || Array.isArray(layout)) return null;
  const blocks = (layout as { blocks?: unknown }).blocks;
  if (!Array.isArray(blocks)) return null;
  const block = blocks.find(
    (b): b is { type: 'creditList'; groups: { label: string; lines: string[] }[] } =>
      Boolean(b) && typeof b === 'object' && (b as { type?: unknown }).type === 'creditList',
  );
  return block ? groupsToCredit(block.groups) : null;
}

/** 公開ページの再生成（一覧・TOP・詳細・SERVICE・サイトマップ） */
function revalidatePublicWorks(slug?: string) {
  revalidatePath('/works');
  revalidatePath('/');
  revalidatePath('/service/[slug]', 'page');
  revalidatePath('/sitemap.xml');
  if (slug) revalidatePath(`/works/${slug}`);
}

function formatPostgresError(error: { code?: string; message: string }): string {
  if (error.code === '23505') return '同じスラッグの実績が既にあります';
  if (error.code === '23514') return '入力値が制約に違反しています（スラッグの形式・公開日時を確認してください）';
  console.error('[works action] unexpected DB error', error);
  return 'データベースエラーが発生しました。時間をおいて再度お試しください。';
}

/** 実績の新規作成 / 更新（手動） */
export async function saveWork(_prev: WorkFormState, formData: FormData): Promise<WorkFormState> {
  const { supabase } = await requireAdminUser();
  const id = text(formData, 'id') || null;
  const fieldErrors: Record<string, string> = {};

  const kind = text(formData, 'kind');
  const slug = text(formData, 'slug');
  const clientName = text(formData, 'client_name');
  const catchcopy = text(formData, 'catchcopy');
  const summary = text(formData, 'summary');
  const description = text(formData, 'description');
  const categories = formData.getAll('categories').map(String).filter((c) => WORKS_CATEGORIES.includes(c as never));
  const interviewSlug = text(formData, 'interview_slug');
  const relatedIds = formData
    .getAll('related_work_ids')
    .map(String)
    .filter((v, i, arr) => v && v !== id && arr.indexOf(v) === i);

  if (!['development', 'design', 'both'].includes(kind)) fieldErrors.kind = '実績の形を選んでください';
  if (!slug) fieldErrors.slug = 'スラッグを入力してください';
  else if (slug.length > WORK_SLUG_MAX || !WORK_SLUG_PATTERN.test(slug)) {
    fieldErrors.slug = '半角英小文字・数字・ハイフンのみ使用できます（先頭末尾はハイフン不可）';
  }
  if (!clientName) fieldErrors.client_name = 'クライアント名を入力してください';
  if (summary.length > WORK_SUMMARY_MAX) fieldErrors.summary = `${WORK_SUMMARY_MAX}字以内にしてください`;
  if (description.length > WORK_DESCRIPTION_MAX) fieldErrors.description = `${WORK_DESCRIPTION_MAX}字以内にしてください`;
  if (interviewSlug && !INTERVIEWS.some((i) => i.slug === interviewSlug)) fieldErrors.interview_slug = 'インタビューが見つかりません';

  const cardImage = parseImageField(formData.get('card_image'), SUPABASE_URL);
  const heroPc = parseImageField(formData.get('hero_pc'), SUPABASE_URL);
  const heroSp = parseImageField(formData.get('hero_sp'), SUPABASE_URL);
  if (!cardImage.ok) fieldErrors.card_image = '画像は管理画面からアップロードしてください';
  if (!heroPc.ok || !heroSp.ok) fieldErrors.hero = '画像は管理画面からアップロードしてください';
  const links = parseLinks(formData.get('links'));
  if (!links.ok) fieldErrors.links = 'URL は https:// から入力してください';

  const statusResult = resolveStatus(formData);
  if (!statusResult) fieldErrors.published_at = '公開日時の形式が不正です';
  if (statusResult?.status === 'published' && categories.length === 0) {
    fieldErrors.categories = '公開するには一覧の絞り込みを1つ以上選んでください';
  }

  if (Object.keys(fieldErrors).length > 0 || !statusResult || !cardImage.ok || !heroPc.ok || !heroSp.ok || !links.ok) {
    return { ok: false, error: '入力内容を確認してください', fieldErrors };
  }

  // 既存の実績（専用レイアウトかどうか・今の CREDIT）を読む
  let current: { legacy_layout: Json | null; credit: Json | null; card: Json } | null = null;
  if (id) {
    const { data } = await supabase.from('works').select('legacy_layout, credit, card').eq('id', id).single();
    current = data;
    if (!current) return { ok: false, error: '実績が見つかりません。一覧から開き直してください' };
  }
  const isLegacy = Boolean(current?.legacy_layout);

  let credit = parseCreditField(formData.get('credit'));
  if (credit && isEmptyCredit(credit)) credit = null;
  // 専用レイアウトの実績は、CREDIT を変えていなければ今の表示行をそのまま使う（null のまま）
  const fromLegacy = isLegacy ? legacyCredit(current?.legacy_layout ?? null) : null;
  if (isLegacy && !current?.credit && credit && fromLegacy && sameCredit(credit, fromLegacy)) credit = null;

  const card = {
    title: composeCardTitle(text(formData, 'card_title'), catchcopy, summary),
    details: parseCardDetails(formData.get('card_details')),
    term: composeCardTerm(text(formData, 'card_term'), credit ?? fromLegacy),
    ...(cardImage.value ? { image: cardImage.value } : {}),
  };
  // 既存の実績の一覧カードにある細かい設定（改行の位置・画像の寄せ）は残す
  const previousCard =
    current?.card && typeof current.card === 'object' && !Array.isArray(current.card)
      ? (current.card as Record<string, unknown>)
      : {};
  const cardExtra = Object.fromEntries(
    Object.entries(previousCard).filter(([k]) => ['spBreakAtPipe', 'breakAfterPipeAtMax'].includes(k)),
  );
  const previousImage = previousCard.image as { src?: unknown; position?: unknown } | undefined;
  if (card.image && previousImage?.src === card.image.src && typeof previousImage.position === 'string') {
    Object.assign(card.image, { position: previousImage.position });
  }

  const values: TablesUpdate<'works'> = {
    slug,
    kind,
    client_name: clientName,
    client_name_en: text(formData, 'client_name_en') || null,
    catchcopy: catchcopy || null,
    summary: summary || null,
    description: description || null,
    categories,
    card: { ...cardExtra, ...card } as Json,
    credit: credit as unknown as Json,
    links: links.value as unknown as Json,
    related_work_ids: relatedIds.slice(0, 3),
    status: statusResult.status,
    published_at: statusResult.published_at,
    updated_at: new Date().toISOString(),
  };
  if (!isLegacy) {
    values.hero = (heroPc.value || heroSp.value ? { pc: heroPc.value, sp: heroSp.value } : null) as Json;
    values.body = (parseJson(formData.get('body')) as Json) ?? null;
    values.interview_slug = interviewSlug || null;
  }

  const saved = values.status === 'published' ? 'published' : 'draft';
  if (id) {
    const { error } = await supabase.from('works').update(values).eq('id', id);
    if (error) return { ok: false, error: formatPostgresError(error) };
    revalidatePath('/admin/works');
    revalidatePublicWorks(slug);
    redirect(`/admin/works/${id}/edit?saved=${saved}`);
  }

  // 新しい実績は一覧の先頭に出す
  const { data: first } = await supabase
    .from('works')
    .select('display_order')
    .order('display_order', { ascending: true })
    .limit(1)
    .maybeSingle();
  const insert = { ...values, display_order: (first?.display_order ?? 10) - 10 } as TablesInsert<'works'>;
  const { data, error } = await supabase.from('works').insert(insert).select('id').single();
  if (error || !data) return { ok: false, error: error ? formatPostgresError(error) : '作成に失敗しました' };
  revalidatePath('/admin/works');
  revalidatePublicWorks(slug);
  redirect(`/admin/works/${data.id}/edit?created=1`);
}

export async function deleteWork(formData: FormData): Promise<void> {
  const { supabase } = await requireAdminUser();
  const id = text(formData, 'id');
  if (!id) redirect('/admin/works?error=削除対象が指定されていません');
  const { data: row } = await supabase.from('works').select('slug').eq('id', id).maybeSingle();
  const { error } = await supabase.from('works').delete().eq('id', id);
  if (error) redirect(`/admin/works?error=${encodeURIComponent(formatPostgresError(error))}`);
  revalidatePath('/admin/works');
  revalidatePublicWorks(row?.slug);
  redirect('/admin/works?deleted=1');
}

/** 一覧の並び順を1つ上 / 下に動かす */
export async function moveWork(formData: FormData): Promise<void> {
  const { supabase } = await requireAdminUser();
  const id = text(formData, 'id');
  const direction = text(formData, 'direction') === 'up' ? -1 : 1;
  const { data: rows } = await supabase
    .from('works')
    .select('id, display_order')
    .order('display_order', { ascending: true })
    .order('published_at', { ascending: false });
  for (const change of reorder(rows ?? [], id, direction)) {
    await supabase.from('works').update({ display_order: change.display_order }).eq('id', change.id);
  }
  revalidatePath('/admin/works');
  revalidatePublicWorks();
  redirect('/admin/works');
}

// ── CREDIT の選択肢（SCOPE / 役割 / メンバー）──

const OPTION_KINDS = ['scope', 'role', 'member'] as const;

export async function addWorkOption(formData: FormData): Promise<void> {
  const { supabase } = await requireAdminUser();
  const kind = text(formData, 'kind');
  const label = text(formData, 'label').toUpperCase();
  if (!OPTION_KINDS.includes(kind as never) || !label) {
    redirect('/admin/works/options?error=' + encodeURIComponent('選択肢を入力してください'));
  }
  const { data: last } = await supabase
    .from('work_options')
    .select('display_order')
    .eq('kind', kind)
    .order('display_order', { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase
    .from('work_options')
    .insert({ kind, label, display_order: (last?.display_order ?? 0) + 10 });
  if (error) {
    const message = error.code === '23505' ? `「${label}」は既にあります` : formatPostgresError(error);
    redirect('/admin/works/options?error=' + encodeURIComponent(message));
  }
  revalidatePath('/admin/works/options');
  redirect('/admin/works/options?saved=1');
}

export async function deleteWorkOption(formData: FormData): Promise<void> {
  const { supabase } = await requireAdminUser();
  const { error } = await supabase.from('work_options').delete().eq('id', text(formData, 'id'));
  if (error) redirect('/admin/works/options?error=' + encodeURIComponent(formatPostgresError(error)));
  revalidatePath('/admin/works/options');
  redirect('/admin/works/options?deleted=1');
}

export async function moveWorkOption(formData: FormData): Promise<void> {
  const { supabase } = await requireAdminUser();
  const id = text(formData, 'id');
  const kind = text(formData, 'kind');
  const { data: rows } = await supabase
    .from('work_options')
    .select('id, display_order')
    .eq('kind', kind)
    .order('display_order', { ascending: true });
  for (const change of reorder(rows ?? [], id, text(formData, 'direction') === 'up' ? -1 : 1)) {
    await supabase.from('work_options').update({ display_order: change.display_order }).eq('id', change.id);
  }
  revalidatePath('/admin/works/options');
  redirect('/admin/works/options');
}

// ── ロゴアーカイブ（/works/logo-archive に並ぶ1件ずつ）──

export async function saveArchiveEntry(_prev: WorkFormState, formData: FormData): Promise<WorkFormState> {
  const { supabase } = await requireAdminUser();
  const id = text(formData, 'id') || null;
  const fieldErrors: Record<string, string> = {};
  const heading = String(formData.get('heading') ?? '').replace(/\r\n/g, '\n').trim();
  if (!heading) fieldErrors.heading = '見出しを入力してください';

  const imagesRaw = parseJson(formData.get('images'));
  const images = Array.isArray(imagesRaw) ? imagesRaw.filter((v): v is string => typeof v === 'string') : [];
  if (images.some((src) => !parseImageField(JSON.stringify({ src, width: 1, height: 1 }), SUPABASE_URL).ok)) {
    fieldErrors.images = '画像は管理画面からアップロードしてください';
  }
  const cardAspect = text(formData, 'card_aspect');
  if (cardAspect && !/^\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?$/.test(cardAspect)) {
    fieldErrors.card_aspect = '「390 / 242」の形で入力してください';
  }
  const statusResult = resolveStatus(formData);
  if (!statusResult) fieldErrors.published_at = '公開日時の形式が不正です';
  if (Object.keys(fieldErrors).length > 0 || !statusResult) {
    return { ok: false, error: '入力内容を確認してください', fieldErrors };
  }

  let creditData = parseCreditField(formData.get('credit'));
  if (creditData && isEmptyCredit(creditData)) creditData = null;
  if (id && creditData) {
    // 既存の1件で CREDIT を変えていなければ、今の表示行をそのまま使う
    const { data: current } = await supabase
      .from('work_archive_entries')
      .select('credit, credit_data')
      .eq('id', id)
      .single();
    const lines = Array.isArray(current?.credit) ? current.credit.filter((v): v is string => typeof v === 'string') : [];
    if (current && !current.credit_data && lines.length > 0 && sameCredit(creditData, archiveLinesToCredit(lines))) {
      creditData = null;
    }
  }

  const values: TablesUpdate<'work_archive_entries'> = {
    heading,
    body: splitParagraphs(String(formData.get('body') ?? '')),
    images,
    extended: formData.get('extended') === 'on',
    card_aspect: cardAspect || null,
    credit_data: creditData as unknown as Json,
    status: statusResult.status,
    published_at: statusResult.published_at,
    updated_at: new Date().toISOString(),
  };
  const saved = values.status === 'published' ? 'published' : 'draft';

  if (id) {
    const { error } = await supabase.from('work_archive_entries').update(values).eq('id', id);
    if (error) return { ok: false, error: formatPostgresError(error) };
  } else {
    // 新しい1件はアーカイブの先頭に出す
    const { data: first } = await supabase
      .from('work_archive_entries')
      .select('display_order')
      .order('display_order', { ascending: true })
      .limit(1)
      .maybeSingle();
    const insert = { ...values, display_order: (first?.display_order ?? 10) - 10 } as TablesInsert<'work_archive_entries'>;
    const { data, error } = await supabase.from('work_archive_entries').insert(insert).select('id').single();
    if (error || !data) return { ok: false, error: error ? formatPostgresError(error) : '作成に失敗しました' };
    revalidatePath('/admin/works/archive');
    revalidatePath('/works/logo-archive');
    redirect(`/admin/works/archive/${data.id}/edit?created=1`);
  }
  revalidatePath('/admin/works/archive');
  revalidatePath('/works/logo-archive');
  redirect(`/admin/works/archive/${id}/edit?saved=${saved}`);
}

export async function deleteArchiveEntry(formData: FormData): Promise<void> {
  const { supabase } = await requireAdminUser();
  const { error } = await supabase.from('work_archive_entries').delete().eq('id', text(formData, 'id'));
  if (error) redirect('/admin/works/archive?error=' + encodeURIComponent(formatPostgresError(error)));
  revalidatePath('/admin/works/archive');
  revalidatePath('/works/logo-archive');
  redirect('/admin/works/archive?deleted=1');
}

export async function moveArchiveEntry(formData: FormData): Promise<void> {
  const { supabase } = await requireAdminUser();
  const { data: rows } = await supabase
    .from('work_archive_entries')
    .select('id, display_order')
    .order('display_order', { ascending: true })
    .order('published_at', { ascending: false });
  for (const change of reorder(rows ?? [], text(formData, 'id'), text(formData, 'direction') === 'up' ? -1 : 1)) {
    await supabase.from('work_archive_entries').update({ display_order: change.display_order }).eq('id', change.id);
  }
  revalidatePath('/admin/works/archive');
  revalidatePath('/works/logo-archive');
  redirect('/admin/works/archive');
}
