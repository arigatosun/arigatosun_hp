import { describe, expect, it } from 'vitest';
import {
  formatWorkAiInput,
  getStopReason,
  getVisibleSections,
  parseWorkAiInput,
  validateWorkAiInput,
  wantsArchive,
} from './ai-compose-input';

const SUPABASE = 'https://example.supabase.co';
const IMG = `${SUPABASE}/storage/v1/object/public/work-images/works/a.png`;

describe('works ai-compose-input', () => {
  it('掲載許可が「未」なら止める', () => {
    expect(getStopReason({ permission: '未' })).toMatch('掲載許可');
    expect(getStopReason({ permission: '取った' })).toBeNull();
  });

  it('形ごとに出す質問を切り替える（開発＋デザインは両方、ロゴアーカイブは共通の項目なし）', () => {
    const ids = (values: Record<string, string>) => {
      const { head, tail } = getVisibleSections(values);
      return [...head, ...tail].map((s) => s.id);
    };
    expect(ids({ kind: 'development' })).toEqual(['common', 'commonTail', 'development']);
    expect(ids({ kind: 'both' })).toEqual(['common', 'commonTail', 'development', 'design']);
    expect(ids({ kind: 'design', alsoArchive: '載せる' })).toEqual(['common', 'commonTail', 'design', 'archive']);
    expect(ids({ kind: 'archive' })).toEqual(['archive']);
    expect(wantsArchive({ kind: 'design', alsoArchive: '載せる' })).toBe(true);
    expect(wantsArchive({ kind: 'design', alsoArchive: '載せない' })).toBe(false);
  });

  it('外部の画像や画像のない図は捨て、インタビューは一覧にあるものだけ残す', () => {
    const input = parseWorkAiInput(
      {
        values: { kind: 'design', interviewSlug: 'no-such-interview' },
        hero: { pc: { src: 'https://evil.example.com/x.png', width: 10, height: 10 } },
        figures: [
          { pc: { src: IMG, width: 100, height: 50 }, story: 'ロゴ', caption: '＜提案書＞' },
          { pc: null, sp: null, story: '画像なし', caption: '' },
        ],
        logos: [IMG, 'https://evil.example.com/y.png'],
      },
      SUPABASE,
    );
    expect(input?.hero.pc).toBeNull();
    expect(input?.figures).toHaveLength(1);
    expect(input?.logos).toEqual([IMG]);
    expect(input?.values.interviewSlug).toBeUndefined();
  });

  it('入力の最低限のチェック', () => {
    const base = parseWorkAiInput({ values: { kind: 'design', permission: '取った' } }, SUPABASE)!;
    expect(validateWorkAiInput(base)).toMatch('クライアント名');
    const archive = parseWorkAiInput({ values: { kind: 'archive', permission: '取った' } }, SUPABASE)!;
    expect(validateWorkAiInput(archive)).toMatch('業種と名前');
  });

  it('AI に渡す入力は、見えている欄だけ・CREDIT と図の番号付きで組み立てる', () => {
    const input = parseWorkAiInput(
      {
        values: { kind: 'design', permission: '取った', clientName: '頂立輸入代行会社', catchcopyByAi: 'AIに案を出してもらう' },
        credit: { client: 'CHORITZ', roles: [{ role: 'BRANDING / DESIGN', members: ['YUGO NISHIMOTO'] }], scope: ['LOGO'], terms: [{ name: '', period: '2025.12 ~ 2026.4' }] },
        figures: [{ pc: { src: IMG, width: 100, height: 50 }, story: 'ロゴ', caption: '＜提案書＞' }],
      },
      SUPABASE,
    )!;
    const text = formatWorkAiInput(input);
    expect(text).toContain('デザイン・ブランディング');
    expect(text).toContain('CLIENT : CHORITZ');
    expect(text).toContain('■画像1');
    expect(text).toContain('## キャッチコピー\nAIに案を出してもらう');
    expect(text).not.toContain('■キャッチコピー');
    expect(text).not.toContain('最初に何を頼まれたか');
  });
});
