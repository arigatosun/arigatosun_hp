import { describe, expect, it } from 'vitest';
import {
  applyBlockEdits,
  getTopLevelNodes,
  markdownToTiptap,
  tiptapToMarkdown,
  tiptapToNumberedBlocks,
} from './ai-markdown';

const images = [
  { url: 'https://example.supabase.co/storage/v1/object/public/news-images/news/2026/a.jpg', width: 1600, height: 900 },
];

describe('markdownToTiptap', () => {
  it('見出し・段落・区切り線・画像とキャプションを変換する', () => {
    const doc = markdownToTiptap(
      ['導入の文です。', '', '## 開催概要', '■日時', '---', '![告知画像](画像1 "セミナーの告知画像")'].join('\n'),
      images,
    );
    const nodes = getTopLevelNodes(doc);
    expect(nodes.map((n) => n.type)).toEqual(['paragraph', 'heading', 'paragraph', 'horizontalRule', 'image', 'paragraph']);
    expect(nodes[1].attrs?.level).toBe(2);
    expect(nodes[4].attrs).toMatchObject({ src: images[0].url, alt: '告知画像', width: 1600, height: 900 });
    expect(nodes[5].content?.[0].text).toBe('セミナーの告知画像');
  });

  it('1行に画像2つで「画像2枚を横に並べる」ブロックにする（キャプションは下の段落）', () => {
    const two = [images[0], { url: 'https://example.supabase.co/b.jpg', width: 800, height: 1200 }];
    const nodes = getTopLevelNodes(
      markdownToTiptap('![チラシ表](画像1 "チラシ（表）") ![チラシ裏](画像2 "チラシ（裏）")', two),
    );
    expect(nodes.map((n) => n.type)).toEqual(['imagePair', 'paragraph', 'paragraph']);
    expect(nodes[0].attrs?.images).toEqual([
      { src: two[0].url, alt: 'チラシ表', width: 1600, height: 900 },
      { src: two[1].url, alt: 'チラシ裏', width: 800, height: 1200 },
    ]);
    expect(tiptapToMarkdown(markdownToTiptap('![a](画像1) ![b](画像2)', two))).toBe(
      `![a](${two[0].url}) ![b](${two[1].url})`,
    );
  });

  it('存在しない画像番号の行は捨てる', () => {
    const nodes = getTopLevelNodes(markdownToTiptap('![x](画像3)', images));
    expect(nodes).toEqual([{ type: 'paragraph' }]);
  });

  it('URL・[表示名](URL)・メールアドレスをリンクにする', () => {
    const nodes = getTopLevelNodes(
      markdownToTiptap('■お申し込み https://oic-arkade.net/x/ と [公式](https://example.com) と info@oic-arkade.net', []),
    );
    const linked = (nodes[0].content ?? []).filter((n) => n.marks?.length);
    expect(linked.map((n) => [n.text, n.marks?.[0].attrs?.href])).toEqual([
      ['https://oic-arkade.net/x/', 'https://oic-arkade.net/x/'],
      ['公式', 'https://example.com'],
      ['info@oic-arkade.net', 'mailto:info@oic-arkade.net'],
    ]);
  });

  it('マークダウンに戻すと同じ行になる', () => {
    const md = ['導入', '## 講師', '・初心者向け', '---', '[公式](https://example.com)'].join('\n');
    expect(tiptapToMarkdown(markdownToTiptap(md, []))).toBe(md);
  });
});

describe('applyBlockEdits', () => {
  const doc = markdownToTiptap(['導入', '## 開催概要', '■日時', '【要確認：日時】', '■会場'].join('\n'), []);

  it('番号で指定したブロックだけを直し、ほかは同じノードのまま残す', () => {
    const before = getTopLevelNodes(doc);
    const { doc: next, applied, skipped } = applyBlockEdits(
      doc,
      [
        { op: 'replace', block: 4, text: '2026年12月14日（月）14:00〜17:00' },
        { op: 'insert_after', block: 5, text: 'ARKade 2F' },
      ],
      [],
    );
    expect(applied).toHaveLength(2);
    expect(skipped).toHaveLength(0);
    expect(tiptapToNumberedBlocks(next)).toBe(
      ['[1] 導入', '[2] ## 開催概要', '[3] ■日時', '[4] 2026年12月14日（月）14:00〜17:00', '[5] ■会場', '[6] ARKade 2F'].join('\n'),
    );
    const after = getTopLevelNodes(next);
    expect(after[0]).toBe(before[0]);
    expect(after[2]).toBe(before[2]);
  });

  it('先頭への挿入と削除ができる', () => {
    const { doc: next } = applyBlockEdits(
      doc,
      [
        { op: 'insert_after', block: 0, text: '新しい導入' },
        { op: 'delete', block: 1 },
      ],
      [],
    );
    expect(tiptapToMarkdown(next).split('\n').slice(0, 2)).toEqual(['新しい導入', '## 開催概要']);
  });

  it('範囲外の番号と同じブロックへの二重編集は当てない', () => {
    const { applied, skipped } = applyBlockEdits(
      doc,
      [
        { op: 'replace', block: 99, text: 'x' },
        { op: 'replace', block: 2, text: '## A' },
        { op: 'delete', block: 2 },
      ],
      [],
    );
    expect(applied).toHaveLength(1);
    expect(skipped).toHaveLength(2);
  });
});

describe('markdownToTiptap（実績の図・写真）', () => {
  it('スマホ用の画像があれば spSrc に入れる', () => {
    const doc = markdownToTiptap('![ロゴ](画像1 "＜提案書＞")', [
      { url: 'https://x/pc.png', width: 100, height: 50, spUrl: 'https://x/sp.png' },
    ]) as { content: { type: string; attrs?: Record<string, unknown> }[] };
    expect(doc.content[0].attrs?.spSrc).toBe('https://x/sp.png');
  });
});
