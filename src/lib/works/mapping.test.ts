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
    catchcopy: null,
    summary: null,
    hero: null,
    body: null,
    credit: null,
    links: [],
    interview_slug: null,
    description: null,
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
      { heading: '■A', body: ['x'], credit: ['<CREDIT>'], images: ['/a.png'], extended: false, card_aspect: '390 / 242', credit_data: null },
      { heading: '■B', body: [], credit: [], images: [], extended: true, card_aspect: null, credit_data: null },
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

describe('管理画面で編集した内容', () => {
  const credit = {
    client: 'NEST',
    roles: [{ role: 'PROJECT MANAGEMENT', members: ['RYO YOSHIKAWA'] }],
    scope: ['LOGO', 'VI'],
    terms: [{ name: '', period: '2024.7 ~ 2024.9' }],
  };

  it('専用レイアウトの実績は CREDIT 欄だけ差し替わる', () => {
    const blocks = [
      { type: 'divider', gap: 10 },
      { type: 'creditList', gap: 180, groups: [{ label: 'CREDIT', lines: ['old'] }] },
    ] as unknown as Json;
    const detail = rowToDetail(
      row('nest', 'design', 40, { legacy_layout: { pattern: 'detail', hero: { photos: [] }, blocks }, credit }),
      [],
    );
    expect(detail?.pattern === 'detail' && detail.blocks[0]).toEqual({ type: 'divider', gap: 10 });
    expect(detail?.pattern === 'detail' && detail.blocks[1]).toEqual({
      type: 'creditList',
      gap: 180,
      groups: [
        { label: 'CREDIT', lines: ['CLIENT : NEST', 'PROJECT MANAGEMENT : RYO YOSHIKAWA'] },
        { label: 'SCOPE', lines: ['LOGO / VI'] },
        { label: 'TERM', lines: ['2024.7 ~ 2024.9'] },
      ],
    });
  });

  it('ロゴアーカイブは CREDIT を編集した1件だけ表示行を作り直す', () => {
    const detail = rowToDetail(row('logo-archive', 'design', 30, { legacy_layout: { pattern: 'archive', lead: {} } }), [
      { heading: '■A', body: [], credit: ['<CREDIT> old'], images: [], extended: false, card_aspect: null, credit_data: credit },
      { heading: '■B', body: [], credit: ['<CREDIT> keep'], images: [], extended: false, card_aspect: null, credit_data: null },
    ]);
    expect(detail?.pattern === 'archive' && detail.entries.map((e) => e.credit)).toEqual([
      ['<CREDIT>', 'CLIENT : NEST | PROJECT MANAGEMENT : RYO YOSHIKAWA', '<SCOPE> LOGO / VI', '<TERM> 2024.7 ~ 2024.9'],
      ['<CREDIT> keep'],
    ]);
  });

  it('専用レイアウトのない実績は汎用レイアウトになり、メイン画像は元の縦横比の枠に入る', () => {
    const detail = rowToDetail(
      row('new-work', 'development', 60, {
        catchcopy: 'キャッチ',
        summary: '一言',
        hero: { pc: { src: '/pc.png', width: 2400, height: 1200 }, sp: null },
        body: { type: 'doc', content: [] },
        credit,
        links: [{ label: '公式サイト', url: 'https://example.com' }, { label: 'x' }],
        interview_slug: 'ykt-innovation',
      }),
      [],
    );
    expect(detail).toMatchObject({
      pattern: 'generic',
      catchcopy: 'キャッチ',
      summary: '一言',
      interviewSlug: 'ykt-innovation',
      links: [{ label: '公式サイト', url: 'https://example.com' }],
      hero: {
        width: 1920,
        height: 960,
        spHeight: 195,
        photos: [{ src: '/pc.png', width: 1920, height: 960 }],
        spPhotos: [{ src: '/pc.png', width: 390, height: 195 }],
      },
    });
    expect(detail?.pattern === 'generic' && detail.creditGroups).toHaveLength(3);
  });
});
