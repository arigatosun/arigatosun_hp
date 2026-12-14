import { describe, expect, it } from 'vitest';
import {
  composeCardTerm,
  composeCardTitle,
  isAllowedWorkImageUrl,
  parseImageField,
  parseLinks,
  reorder,
  splitParagraphs,
} from './admin-form';

const SUPABASE = 'https://example.supabase.co';

describe('画像', () => {
  it('アップロードした画像とサイト内の画像だけ受け付ける', () => {
    expect(isAllowedWorkImageUrl(`${SUPABASE}/storage/v1/object/public/work-images/works/2026/a.png`, SUPABASE)).toBe(true);
    expect(isAllowedWorkImageUrl('/images/works/care-go/card.jpg', SUPABASE)).toBe(true);
    expect(isAllowedWorkImageUrl(`${SUPABASE}/storage/v1/object/public/news-images/a.png`, SUPABASE)).toBe(false);
    expect(isAllowedWorkImageUrl('https://evil.example.com/a.png', SUPABASE)).toBe(false);
    expect(isAllowedWorkImageUrl('/images/../secret', SUPABASE)).toBe(false);
  });

  it('空なら未設定、外部の URL なら不可', () => {
    expect(parseImageField('', SUPABASE)).toEqual({ ok: true, value: null });
    expect(parseImageField(JSON.stringify({ src: '/images/a.png', width: 10, height: 5 }), SUPABASE)).toEqual({
      ok: true,
      value: { src: '/images/a.png', width: 10, height: 5 },
    });
    expect(parseImageField(JSON.stringify({ src: 'https://x.test/a.png', width: 10, height: 5 }), SUPABASE)).toEqual({ ok: false });
  });
});

describe('リンク', () => {
  it('空の行は落とし、http(s) 以外は不可', () => {
    expect(parseLinks(JSON.stringify([{ label: '公式サイト', url: 'https://a.test' }, { label: '', url: '' }]))).toEqual({
      ok: true,
      value: [{ label: '公式サイト', url: 'https://a.test' }],
    });
    expect(parseLinks(JSON.stringify([{ label: 'x', url: 'javascript:alert(1)' }]))).toEqual({ ok: false });
  });
});

describe('一覧カード', () => {
  it('文が空ならキャッチコピーと一言から作る', () => {
    expect(composeCardTitle('', '独自の核を構築する。', 'ロゴ・VIのアーカイブ')).toBe('独自の核を構築する。| ロゴ・VIのアーカイブ');
    expect(composeCardTitle('', 'ケアGO', '介護業界特化AI SaaSの開発')).toBe('ケアGO | 介護業界特化AI SaaSの開発');
    expect(composeCardTitle('手入力', 'a', 'b')).toBe('手入力');
  });

  it('期間が空なら CREDIT の TERM から作る', () => {
    expect(
      composeCardTerm('', {
        client: '',
        roles: [],
        scope: [],
        terms: [
          { name: 'NEST BIWAKO', period: '2024.7 ~ 2024.9' },
          { name: 'NEST AMANO HASHIDATE', period: '2026.2' },
        ],
      }),
    ).toBe('NEST BIWAKO : 2024.7 ~ 2024.9 / NEST AMANO HASHIDATE : 2026.2');
  });
});

describe('その他', () => {
  it('空行で段落に分ける', () => {
    expect(splitParagraphs('一\n行目\n\n二段落\r\n\r\n\n')).toEqual(['一\n行目', '二段落']);
  });

  it('並べ替えは10刻みで振り直し、変わる行だけ返す', () => {
    const rows = [
      { id: 'a', display_order: 10 },
      { id: 'b', display_order: 20 },
      { id: 'c', display_order: 30 },
    ];
    expect(reorder(rows, 'c', -1)).toEqual([
      { id: 'c', display_order: 20 },
      { id: 'b', display_order: 30 },
    ]);
    expect(reorder(rows, 'a', -1)).toEqual([]);
    expect(reorder([{ id: 'x', display_order: 0 }, { id: 'y', display_order: 0 }], 'x', 1)).toEqual([
      { id: 'y', display_order: 10 },
      { id: 'x', display_order: 20 },
    ]);
  });
});
