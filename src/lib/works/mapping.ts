// works テーブルの行を、公開ページの部品が使う型（WorkItem / WorkDetailContent）に変換する。
// DB に依存しない純粋関数なので、単体テストで変換と関連実績の選び方を確かめる。
import type {
  WorkArchiveEntry,
  WorkDetail,
  WorkDetailContent,
  WorkItem,
  WorkKind,
  WorksCategory,
} from '@/types/work';
import type { Json, Tables } from '@/types/supabase';

export type WorkRow = Pick<
  Tables<'works'>,
  'id' | 'slug' | 'kind' | 'display_order' | 'categories' | 'client_name' | 'card' | 'legacy_layout' | 'related_work_ids'
>;
export type WorkArchiveEntryRow = Pick<
  Tables<'work_archive_entries'>,
  'heading' | 'body' | 'credit' | 'images' | 'extended' | 'card_aspect'
>;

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
  };
}

function rowToArchiveEntry(row: WorkArchiveEntryRow): WorkArchiveEntry {
  return {
    heading: row.heading,
    body: asStrings(row.body),
    credit: asStrings(row.credit),
    images: asStrings(row.images),
    ...(row.extended ? { extended: true } : {}),
    ...(row.card_aspect ? { cardAspect: row.card_aspect } : {}),
  };
}

/**
 * 既存5件の専用レイアウト（legacy_layout）から詳細ページの内容を作る。
 * legacy_layout は Figma に合わせた専用ブロックをそのまま保存したもの（管理者が入れる信頼データ）。
 * 専用レイアウトを持たない実績（管理画面で作る汎用レイアウト）は undefined。
 */
export function rowToDetail(row: WorkRow, archiveEntries: WorkArchiveEntryRow[]): WorkDetailContent | undefined {
  const layout = asObject(row.legacy_layout);
  if (layout.pattern === 'detail' && Array.isArray(layout.blocks)) {
    return {
      slug: row.slug,
      pattern: 'detail',
      hero: layout.hero as Extract<WorkDetailContent, { pattern: 'detail' }>['hero'],
      blocks: layout.blocks as Extract<WorkDetailContent, { pattern: 'detail' }>['blocks'],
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
  return undefined;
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
