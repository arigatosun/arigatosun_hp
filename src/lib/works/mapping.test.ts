import { describe, expect, it } from 'vitest';
import { pickRelatedWorks, rowToDetail, rowToWorkItem, type WorkRow } from './mapping';
import type { Json } from '@/types/supabase';

function row(slug: string, kind: string, order: number, extra: Partial<WorkRow> = {}): WorkRow {
  return {
    id: `id-${slug}`,
    slug,
    kind,
    display_order: order,
    categories: ['DESIGN / BRANDING'],
    client_name: `client-${slug}`,
    card: { title: `title-${slug}`, details: [], term: '', image: { src: `/${slug}.png`, width: 920, height: 520 } },
    legacy_layout: null,
    related_work_ids: [],
    ...extra,
  };
}

describe('rowToWorkItem', () => {
  it('card 列を WorkItem に展開する（任意のフラグは持っているときだけ付ける）', () => {
    const item = rowToWorkItem(
      row('mente', 'both', 20, {
        categories: ['AI / DEVELOPMENT', 'DESIGN / BRANDING'],
        card: {
          title: 'a | b\nc',
          details: [{ label: 'D / B：', value: 'ロゴ' }, { label: 1 }],
          term: '2025.12 ~ 2026.4',
          image: { src: '/m.png', width: 920, height: 520, position: 'left' },
          breakAfterPipeAtMax: true,
        } as unknown as Json,
      }),
    );
    expect(item).toEqual({
      id: 'mente',
      client: 'client-mente',
      title: 'a | b\nc',
      details: [{ label: 'D / B：', value: 'ロゴ' }],
      categories: ['AI / DEVELOPMENT', 'DESIGN / BRANDING'],
      term: '2025.12 ~ 2026.4',
      image: '/m.png',
      imageWidth: 920,
      imageHeight: 520,
      breakAfterPipeAtMax: true,
      imagePosition: 'left',
    });
  });
});

describe('rowToDetail', () => {
  it('専用レイアウト（detail）はそのまま返す', () => {
    const blocks = [{ type: 'divider', gap: 40 }];
    const detail = rowToDetail(row('nest', 'design', 40, { legacy_layout: { pattern: 'detail', hero: { photos: [] }, blocks } }), []);
    expect(detail).toEqual({ slug: 'nest', pattern: 'detail', hero: { photos: [] }, blocks });
  });

  it('ロゴアーカイブは一覧の行をエントリにする', () => {
    const detail = rowToDetail(row('logo-archive', 'design', 30, { legacy_layout: { pattern: 'archive', lead: { heading: 'h', body: ['b'] } } }), [
      { heading: '■A', body: ['x'], credit: ['<CREDIT>'], images: ['/a.png'], extended: false, card_aspect: '390 / 242' },
      { heading: '■B', body: [], credit: [], images: [], extended: true, card_aspect: null },
    ]);
    expect(detail).toEqual({
      slug: 'logo-archive',
      pattern: 'archive',
      lead: { heading: 'h', body: ['b'] },
      entries: [
        { heading: '■A', body: ['x'], credit: ['<CREDIT>'], images: ['/a.png'], cardAspect: '390 / 242' },
        { heading: '■B', body: [], credit: [], images: [], extended: true },
      ],
    });
  });

  it('専用レイアウトがない実績は undefined', () => {
    expect(rowToDetail(row('new', 'design', 50), [])).toBeUndefined();
  });
});

describe('pickRelatedWorks', () => {
  const all = [
    row('care-go', 'development', 10),
    row('mente', 'both', 20),
    row('logo-archive', 'design', 30),
    row('nest', 'design', 40),
    row('choritz', 'design', 50),
  ];

  it('同じ形 → 開発＋デザイン → それ以外の順に、一覧の並び順で3件', () => {
    expect(pickRelatedWorks(all[4], all).map((w) => w.id)).toEqual(['logo-archive', 'nest', 'mente']);
    expect(pickRelatedWorks(all[0], all).map((w) => w.id)).toEqual(['mente', 'logo-archive', 'nest']);
    expect(pickRelatedWorks(all[1], all).map((w) => w.id)).toEqual(['care-go', 'logo-archive', 'nest']);
  });

  it('管理画面で選んだ実績を先に出し、足りない分を自動で埋める', () => {
    const current = { ...all[0], related_work_ids: ['id-choritz', 'id-missing'] };
    expect(pickRelatedWorks(current, all).map((w) => w.id)).toEqual(['choritz', 'mente', 'logo-archive']);
  });
});
