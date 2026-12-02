import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  extractInternalUrls,
  formatNewsAiInput,
  getStopReason,
  parseNewsAiInput,
  validateNewsAiInput,
  type NewsAiInput,
} from './ai-compose-input';

const SUPABASE_URL = 'https://example.supabase.co';
const IMAGE_URL = `${SUPABASE_URL}/storage/v1/object/public/news-images/news/2026/a.jpg`;

function makeInput(values: Record<string, string>, images: NewsAiInput['images'] = []): NewsAiInput {
  return { values, images, thumbnailIndex: null };
}

const baseValues = {
  publishedStatus: '公開されていない',
  articleKind: 'announce',
  publishConfirmation: '済',
};

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', SUPABASE_URL);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('getStopReason', () => {
  it('相手先の掲載確認が「未」なら止める', () => {
    expect(getStopReason({ ...baseValues, publishConfirmation: '未' })).toMatch('掲載の確認');
  });

  it('他社の記事で転載の許可が「未」なら止める', () => {
    expect(
      getStopReason({ ...baseValues, publishedStatus: '他社・団体の記事やプレスリリース', reprintPermission: '未' }),
    ).toMatch('転載の許可');
  });

  it('弊社のプレスリリースなら転載の許可は見ない', () => {
    expect(
      getStopReason({ ...baseValues, publishedStatus: '弊社が配信したプレスリリース', reprintPermission: '未' }),
    ).toBeNull();
  });
});

describe('validateNewsAiInput', () => {
  it('記事の種類が無ければエラー', () => {
    expect(validateNewsAiInput(makeInput({ ...baseValues, articleKind: '', material: 'x' }))).toMatch('記事の種類');
  });

  it('内容が何も無ければエラー、種類ごとの追加だけでも通る', () => {
    expect(validateNewsAiInput(makeInput(baseValues))).toMatch('材料');
    expect(validateNewsAiInput(makeInput({ ...baseValues, 'announce.overview': 'AI活用セミナー' }))).toBeNull();
  });

  it('転載では元の記事の本文が必須', () => {
    const values = { ...baseValues, publishedStatus: '弊社が配信したプレスリリース' };
    expect(validateNewsAiInput(makeInput(values))).toMatch('元の記事の本文');
    expect(validateNewsAiInput(makeInput({ ...values, sourceBody: '本文' }))).toBeNull();
  });
});

describe('parseNewsAiInput', () => {
  it('自プロジェクトの画像だけを残し、サムネイルの番号を検証する', () => {
    const parsed = parseNewsAiInput({
      values: { material: 'x', bad: 1 },
      images: [
        { url: IMAGE_URL, width: 100, height: 50, description: '告知画像', consent: '済' },
        { url: 'https://evil.example.com/a.jpg', description: '外部', consent: '済' },
      ],
      thumbnailIndex: 1,
    });
    expect(parsed?.values).toEqual({ material: 'x' });
    expect(parsed?.images).toHaveLength(1);
    expect(parsed?.thumbnailIndex).toBeNull();
  });
});

describe('formatNewsAiInput', () => {
  it('選んだ種類の追加だけを出し、転載では答えの大半を省く', () => {
    const text = formatNewsAiInput(
      makeInput({ ...baseValues, 'announce.overview': 'AI活用セミナー', 'report.overview': '出ない' }, [
        { url: IMAGE_URL, width: null, height: null, description: '告知画像', consent: '人は写っていない' },
      ]),
    );
    expect(text).toContain('■開催概要（イベント名、日時、会場と住所、対象、定員、参加費、主催）\nAI活用セミナー');
    expect(text).not.toContain('出ない');
    expect(text).toContain('■画像1\n告知画像／人は写っていない');

    const reprint = formatNewsAiInput(
      makeInput({ ...baseValues, publishedStatus: '弊社が配信したプレスリリース', sourceBody: '本文' }),
    );
    expect(reprint).toContain('■元の記事の本文\n本文');
    expect(reprint).not.toContain('一言でいうと何があったか');
    expect(reprint).toContain('■相手先の掲載確認');
  });
});

describe('extractInternalUrls', () => {
  it('arigatosun.com の URL だけを3件まで取り出す', () => {
    expect(
      extractInternalUrls('実績 https://www.arigatosun.com/works/carego、外部 https://example.com、https://arigatosun.com/news/2026/a'),
    ).toEqual(['https://www.arigatosun.com/works/carego', 'https://arigatosun.com/news/2026/a']);
  });
});
