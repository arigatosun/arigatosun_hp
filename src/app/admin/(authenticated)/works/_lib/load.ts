import 'server-only';

import { createClient } from '@/lib/supabase/server';
import { formatAiUsageSummary } from '@/lib/ai-usage';
import { loadAiUsageSummary } from '@/lib/ai-usage-server';
import { parseAiChecks, parseStoredQuestions, parseStoredRevisions } from '@/lib/news/ai-review';
import { formatWorkAiInput, parseWorkAiInput } from '@/lib/works/ai-compose-input';
import { parseCardDetails } from '@/lib/works/admin-form';
import { EMPTY_CREDIT, archiveLinesToCredit, groupsToCredit, parseWorkCredit, type WorkCredit } from '@/lib/works/credit';
import { parseWorkHeroImages, parseWorkImage, parseWorkLinks } from '@/lib/works/mapping';
import type { Json, Tables } from '@/types/supabase';
import type { CreditOptions } from '../_components/CreditFields';
import type { WorkFormValues } from '../_components/WorkForm/WorkForm';
import type { ArchiveEntryFormValues } from '../_components/ArchiveEntryForm';

/** CREDIT の選択肢（SCOPE / 役割 / メンバー）を並び順で読む */
export async function loadCreditOptions(): Promise<CreditOptions> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('work_options')
    .select('kind, label')
    .order('display_order', { ascending: true });
  const pick = (kind: string) => (data ?? []).filter((o) => o.kind === kind).map((o) => o.label);
  return { scope: pick('scope'), role: pick('role'), member: pick('member') };
}

/** 関連実績に選べる実績（自分以外） */
export async function loadOtherWorks(excludeId?: string): Promise<{ id: string; label: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('works')
    .select('id, slug, client_name, status')
    .order('display_order', { ascending: true });
  return (data ?? [])
    .filter((w) => w.id !== excludeId)
    .map((w) => ({ id: w.id, label: `${w.client_name}（${w.slug}）${w.status === 'draft' ? '［下書き］' : ''}` }));
}

/** 専用レイアウトの CREDIT 欄から読み取る（まだ管理画面で CREDIT を直していない実績の初期値） */
function creditFromLegacy(layout: Json | null): WorkCredit | null {
  if (!layout || typeof layout !== 'object' || Array.isArray(layout)) return null;
  const blocks = (layout as { blocks?: unknown }).blocks;
  if (!Array.isArray(blocks)) return null;
  const block = blocks.find((b) => b && typeof b === 'object' && (b as { type?: unknown }).type === 'creditList') as
    | { groups: { label: string; lines: string[] }[] }
    | undefined;
  return block ? groupsToCredit(block.groups) : null;
}

export function workRowToFormValues(row: Tables<'works'>): WorkFormValues {
  const card = row.card && typeof row.card === 'object' && !Array.isArray(row.card) ? (row.card as Record<string, Json>) : {};
  const hero = parseWorkHeroImages(row.hero);
  return {
    id: row.id,
    kind: row.kind,
    slug: row.slug,
    clientName: row.client_name,
    clientNameEn: row.client_name_en ?? '',
    catchcopy: row.catchcopy ?? '',
    summary: row.summary ?? '',
    description: row.description ?? '',
    categories: row.categories,
    cardTitle: typeof card.title === 'string' ? card.title : '',
    cardDetails: parseCardDetails(JSON.stringify(card.details ?? [])),
    cardTerm: typeof card.term === 'string' ? card.term : '',
    cardImage: parseWorkImage(card.image),
    heroPc: hero.pc,
    heroSp: hero.sp,
    body: row.body,
    links: parseWorkLinks(row.links),
    interviewSlug: row.interview_slug ?? '',
    relatedWorkIds: row.related_work_ids,
    credit: parseWorkCredit(row.credit) ?? creditFromLegacy(row.legacy_layout) ?? EMPTY_CREDIT,
    status: row.status,
    publishedAt: row.published_at,
    isLegacy: Boolean(row.legacy_layout),
    isArchivePage:
      row.legacy_layout !== null &&
      typeof row.legacy_layout === 'object' &&
      !Array.isArray(row.legacy_layout) &&
      row.legacy_layout.pattern === 'archive',
  };
}

export const EMPTY_WORK_VALUES: WorkFormValues = {
  kind: 'design',
  slug: '',
  clientName: '',
  clientNameEn: '',
  catchcopy: '',
  summary: '',
  description: '',
  categories: [],
  cardTitle: '',
  cardDetails: [],
  cardTerm: '',
  cardImage: null,
  heroPc: null,
  heroSp: null,
  body: null,
  links: [],
  interviewSlug: '',
  relatedWorkIds: [],
  credit: EMPTY_CREDIT,
  status: 'draft',
  publishedAt: null,
  isLegacy: false,
  isArchivePage: false,
};

export function archiveRowToFormValues(row: Tables<'work_archive_entries'>): ArchiveEntryFormValues {
  const lines = Array.isArray(row.credit) ? row.credit.filter((v): v is string => typeof v === 'string') : [];
  return {
    id: row.id,
    heading: row.heading,
    body: Array.isArray(row.body) ? row.body.filter((v): v is string => typeof v === 'string').join('\n\n') : '',
    images: Array.isArray(row.images) ? row.images.filter((v): v is string => typeof v === 'string') : [],
    extended: row.extended,
    cardAspect: row.card_aspect ?? '',
    credit: parseWorkCredit(row.credit_data) ?? archiveLinesToCredit(lines),
    status: row.status,
    publishedAt: row.published_at,
  };
}

export const EMPTY_ARCHIVE_VALUES: ArchiveEntryFormValues = {
  heading: '',
  body: '',
  images: [],
  extended: false,
  cardAspect: '',
  credit: EMPTY_CREDIT,
  status: 'draft',
  publishedAt: null,
};

/** AIで作成した下書きのチェック結果など（編集画面のパネル・担当者の画面で使う）。AIで作っていなければ null */
export async function loadWorkAiDraft(target: { type: 'work' | 'archive'; id: string }) {
  const supabase = await createClient();
  const [{ data: draft }, usage] = await Promise.all([
    supabase
      .from('work_ai_drafts')
      .select('*')
      .eq(target.type === 'work' ? 'work_id' : 'archive_entry_id', target.id)
      .maybeSingle(),
    loadAiUsageSummary(target.id),
  ]);
  if (!draft) return null;
  const input = parseWorkAiInput(draft.input, process.env.NEXT_PUBLIC_SUPABASE_URL ?? '');
  return {
    checks: parseAiChecks(draft.checks),
    questions: parseStoredQuestions(draft.questions),
    revisions: parseStoredRevisions(draft.revisions),
    inputText: input ? formatWorkAiInput(input) : '',
    catchcopyOptions: Array.isArray(draft.catchcopy_options)
      ? draft.catchcopy_options.filter((c): c is string => typeof c === 'string')
      : [],
    usageText: usage ? formatAiUsageSummary(usage, target.type === 'work' ? 'ページ' : '1件') : null,
  };
}
