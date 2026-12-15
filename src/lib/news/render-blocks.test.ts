import { describe, expect, it } from 'vitest';
import { renderNewsBlocks } from './render-blocks';
import type { Json } from '@/types/supabase';

const generate = (doc: { content: { type?: string }[] }) => doc.content.map((n) => `<${n.type}/>`).join('');

describe('renderNewsBlocks', () => {
  it('画像は切り取りの区別なく1枚ずつ figure にし、2枚横並びはまとめて1ブロックにする', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph' },
        { type: 'image', attrs: { src: 'https://x/a.jpg', alt: 'a', width: 800, height: 1200 } },
        {
          type: 'imagePair',
          attrs: {
            images: [
              { src: 'https://x/b.jpg', alt: 'b"', width: 600, height: 900 },
              { src: 'https://x/c.jpg', alt: 'c', width: null, height: null },
            ],
          },
        },
        { type: 'heading' },
      ],
    } as unknown as Json;
    expect(renderNewsBlocks(doc, generate)).toBe(
      '<paragraph/>' +
        '<figure data-news-img="single"><img src="https://x/a.jpg" alt="a" width="800" height="1200" loading="lazy" decoding="async" /></figure>' +
        '<div data-news-pair>' +
        '<figure data-news-img="pair"><img src="https://x/b.jpg" alt="b&quot;" width="600" height="900" loading="lazy" decoding="async" /></figure>' +
        '<figure data-news-img="pair"><img src="https://x/c.jpg" alt="c" loading="lazy" decoding="async" /></figure>' +
        '</div>' +
        '<heading/>',
    );
  });

  it('スマホ用の画像があれば <picture> で SP 幅だけ差し替える', () => {
    const doc = {
      type: 'doc',
      content: [{ type: 'image', attrs: { src: 'https://x/pc.jpg', alt: 'a', width: 800, height: 400, spSrc: 'https://x/sp.jpg' } }],
    } as unknown as Json;
    expect(renderNewsBlocks(doc, generate)).toBe(
      '<figure data-news-img="single"><picture><source media="(max-width: 1023px)" srcset="https://x/sp.jpg" />' +
        '<img src="https://x/pc.jpg" alt="a" width="800" height="400" loading="lazy" decoding="async" /></picture></figure>',
    );
  });

  it('doc 以外は空文字', () => {
    expect(renderNewsBlocks({} as Json, generate)).toBe('');
  });
});
