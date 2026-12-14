// works テーブルの行を、公開ページの部品が使う型（WorkItem / WorkDetailContent）に変換する。
// DB に依存しない純粋関数なので、単体テストで変換と関連実績の選び方を確かめる。
import type {
  WorkArchiveEntry,
  WorkContentBlock,
  WorkDetail,
  WorkDetailContent,
  WorkHero,
  WorkImage,
  WorkItem,
  WorkKind,
  WorkLink,
  WorksCategory,
} from '@/types/work';
import type { Json, Tables } from '@/types/supabase';
import { creditToArchiveLines, creditToGroups, parseWorkCredit } from './credit';

export type WorkRow = Pick<
  Tables<'works'>,
  | 'id'
  | 'slug'
  | 'kind'
  | 'display_order'
  | 'categories'
  | 'client_name'
  | 'card'
  | 'legacy_layout'
  | 'related_work_ids'
  | 'catchcopy'
  | 'summary'
  | 'hero'
  | 'body'
  | 'credit'
  | 'links'
  | 'interview_slug'
  | 'description'
>;
export type WorkArchiveEntryRow = Pick<
  Tables<'work_archive_entries'>,
  'heading' | 'body' | 'credit' | 'credit_data' | 'images' | 'extended' | 'card_aspect'
>;

/** 公開ページが読む works の列（queries.ts と管理画面のプレビューで共有） */
export const WORK_PUBLIC_COLUMNS =
  'id, slug, kind, display_order, categories, client_name, card, legacy_layout, related_work_ids, catchcopy, summary, hero, body, credit, links, interview_slug, description' as const;
export const WORK_ARCHIVE_PUBLIC_COLUMNS =
  'heading, body, credit, credit_data, images, extended, card_aspect' as const;

const WORK_KINDS: WorkKind[] = ['development', 'design', 'both'];

function asObject(value: Json | null | undefined): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

export function toWorkKind(value: string): WorkKind {
  return WORK_KINDS.includes(value as WorkKind) ? (value as WorkKind) : 'design';
}

/** 一覧カード（card 列）と基本の列から WorkItem を作る */
export function rowToWorkItem(row: WorkRow): WorkItem {
  const card = asObject(row.card);
  const image = asObject(card.image as Json);
  const details: WorkDetail[] = Array.isArray(card.details)
    ? card.details.flatMap((d) => {
        const o = asObject(d as Json);
        return typeof o.label === 'string' && typeof o.value === 'string' ? [{ label: o.label, value: o.value }] : [];
      })
    : [];
  return {
    id: row.slug,
    client: row.client_name,
    title: typeof card.title === 'string' ? card.title : '',
    details,
    categories: row.categories as WorksCategory[],
    term: typeof card.term === 'string' ? card.term : '',
    image: typeof image.src === 'string' ? image.src : '',
    imageWidth: Number(image.width) || 0,
    imageHeight: Number(image.height) || 0,
    ...(card.spBreakAtPipe === true ? { spBreakAtPipe: true } : {}),
    ...(card.breakAfterPipeAtMax === true ? { breakAfterPipeAtMax: true } : {}),
    ...(typeof image.position === 'string' ? { imagePosition: image.position } : {}),
    ...(row.description ? { description: row.description } : {}),
  };
}

/** 画像1枚（src と実寸）。形が違えば null */
export function parseWorkImage(value: unknown): WorkImage | null {
  const o = asObject(value as Json);
  const width = Number(o.width);
  const height = Number(o.height);
  if (typeof o.src !== 'string' || !o.src || !(width > 0) || !(height > 0)) return null;
  return { src: o.src, width, height };
}

/** works.hero（{ pc, sp, alt }）を読む */
export function parseWorkHeroImages(value: Json | null | undefined): { pc: WorkImage | null; sp: WorkImage | null } {
  const o = asObject(value);
  return { pc: parseWorkImage(o.pc), sp: parseWorkImage(o.sp) };
}

export function parseWorkLinks(value: Json | null | undefined): WorkLink[] {
  return Array.isArray(value)
    ? value.flatMap((v) => {
        const o = asObject(v);
        return typeof o.url === 'string' && o.url
          ? [{ label: typeof o.label === 'string' ? o.label : '', url: o.url }]
          : [];
      })
    : [];
}

/**
 * メイン画像を詳細ページのヒーロー部品（WorkDetailHero）の形にする。
 * 枠を画像と同じ縦横比にして、切り取らずに全体を出す（ケアGO と同じ1枚・角丸なしの形）。
 */
export function toGenericHero(pc: WorkImage | null, sp: WorkImage | null): WorkHero | null {
  const pcImage = pc ?? sp;
  if (!pcImage) return null;
  const spImage = sp ?? pcImage;
  const height = Math.round((1920 * pcImage.height) / pcImage.width);
  const spHeight = Math.round((390 * spImage.height) / spImage.width);
  return {
    width: 1920,
    height,
    spWidth: 390,
    spHeight,
    band: 'none',
    flatPhoto: true,
    spOffsetTop: 42.5,
    photos: [{ src: pcImage.src, x: 0, y: 0, width: 1920, height }],
    spPhotos: [{ src: spImage.src, x: 0, y: 0, width: 390, height: spHeight }],
  };
}

function rowToArchiveEntry(row: WorkArchiveEntryRow): WorkArchiveEntry {
  // 管理画面で CREDIT を編集したものはそこから表示行を作る（未編集の既存分は表示行のまま）
  const credit = parseWorkCredit(row.credit_data);
  return {
    heading: row.heading,
    body: asStrings(row.body),
    credit: credit ? creditToArchiveLines(credit) : asStrings(row.credit),
    images: asStrings(row.images),
    ...(row.extended ? { extended: true } : {}),
    ...(row.card_aspect ? { cardAspect: row.card_aspect } : {}),
  };
}

/**
 * 既存5件の専用レイアウト（legacy_layout）から詳細ページの内容を作る。
 * legacy_layout は Figma に合わせた専用ブロックをそのまま保存したもの（管理者が入れる信頼データ）。
 * 専用レイアウトを持たない実績（管理画面で作る実績）は汎用レイアウト（pattern: 'generic'）。
 */
export function rowToDetail(row: WorkRow, archiveEntries: WorkArchiveEntryRow[]): WorkDetailContent | undefined {
  const layout = asObject(row.legacy_layout);
  const credit = parseWorkCredit(row.credit);
  if (layout.pattern === 'detail' && Array.isArray(layout.blocks)) {
    const blocks = layout.blocks as WorkContentBlock[];
    return {
      slug: row.slug,
      pattern: 'detail',
      hero: layout.hero as WorkHero,
      // 管理画面で CREDIT を編集したら、専用レイアウトの CREDIT 欄だけ差し替える
      blocks: credit
        ? blocks.map((b) => (b.type === 'creditList' ? { ...b, groups: creditToGroups(credit) } : b))
        : blocks,
    };
  }
  if (layout.pattern === 'archive') {
    const lead = asObject(layout.lead as Json);
    return {
      slug: row.slug,
      pattern: 'archive',
      lead: { heading: typeof lead.heading === 'string' ? lead.heading : '', body: asStrings(lead.body) },
      entries: archiveEntries.map(rowToArchiveEntry),
    };
  }
  if (row.legacy_layout) return undefined;
  const hero = parseWorkHeroImages(row.hero);
  return {
    slug: row.slug,
    pattern: 'generic',
    hero: toGenericHero(hero.pc, hero.sp),
    catchcopy: row.catchcopy ?? '',
    summary: row.summary ?? '',
    body: row.body,
    interviewSlug: row.interview_slug,
    links: parseWorkLinks(row.links),
    creditGroups: credit ? creditToGroups(credit) : [],
  };
}

/** 形が近い順（同じ形 → 開発＋デザインと片方 → それ以外） */
function kindDistance(a: WorkKind, b: WorkKind): number {
  if (a === b) return 0;
  if (a === 'both' || b === 'both') return 1;
  return 2;
}

/**
 * 詳細ページの下に出す関連実績（最大 max 件）。
 * 管理画面で選んだもの（related_work_ids）があればその順で優先し、足りない分は
 * 形が近いものから一覧の並び順で埋める。
 */
export function pickRelatedWorks(current: WorkRow, all: WorkRow[], max = 3): WorkItem[] {
  const others = all.filter((w) => w.id !== current.id);
  const manual = current.related_work_ids.flatMap((id) => others.filter((w) => w.id === id));
  const kind = toWorkKind(current.kind);
  const auto = others
    .filter((w) => !manual.includes(w))
    .map((w, index) => ({ w, index, distance: kindDistance(kind, toWorkKind(w.kind)) }))
    .sort((a, b) => a.distance - b.distance || a.w.display_order - b.w.display_order || a.index - b.index)
    .map((x) => x.w);
  return [...manual, ...auto].slice(0, max).map(rowToWorkItem);
}

/** 関連実績の見出し（実績の形に合わせる） */
export const RELATED_WORKS_SUBTITLE: Record<WorkKind, string> = {
  development: 'AI & DEVELOPMENT SCOPE',
  design: 'DESIGN & BRANDING SCOPE',
  // 320px 幅のスマホでも1行に収まる長さにする
  both: 'DEVELOPMENT & DESIGN SCOPE',
};
