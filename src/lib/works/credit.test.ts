import { describe, expect, it } from 'vitest';
import {
  archiveLinesToCredit,
  creditToArchiveLines,
  creditToGroups,
  groupsToCredit,
  parseWorkCredit,
  sameCredit,
  type CreditGroup,
} from './credit';

const MENTE_GROUPS: CreditGroup[] = [
  {
    label: 'CREDIT',
    lines: [
      'CLIENT : Men’te',
      'PROJECT MANAGEMENT : RYO YOSHIKAWA',
      'BRANDING / DESIGN : YUGO NISHIMOTO',
      'DEVELOPMENT : KOUSHI TSUCHIGA',
    ],
  },
  { label: 'SCOPE', lines: ['REQUIREMENTS / UI/UX / APP / LOGO / VI / RELEASE / IMPROVEMENT'] },
  { label: 'TERM', lines: ['2025.12 ~ 2026.4'] },
];

describe('詳細ページの CREDIT 欄', () => {
  it('表示行から読み取って、同じ表示行に戻せる', () => {
    const credit = groupsToCredit(MENTE_GROUPS);
    expect(credit.client).toBe('Men’te');
    expect(credit.roles[1]).toEqual({ role: 'BRANDING / DESIGN', members: ['YUGO NISHIMOTO'] });
    expect(credit.scope).toContain('UI/UX');
    expect(creditToGroups(credit)).toEqual(MENTE_GROUPS);
  });

  it('名前付きの TERM と複数メンバーを読める', () => {
    const credit = groupsToCredit([
      { label: 'CREDIT', lines: ['PHOTOGRAPHY : HYOUGA HIROMORI , AIRU MATSUO'] },
      { label: 'TERM', lines: ['NEST BIWAKO : 2024.7 ~ 2024.9', 'NEST AMANO HASHIDATE : 2026.2'] },
    ]);
    expect(credit.roles[0].members).toEqual(['HYOUGA HIROMORI', 'AIRU MATSUO']);
    expect(credit.terms).toEqual([
      { name: 'NEST BIWAKO', period: '2024.7 ~ 2024.9' },
      { name: 'NEST AMANO HASHIDATE', period: '2026.2' },
    ]);
    expect(creditToGroups(credit)[0].lines[0]).toBe('PHOTOGRAPHY : HYOUGA HIROMORI / AIRU MATSUO');
  });
});

describe('ロゴアーカイブの CREDIT 行', () => {
  const lines = [
    '<CREDIT>',
    'CLIENT : IMANISHI GOLF CLUB | PROJECT MANAGEMENT : RYO YOSHIKAWA |  DESIGN DIRECTION / DESIGN : YUGO NISHIMOTO',
    '<SCOPE> LOGO / VI',
    '<TERM> 2025.5 ~ 2025.8',
  ];

  it('表示行から読み取れる', () => {
    expect(archiveLinesToCredit(lines)).toEqual({
      client: 'IMANISHI GOLF CLUB',
      roles: [
        { role: 'PROJECT MANAGEMENT', members: ['RYO YOSHIKAWA'] },
        { role: 'DESIGN DIRECTION / DESIGN', members: ['YUGO NISHIMOTO'] },
      ],
      scope: ['LOGO', 'VI'],
      terms: [{ name: '', period: '2025.5 ~ 2025.8' }],
    });
  });

  it('1行目に CLIENT が続く形と名前付き TERM も読める', () => {
    const credit = archiveLinesToCredit([
      '<CREDIT> CLIENT : NEST | PROJECT MANAGEMENT : RYO YOSHIKAWA',
      '<SCOPE> LOGO / VI',
      '<TERM> NEST BIWAKO : 2024.7 ~ 2024.9 | NEST AMANO HASHIDATE : 2026.2',
    ]);
    expect(credit.client).toBe('NEST');
    expect(credit.terms).toHaveLength(2);
    expect(creditToArchiveLines(credit)).toEqual([
      '<CREDIT>',
      'CLIENT : NEST | PROJECT MANAGEMENT : RYO YOSHIKAWA',
      '<SCOPE> LOGO / VI',
      '<TERM> NEST BIWAKO : 2024.7 ~ 2024.9 | NEST AMANO HASHIDATE : 2026.2',
    ]);
  });
});

describe('DB の値', () => {
  it('形の違う値は未設定として扱い、空の行は落とす', () => {
    expect(parseWorkCredit(null)).toBeNull();
    expect(parseWorkCredit([])).toBeNull();
    const credit = parseWorkCredit({
      client: ' A ',
      roles: [{ role: '', members: [] }, { role: 'DEVELOPMENT', members: ['X', ''] }],
      scope: ['WEB', ''],
      terms: [{ name: '', period: '' }],
    });
    expect(credit).toEqual({
      client: 'A',
      roles: [{ role: 'DEVELOPMENT', members: ['X'] }],
      scope: ['WEB'],
      terms: [],
    });
    expect(sameCredit(credit!, { client: 'A', roles: [{ role: 'DEVELOPMENT', members: ['X'] }], scope: ['WEB'], terms: [] })).toBe(true);
  });
});
