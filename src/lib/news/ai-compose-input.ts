import {
  ARTICLE_KIND_FIELD_ID,
  FORBIDDEN_INFO_FIELD_ID,
  IMAGE_CONSENT_OPTIONS,
  NEWS_AI_ANSWER_SECTION,
  NEWS_AI_MATERIAL_SECTION,
  NEWS_AI_PRECHECK_SECTION,
  NEWS_ARTICLE_KINDS,
  PUBLISH_CONFIRMATION_FIELD_ID,
  PUBLISHED_STATUS_FIELD_ID,
  PUBLISHED_STATUS_NOT_PUBLISHED,
  PUBLISHED_STATUS_OTHER_ARTICLE,
  getArticleKindLabel,
  getKindExtraFields,
  type ImageConsent,
  type NewsAiInputField,
  type NewsAiInputSection,
  type NewsArticleKind,
} from '@/data/news-ai-input';

// 担当者の入力（news_ai_drafts.input にそのまま保存する形）。
export interface NewsAiImage {
  url: string;
  width: number | null;
  height: number | null;
  description: string;
  consent: ImageConsent;
}

export interface NewsAiInput {
  values: Record<string, string>;
  images: NewsAiImage[];
  /** サムネイルにしたい画像の index（images の 0 始まり）。未指定は null */
  thumbnailIndex: number | null;
}

const MAX_VALUE_LENGTH = 20000;
const MAX_IMAGES = 20;

/** すでに公開されている記事（他社・団体の記事 / 弊社プレスリリース）からの転載か */
export function isPublishedSource(values: Record<string, string>): boolean {
  const v = values[PUBLISHED_STATUS_FIELD_ID] ?? '';
  return v !== '' && v !== PUBLISHED_STATUS_NOT_PUBLISHED;
}

export function getArticleKind(values: Record<string, string>): NewsArticleKind | null {
  const v = values[ARTICLE_KIND_FIELD_ID];
  return NEWS_ARTICLE_KINDS.some((k) => k.value === v) ? (v as NewsArticleKind) : null;
}

/** 依頼書「0. 最初に判断すること」の機械的に判定できる部分。止める理由（なければ null） */
export function getStopReason(values: Record<string, string>): string | null {
  if (values[PUBLISH_CONFIRMATION_FIELD_ID] === '未') {
    return '「相手先の掲載確認」が「未」のため、記事は作成していません。相手先に掲載の確認を取ってから、もう一度生成してください。';
  }
  if (
    values[PUBLISHED_STATUS_FIELD_ID] === PUBLISHED_STATUS_OTHER_ARTICLE &&
    values.reprintPermission === '未'
  ) {
    return '他社・団体の記事の「転載の許可」が「未」のため、記事は作成していません。転載の許可を取ってから、もう一度生成してください。';
  }
  return null;
}

/** 項目が今の入力状態で表示対象か（画面と AI への入力で同じ判定を使う） */
export function isFieldVisible(field: NewsAiInputField, values: Record<string, string>): boolean {
  if (isPublishedSource(values) && !field.showWhenPublished) return false;
  if (field.showIf && !field.showIf.values.includes(values[field.showIf.fieldId] ?? '')) {
    return false;
  }
  return true;
}

/** 入力の最低限のチェック。問題があればエラーメッセージ */
export function validateNewsAiInput(input: NewsAiInput): string | null {
  const { values } = input;
  if (!values[PUBLISHED_STATUS_FIELD_ID]) {
    return '「すでに公開されているか」を選んでください';
  }
  if (!getArticleKind(values)) {
    return '「記事の種類」を選んでください';
  }
  if (!values[PUBLISH_CONFIRMATION_FIELD_ID]) {
    return '「相手先の掲載確認」を選んでください';
  }
  if (isPublishedSource(values)) {
    if (!values.sourceBody?.trim()) return '「元の記事の本文」を貼り付けてください';
    return null;
  }
  const kind = getArticleKind(values);
  const contentFieldIds = [
    ...NEWS_AI_MATERIAL_SECTION.fields.map((f) => f.id),
    ...NEWS_AI_ANSWER_SECTION.fields
      .filter((f) => f.id !== PUBLISH_CONFIRMATION_FIELD_ID && f.id !== FORBIDDEN_INFO_FIELD_ID)
      .map((f) => f.id),
    ...(kind ? getKindExtraFields(kind).map((f) => f.id) : []),
  ];
  const hasContent = contentFieldIds.some((id) => values[id]?.trim());
  if (!hasContent) {
    return '「材料」か「答え」のどこかに、記事にする内容を入れてください';
  }
  return null;
}

/** クライアントから届いた値をサーバー側で正規化する（不正な形は null） */
export function parseNewsAiInput(raw: unknown): NewsAiInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.values || typeof obj.values !== 'object' || Array.isArray(obj.values)) return null;

  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj.values as Record<string, unknown>)) {
    if (typeof value !== 'string') continue;
    values[key] = value.slice(0, MAX_VALUE_LENGTH);
  }

  const expectedPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/news-images/`;
  const imagesRaw = Array.isArray(obj.images) ? obj.images.slice(0, MAX_IMAGES) : [];
  const images: NewsAiImage[] = [];
  for (const item of imagesRaw) {
    if (!item || typeof item !== 'object') continue;
    const img = item as Record<string, unknown>;
    const url = typeof img.url === 'string' ? img.url : '';
    // 画像は管理画面のアップローダー（news-images バケット）経由のものに限る
    if (!url || !url.startsWith(expectedPrefix)) continue;
    const consent = IMAGE_CONSENT_OPTIONS.includes(img.consent as ImageConsent)
      ? (img.consent as ImageConsent)
      : '未';
    images.push({
      url,
      width: typeof img.width === 'number' && img.width > 0 ? Math.round(img.width) : null,
      height: typeof img.height === 'number' && img.height > 0 ? Math.round(img.height) : null,
      description: typeof img.description === 'string' ? img.description.slice(0, 500) : '',
      consent,
    });
  }

  const thumbnailIndex =
    typeof obj.thumbnailIndex === 'number' &&
    Number.isInteger(obj.thumbnailIndex) &&
    obj.thumbnailIndex >= 0 &&
    obj.thumbnailIndex < images.length
      ? obj.thumbnailIndex
      : null;

  return { values, images, thumbnailIndex };
}

function formatSection(section: NewsAiInputSection, values: Record<string, string>): string {
  const lines = section.fields
    .filter((f) => isFieldVisible(f, values))
    .map((f) => `■${f.label}\n${values[f.id]?.trim() || '（空欄）'}`);
  if (lines.length === 0) return '';
  return `## ${section.title}\n${lines.join('\n')}`;
}

function imageConsentText(consent: ImageConsent): string {
  return consent === '人は写っていない' ? '人は写っていない' : `人が写っている（本人の了解：${consent}）`;
}

export interface FormatNewsAiInputOptions {
  /** 参考URLから取得した本文（取得に失敗した場合はその旨） */
  referencePageText?: string;
  /** 関連する自社ページから取得した本文 */
  internalPageTexts?: { url: string; text: string }[];
}

/** AI に渡す「担当者の入力」テキストを組み立てる */
export function formatNewsAiInput(input: NewsAiInput, options: FormatNewsAiInputOptions = {}): string {
  const { values } = input;
  const kind = getArticleKind(values);
  const parts: string[] = [];

  parts.push(formatSection(NEWS_AI_PRECHECK_SECTION, values));
  parts.push(`## 記事の種類\n${kind ? getArticleKindLabel(kind) : '（空欄）'}`);
  parts.push(formatSection(NEWS_AI_MATERIAL_SECTION, values));
  parts.push(formatSection(NEWS_AI_ANSWER_SECTION, values));
  if (kind && !isPublishedSource(values)) {
    parts.push(
      formatSection(
        { id: 'kindExtra', title: `種類ごとの追加（${getArticleKindLabel(kind)}）`, fields: getKindExtraFields(kind) },
        values,
      ),
    );
  }

  if (input.images.length > 0) {
    const imageLines = input.images.map(
      (img, i) => `■画像${i + 1}\n${img.description.trim() || '（説明なし）'}／${imageConsentText(img.consent)}`,
    );
    const thumb =
      input.thumbnailIndex !== null ? `画像${input.thumbnailIndex + 1}` : '（指定なし）';
    parts.push(`## 画像\n${imageLines.join('\n')}\n■サムネイルにしたい画像\n${thumb}`);
  } else {
    parts.push('## 画像\n（なし）');
  }

  if (options.referencePageText) {
    parts.push(`## 参考URLの中身（自動取得）\n${options.referencePageText}`);
  }
  if (options.internalPageTexts && options.internalPageTexts.length > 0) {
    parts.push(
      `## 関連する自社ページの中身（自動取得。数字や日付の食い違いの確認に使う）\n${options.internalPageTexts
        .map((p) => `### ${p.url}\n${p.text}`)
        .join('\n\n')}`,
    );
  }

  return parts.filter(Boolean).join('\n\n');
}

/** 「関連する自社ページ」から arigatosun.com の URL を取り出す（最大3件） */
export function extractInternalUrls(text: string): string[] {
  const urls = text.match(/https?:\/\/(?:www\.)?arigatosun\.com\/[^\s）)」』、。]*/g) ?? [];
  return Array.from(new Set(urls)).slice(0, 3);
}
