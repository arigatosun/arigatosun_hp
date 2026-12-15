import {
  ALSO_ARCHIVE_FIELD_ID,
  ALSO_ARCHIVE_YES,
  CATCHCOPY_BY_AI_FIELD_ID,
  CATCHCOPY_BY_AI_VALUE,
  CATCHCOPY_FIELD_ID,
  INTERVIEW_EXISTS,
  INTERVIEW_FIELD_ID,
  INTERVIEW_SLUG_FIELD_ID,
  PERMISSION_FIELD_ID,
  WORK_AI_ARCHIVE_SECTION,
  WORK_AI_COMMON_SECTION,
  WORK_AI_COMMON_TAIL_SECTION,
  WORK_AI_DESIGN_SECTION,
  WORK_AI_DEVELOPMENT_SECTION,
  WORK_AI_KINDS,
  WORK_AI_KIND_FIELD_ID,
  getWorkAiKindLabel,
  type WorkAiInputField,
  type WorkAiInputSection,
  type WorkAiKind,
} from '@/data/works-ai-input';
import { INTERVIEWS } from '@/data/interviews';
import type { WorkImage } from '@/types/work';
import { isAllowedWorkImageUrl } from './admin-form';
import { EMPTY_CREDIT, creditToGroups, normalizeCredit, parseWorkCredit, type WorkCredit } from './credit';
import { parseWorkImage } from './mapping';
import type { Json } from '@/types/supabase';

// 担当者の入力（work_ai_drafts.input にそのまま保存する形）。

/** 図・写真1枚（PC用とスマホ用。どちらか一方でもよい） */
export interface WorkAiFigure {
  pc: WorkImage | null;
  sp: WorkImage | null;
  /** どの話の画像か */
  story: string;
  caption: string;
}

export interface WorkAiInput {
  values: Record<string, string>;
  credit: WorkCredit;
  hero: { pc: WorkImage | null; sp: WorkImage | null; description: string };
  figures: WorkAiFigure[];
  /** ロゴアーカイブのロゴ画像（スライダーに並ぶ順） */
  logos: string[];
  logoDescription: string;
}

const MAX_VALUE_LENGTH = 20000;
const MAX_FIGURES = 30;
const MAX_LOGOS = 10;

export function getWorkAiKind(values: Record<string, string>): WorkAiKind | null {
  const v = values[WORK_AI_KIND_FIELD_ID];
  return WORK_AI_KINDS.some((k) => k.value === v) ? (v as WorkAiKind) : null;
}

/** 実績の詳細ページを作る形か（開発／デザイン・ブランディング／開発＋デザイン） */
export function isDetailKind(kind: WorkAiKind | null): kind is Exclude<WorkAiKind, 'archive'> {
  return kind === 'development' || kind === 'design' || kind === 'both';
}

/** ロゴアーカイブの1件も作るか */
export function wantsArchive(values: Record<string, string>): boolean {
  const kind = getWorkAiKind(values);
  return kind === 'archive' || (isDetailKind(kind) && values[ALSO_ARCHIVE_FIELD_ID] === ALSO_ARCHIVE_YES);
}

export function wantsCatchcopyOptions(values: Record<string, string>): boolean {
  return values[CATCHCOPY_BY_AI_FIELD_ID] === CATCHCOPY_BY_AI_VALUE;
}

/** 実績の形で出す質問の欄（画面と AI への入力で同じ並びを使う） */
export function getVisibleSections(values: Record<string, string>): {
  head: WorkAiInputSection[];
  tail: WorkAiInputSection[];
} {
  const kind = getWorkAiKind(values);
  if (kind === 'archive') return { head: [], tail: [WORK_AI_ARCHIVE_SECTION] };
  if (!isDetailKind(kind)) return { head: [], tail: [] };
  const kindSections =
    kind === 'development'
      ? [WORK_AI_DEVELOPMENT_SECTION]
      : kind === 'design'
        ? [WORK_AI_DESIGN_SECTION]
        : [WORK_AI_DEVELOPMENT_SECTION, WORK_AI_DESIGN_SECTION];
  return {
    head: [WORK_AI_COMMON_SECTION],
    tail: [
      WORK_AI_COMMON_TAIL_SECTION,
      ...kindSections,
      ...(wantsArchive(values) ? [WORK_AI_ARCHIVE_SECTION] : []),
    ],
  };
}

export function isFieldVisible(field: WorkAiInputField, values: Record<string, string>): boolean {
  if (field.showIf && !field.showIf.values.includes(values[field.showIf.fieldId] ?? '')) return false;
  if (field.id === CATCHCOPY_FIELD_ID && wantsCatchcopyOptions(values)) return false;
  return true;
}

/** 依頼書「0. 最初に判断すること」。止める理由（なければ null） */
export function getStopReason(values: Record<string, string>): string | null {
  if (values[PERMISSION_FIELD_ID] === '未') {
    return '「掲載許可」が「未」のため、ページは作成していません。掲載の許可を取ってから、もう一度生成してください。';
  }
  return null;
}

/** 入力の最低限のチェック。問題があればエラーメッセージ */
export function validateWorkAiInput(input: WorkAiInput): string | null {
  const { values } = input;
  const kind = getWorkAiKind(values);
  if (!kind) return '「実績の形」を選んでください';
  if (!values[PERMISSION_FIELD_ID]) return '「掲載許可」を選んでください';
  if (kind === 'archive') {
    if (!values.archiveName?.trim()) return '「業種と名前」を入力してください';
    return null;
  }
  if (!values.clientName?.trim()) return '「クライアント名」を入力してください';
  if (wantsArchive(values) && !values.archiveName?.trim()) {
    return 'ロゴアーカイブにも載せるときは、「ロゴアーカイブに追加」の「業種と名前」を入力してください';
  }
  if (values[INTERVIEW_FIELD_ID] === INTERVIEW_EXISTS && !values[INTERVIEW_SLUG_FIELD_ID]) {
    return 'クライアントインタビューが「ある」ときは、インタビューを選んでください';
  }
  return null;
}

function parseAllowedImage(raw: unknown, supabaseUrl: string): WorkImage | null {
  const image = parseWorkImage(raw as Json);
  return image && isAllowedWorkImageUrl(image.src, supabaseUrl) ? image : null;
}

function text(raw: unknown, max = 500): string {
  return typeof raw === 'string' ? raw.slice(0, max) : '';
}

/** クライアントから届いた値をサーバー側で正規化する（不正な形は null）。画像は管理画面からアップロードしたものだけ */
export function parseWorkAiInput(raw: unknown, supabaseUrl: string): WorkAiInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.values || typeof obj.values !== 'object' || Array.isArray(obj.values)) return null;

  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj.values as Record<string, unknown>)) {
    if (typeof value === 'string') values[key] = value.slice(0, MAX_VALUE_LENGTH);
  }
  if (values[INTERVIEW_SLUG_FIELD_ID] && !INTERVIEWS.some((i) => i.slug === values[INTERVIEW_SLUG_FIELD_ID])) {
    delete values[INTERVIEW_SLUG_FIELD_ID];
  }

  const heroRaw = obj.hero && typeof obj.hero === 'object' ? (obj.hero as Record<string, unknown>) : {};
  const figures = (Array.isArray(obj.figures) ? obj.figures.slice(0, MAX_FIGURES) : []).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const f = item as Record<string, unknown>;
    const pc = parseAllowedImage(f.pc, supabaseUrl);
    const sp = parseAllowedImage(f.sp, supabaseUrl);
    if (!pc && !sp) return [];
    return [{ pc, sp, story: text(f.story), caption: text(f.caption) }];
  });
  const logos = (Array.isArray(obj.logos) ? obj.logos.slice(0, MAX_LOGOS) : []).filter(
    (src): src is string => typeof src === 'string' && isAllowedWorkImageUrl(src, supabaseUrl),
  );

  return {
    values,
    credit: normalizeCredit(parseWorkCredit(obj.credit as Json) ?? EMPTY_CREDIT),
    hero: {
      pc: parseAllowedImage(heroRaw.pc, supabaseUrl),
      sp: parseAllowedImage(heroRaw.sp, supabaseUrl),
      description: text(heroRaw.description),
    },
    figures,
    logos,
    logoDescription: text(obj.logoDescription),
  };
}

function formatSection(section: WorkAiInputSection, values: Record<string, string>): string {
  const lines = section.fields
    .filter((f) => isFieldVisible(f, values))
    .map((f) => `■${f.label}\n${values[f.id]?.trim() || '（空欄）'}`);
  if (lines.length === 0) return '';
  return `## ${section.title}\n${lines.join('\n')}`;
}

function formatCredit(credit: WorkCredit): string {
  const groups = creditToGroups(credit);
  if (groups.length === 0) return '（空欄）';
  return groups.map((g) => `<${g.label}>\n${g.lines.join('\n')}`).join('\n');
}

export interface FormatWorkAiInputOptions {
  /** 関連URLから取得した本文 */
  linkPageTexts?: { url: string; text: string }[];
}

/** AI に渡す「担当者の入力」テキストを組み立てる */
export function formatWorkAiInput(input: WorkAiInput, options: FormatWorkAiInputOptions = {}): string {
  const { values } = input;
  const kind = getWorkAiKind(values);
  const { head, tail } = getVisibleSections(values);
  const parts: string[] = [`## 実績の形\n${kind ? getWorkAiKindLabel(kind) : '（空欄）'}`];

  parts.push(...head.map((s) => formatSection(s, values)));
  if (isDetailKind(kind)) {
    if (wantsCatchcopyOptions(values)) parts.push(`## キャッチコピー\n${CATCHCOPY_BY_AI_VALUE}`);
    parts.push(
      `## メイン画像\n${
        input.hero.pc || input.hero.sp
          ? `${input.hero.description.trim() || '（説明なし）'}／PC用：${input.hero.pc ? 'あり' : 'なし'}／スマホ用：${input.hero.sp ? 'あり' : 'なし'}`
          : '（なし）'
      }`,
    );
    parts.push(
      `## 図・写真\n${
        input.figures.length > 0
          ? input.figures
              .map(
                (f, i) =>
                  `■画像${i + 1}\nどの話の画像か：${f.story.trim() || '（空欄）'}／キャプション：${f.caption.trim() || '（空欄）'}／${
                    f.pc && f.sp ? 'PC用とスマホ用あり' : 'PC用・スマホ用の区別なし'
                  }`,
              )
              .join('\n')
          : '（なし）'
      }`,
    );
  }
  parts.push(`## CLIENT・体制（CREDIT）・SCOPE・TERM（選択式）\n${formatCredit(input.credit)}`);
  parts.push(...tail.map((s) => formatSection(s, values)));
  if (isDetailKind(kind) && values[INTERVIEW_FIELD_ID] === INTERVIEW_EXISTS) {
    const interview = INTERVIEWS.find((i) => i.slug === values[INTERVIEW_SLUG_FIELD_ID]);
    parts.push(`## 選んだインタビュー\n${interview ? `${interview.client}（/interview/${interview.slug}）` : '（未選択）'}`);
  }
  if (wantsArchive(values)) {
    parts.push(
      `## ロゴ画像\n${input.logos.length > 0 ? `${input.logos.length}枚／${input.logoDescription.trim() || '（説明なし）'}` : '（なし）'}`,
    );
  }
  if (options.linkPageTexts && options.linkPageTexts.length > 0) {
    parts.push(
      `## 関連URLの中身（自動取得）\n${options.linkPageTexts.map((p) => `### ${p.url}\n${p.text}`).join('\n\n')}`,
    );
  }
  return parts.filter(Boolean).join('\n\n');
}

/** 関連URLの欄から URL を取り出す（最大3件） */
export function extractLinkUrls(text: string): string[] {
  const urls = text.match(/https?:\/\/[^\s）)」』、。]+/g) ?? [];
  return Array.from(new Set(urls)).slice(0, 3);
}
