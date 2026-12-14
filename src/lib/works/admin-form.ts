// 実績の管理画面フォームの値を読む・確かめる（Server Action から使う純粋関数）。
// 画像・CREDIT・リンクなどの複合項目は、フォーム側の部品が JSON 文字列にして hidden で送ってくる。
import type { WorkDetail, WorkImage, WorkLink, WorksCategory } from '@/types/work';
import { normalizeCredit, parseWorkCredit, type WorkCredit } from './credit';
import { parseWorkImage } from './mapping';

export const WORK_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
export const WORK_SLUG_MAX = 100;
export const WORK_SUMMARY_MAX = 35;
export const WORK_DESCRIPTION_MAX = 120;

export const WORK_KIND_LABELS = {
  development: '開発',
  design: 'デザイン・ブランディング',
  both: '開発＋デザイン',
} as const;

export const WORKS_CATEGORIES: WorksCategory[] = [
  'AI / DEVELOPMENT',
  'DESIGN / BRANDING',
  'IP / CREATIVE',
  'CREATIVE PROJECT',
];

export function parseJson(raw: FormDataEntryValue | null): unknown {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * 画像の URL として受け付けるもの：管理画面からアップロードした work-images バケットの公開 URL か、
 * 既存の実績が使っているサイト内の画像（/images/...）。外部の URL は入れさせない。
 */
export function isAllowedWorkImageUrl(url: string, supabaseUrl: string): boolean {
  if (url.startsWith('/images/') && !url.includes('..')) return true;
  return Boolean(supabaseUrl) && url.startsWith(`${supabaseUrl}/storage/v1/object/public/work-images/`);
}

export function parseImageField(
  raw: FormDataEntryValue | null,
  supabaseUrl: string,
): { ok: true; value: WorkImage | null } | { ok: false } {
  const parsed = parseJson(raw);
  if (parsed === null) return { ok: true, value: null };
  const image = parseWorkImage(parsed);
  if (!image) return { ok: true, value: null };
  return isAllowedWorkImageUrl(image.src, supabaseUrl) ? { ok: true, value: image } : { ok: false };
}

/** [{ a, b }] の行（空行は落とす） */
function parseRows(raw: FormDataEntryValue | null, keys: [string, string]): Array<Record<string, string>> {
  const parsed = parseJson(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((row) => {
    if (!row || typeof row !== 'object') return [];
    const o = row as Record<string, unknown>;
    const a = typeof o[keys[0]] === 'string' ? (o[keys[0]] as string).trim() : '';
    const b = typeof o[keys[1]] === 'string' ? (o[keys[1]] as string).trim() : '';
    return a || b ? [{ [keys[0]]: a, [keys[1]]: b }] : [];
  });
}

export function parseLinks(raw: FormDataEntryValue | null): { ok: true; value: WorkLink[] } | { ok: false } {
  const rows = parseRows(raw, ['label', 'url']) as WorkLink[];
  const valid = rows.every((r) => /^https?:\/\/[^\s]+$/.test(r.url));
  return valid ? { ok: true, value: rows } : { ok: false };
}

export function parseCardDetails(raw: FormDataEntryValue | null): WorkDetail[] {
  return parseRows(raw, ['label', 'value']) as WorkDetail[];
}

export function parseCreditField(raw: FormDataEntryValue | null): WorkCredit | null {
  const credit = parseWorkCredit(parseJson(raw) as never);
  return credit ? normalizeCredit(credit) : null;
}

/** 段落の配列（空行で区切ったテキスト → 段落ごとの配列。段落内の改行はそのまま） */
export function splitParagraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * 一覧カードの文。入力が空なら「キャッチコピー｜何をしたかを一言で」で作る（依頼書の形）。
 * 今の実績と同じく「 | 」の前で一覧カードが2行に分かれる。
 */
export function composeCardTitle(cardTitle: string, catchcopy: string, summary: string): string {
  if (cardTitle.trim()) return cardTitle.trim();
  const head = catchcopy.trim();
  const tail = summary.trim();
  if (!head || !tail) return head || tail;
  // 「。」で終わるときは今の実績と同じく「。| 」、それ以外は「 | 」でつなぐ
  return `${head}${head.endsWith('。') ? '| ' : ' | '}${tail}`;
}

/** 一覧カードの期間。入力が空なら CREDIT の TERM から作る */
export function composeCardTerm(cardTerm: string, credit: WorkCredit | null): string {
  if (cardTerm.trim()) return cardTerm.trim();
  return (credit?.terms ?? []).map((t) => (t.name ? `${t.name} : ${t.period}` : t.period)).join(' / ');
}

/**
 * 並べ替え：対象を1つ上（-1）か下（+1）に動かしたあとの display_order を返す。
 * 同じ値が混ざっていても崩れないように、10 刻みで振り直す（変わる行だけ返す）。
 */
export function reorder<T extends { id: string; display_order: number }>(
  rows: T[],
  id: string,
  direction: -1 | 1,
): { id: string; display_order: number }[] {
  const ordered = [...rows];
  const index = ordered.findIndex((r) => r.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= ordered.length) return [];
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
  return ordered.flatMap((row, i) => {
    const order = (i + 1) * 10;
    return row.display_order === order ? [] : [{ id: row.id, display_order: order }];
  });
}
