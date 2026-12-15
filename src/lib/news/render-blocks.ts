import { parsePairImages, type PairImage } from './image-extension';
import type { Json } from '@/types/supabase';

// 公開ページ（render.ts）と管理画面のプレビュー（render-client.ts）で共有する本文 HTML の組み立て。
// generateHTML はサーバー用とブラウザ用で import 元が違うため、呼び出し側から渡す。
//
// 画像は切り取らず、本文の幅に合わせて元の縦横比のまま全体を表示する（高さは画像なり）。
// 「画像2枚を横に並べる」ブロック（imagePair）は PC 2列・スマホ縦積み（CSS 側）。
// どちらの画像もクリックで1枚ずつ拡大できる（NewsImageLightbox が data-news-img を拾う）。

type TipTapNode = { type?: string; attrs?: Record<string, unknown>; content?: unknown };
export type GenerateHtml = (doc: { type: 'doc'; content: TipTapNode[] }) => string;

function escapeAttr(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function imgTag(img: { src: unknown; alt: unknown; width?: unknown; height?: unknown }): string {
  const dims = img.width && img.height ? ` width="${escapeAttr(img.width)}" height="${escapeAttr(img.height)}"` : '';
  return `<img src="${escapeAttr(img.src)}" alt="${escapeAttr(img.alt)}"${dims} loading="lazy" decoding="async" />`;
}

function singleFigure(node: TipTapNode): string {
  const a = node.attrs ?? {};
  const img = imgTag({ src: a.src, alt: a.alt, width: a.width, height: a.height });
  // スマホ用の画像があれば SP 幅（〜1023px）だけ差し替える
  const inner =
    typeof a.spSrc === 'string' && a.spSrc
      ? `<picture><source media="(max-width: 1023px)" srcset="${escapeAttr(a.spSrc)}" />${img}</picture>`
      : img;
  return `<figure data-news-img="single">${inner}</figure>`;
}

function pairBlock(images: PairImage[]): string {
  const items = images.map((img) => `<figure data-news-img="pair">${imgTag(img)}</figure>`).join('');
  return `<div data-news-pair>${items}</div>`;
}

/**
 * 管理画面で Enter のみで作った空行は TipTap 上は空段落 {type:'paragraph'} となり、
 * generateHTML が `<p></p>` を出力する。これは高さ 0 ＋ マージン相殺で公開ページ上は
 * 消えてしまう（＝改行が反映されない）。`<br>` を入れて 1 行ぶんの空行として残す。
 */
function preserveEmptyParagraphs(html: string): string {
  return html.replace(/<p><\/p>/g, '<p><br></p>');
}

/** 画像以外の <img>（表の中など）にも遅延ロードを付ける。既に loading 指定がある img はスキップ */
function addImageLoadingHints(html: string): string {
  return html.replace(/<img(?![^>]*\sloading=)/gi, '<img loading="lazy" decoding="async"');
}

/**
 * 保存された TipTap JSON を、表示用の HTML 文字列に変換する。
 * - 画像 / 2枚横並びは自前で組み立て、それ以外のノードは generateHTML に任せる
 * - 不正な構造（空 object など）の場合は空文字を返す
 * - 結果は dangerouslySetInnerHTML で描画する想定（admin が編集した信頼コンテンツ）
 */
export function renderNewsBlocks(content: Json, generate: GenerateHtml): string {
  if (!content || typeof content !== 'object' || Array.isArray(content)) return '';
  const doc = content as { type?: string; content?: TipTapNode[] };
  if (doc.type !== 'doc' || !Array.isArray(doc.content)) return '';

  const out: string[] = [];
  let textBuf: TipTapNode[] = [];

  const flushText = () => {
    if (textBuf.length === 0) return;
    try {
      out.push(preserveEmptyParagraphs(addImageLoadingHints(generate({ type: 'doc', content: textBuf }))));
    } catch {
      // 一部ノードのレンダリング失敗時は黙ってスキップ（全体は壊さない）。
    }
    textBuf = [];
  };

  for (const node of doc.content) {
    if (node?.type === 'image') {
      flushText();
      out.push(singleFigure(node));
    } else if (node?.type === 'imagePair') {
      flushText();
      const images = parsePairImages(node.attrs?.images);
      if (images.length > 0) out.push(pairBlock(images));
    } else {
      textBuf.push(node);
    }
  }
  flushText();

  return out.join('');
}
