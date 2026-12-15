import { Node, mergeAttributes } from '@tiptap/core';
import Image from '@tiptap/extension-image';

/**
 * ニュース本文の画像ノード拡張。
 * 標準の Image に width / height 属性を追加し、挿入時に取得した画像の
 * 実寸（naturalWidth / naturalHeight）を保持する。
 *
 * 公開側レンダリング（src/lib/news/render-blocks.ts）は画像を切り取らず、
 * 本文の幅に合わせて元の縦横比のまま表示する（width / height は CLS 防止用）。
 * 編集側（RichEditor）と公開側で同じ拡張を使うことで、属性の保存・復元の
 * 整合を取る。
 */
export const NewsImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => el.getAttribute('width'),
        renderHTML: (attrs) => (attrs.width ? { width: attrs.width } : {}),
      },
      height: {
        default: null,
        parseHTML: (el) => el.getAttribute('height'),
        renderHTML: (attrs) => (attrs.height ? { height: attrs.height } : {}),
      },
      // スマホ用の画像（実績の「AIで作成」で PC 用とスマホ用を分けて登録したとき）。公開側で <picture> にする
      spSrc: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-sp-src'),
        renderHTML: (attrs) => (attrs.spSrc ? { 'data-sp-src': attrs.spSrc } : {}),
      },
    };
  },
});

export interface PairImage {
  src: string;
  alt: string;
  width: number | null;
  height: number | null;
}

function toPositiveNumber(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** imagePair ノードの images 属性を読み取る（不正な要素は捨てる） */
export function parsePairImages(raw: unknown): PairImage[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const o = item as Record<string, unknown>;
    if (typeof o.src !== 'string' || !o.src) return [];
    return [
      {
        src: o.src,
        alt: typeof o.alt === 'string' ? o.alt : '',
        width: toPositiveNumber(o.width),
        height: toPositiveNumber(o.height),
      },
    ];
  });
}

/**
 * 「画像2枚を横に並べる」ブロック。PC は2列、スマホは縦に積む（公開側 CSS）。
 * 2枚を1つの atom ノードとして持ち、エディタ上でも1ブロックとして移動・削除できる。
 */
export const NewsImagePair = Node.create({
  name: 'imagePair',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      images: {
        default: [],
        parseHTML: (el) =>
          Array.from(el.querySelectorAll('img'))
            .slice(0, 2)
            .map((img) => ({
              src: img.getAttribute('src') ?? '',
              alt: img.getAttribute('alt') ?? '',
              width: toPositiveNumber(img.getAttribute('width')),
              height: toPositiveNumber(img.getAttribute('height')),
            })),
        // 子要素として描画するので属性には出さない
        renderHTML: () => ({}),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-news-pair]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const figures = parsePairImages(node.attrs.images).map((img) => [
      'figure',
      { 'data-news-img': 'pair' },
      [
        'img',
        {
          src: img.src,
          alt: img.alt,
          ...(img.width && img.height ? { width: img.width, height: img.height } : {}),
        },
      ],
    ]);
    return ['div', mergeAttributes(HTMLAttributes, { 'data-news-pair': '' }), ...figures] as unknown as [
      string,
      Record<string, unknown>,
    ];
  },
});
