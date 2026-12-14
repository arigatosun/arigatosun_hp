import 'server-only';

import { cache } from 'react';
import { createAnonClient } from '@/lib/supabase/anon';
import type { WorkDetailContent, WorkItem, WorkKind } from '@/types/work';
import {
  RELATED_WORKS_SUBTITLE,
  pickRelatedWorks,
  rowToDetail,
  rowToWorkItem,
  toWorkKind,
  type WorkRow,
} from './mapping';

// 公開ページは認証セッションを伴わない anon クライアントで読む（下書きが漏れないように）。
// RLS により anon は status='published' AND published_at <= now() のみ返る。

const WORK_COLUMNS =
  'id, slug, kind, display_order, categories, client_name, card, legacy_layout, related_work_ids' as const;

/** 公開中の実績（一覧の並び順）。1リクエスト内では1回だけ読む */
const getPublishedWorkRows = cache(async (): Promise<WorkRow[]> => {
  const { data, error } = await createAnonClient()
    .from('works')
    .select(WORK_COLUMNS)
    .order('display_order', { ascending: true })
    .order('published_at', { ascending: false });
  if (error) {
    console.error('[works] list fetch error', error);
    return [];
  }
  return data ?? [];
});

/** 作品一覧を取得する。ページ / コンポーネントは必ずこの関数経由でアクセスすること。 */
export async function getAllWorks(): Promise<WorkItem[]> {
  return (await getPublishedWorkRows()).map(rowToWorkItem);
}

/** slug から単一の作品を取得する。該当なしは undefined。 */
export async function getWorkBySlug(slug: string): Promise<WorkItem | undefined> {
  const row = (await getPublishedWorkRows()).find((w) => w.slug === slug);
  return row ? rowToWorkItem(row) : undefined;
}

/** 詳細ページの内容（専用レイアウト / ロゴアーカイブ）。該当なしは undefined。 */
export async function getWorkDetailBySlug(slug: string): Promise<WorkDetailContent | undefined> {
  const row = (await getPublishedWorkRows()).find((w) => w.slug === slug);
  if (!row) return undefined;

  let entries: Awaited<ReturnType<typeof getArchiveEntryRows>> = [];
  const layout = row.legacy_layout;
  if (layout && typeof layout === 'object' && !Array.isArray(layout) && layout.pattern === 'archive') {
    entries = await getArchiveEntryRows();
  }
  return rowToDetail(row, entries);
}

async function getArchiveEntryRows() {
  const { data, error } = await createAnonClient()
    .from('work_archive_entries')
    .select('heading, body, credit, images, extended, card_aspect')
    .order('display_order', { ascending: true })
    .order('published_at', { ascending: false });
  if (error) {
    console.error('[works] archive fetch error', error);
    return [];
  }
  return data ?? [];
}

/** 詳細ページの下に出す関連実績と、その見出し */
export async function getRelatedWorks(
  slug: string,
): Promise<{ works: WorkItem[]; subtitle: string; kind: WorkKind }> {
  const rows = await getPublishedWorkRows();
  const current = rows.find((w) => w.slug === slug);
  if (!current) return { works: [], subtitle: RELATED_WORKS_SUBTITLE.design, kind: 'design' };
  const kind = toWorkKind(current.kind);
  return { works: pickRelatedWorks(current, rows), subtitle: RELATED_WORKS_SUBTITLE[kind], kind };
}
