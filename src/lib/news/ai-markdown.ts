import type { Json } from '@/types/supabase';

// AI が書く本文（簡易マークダウン）と TipTap JSON の相互変換。
// サイトのニュース本文は「1行 = 1段落」の書き方（箇条書きも「・」で始まる段落）なので、
// 次の記法だけを扱い、それ以外の行はすべて段落にする。
//   ## 見出し / ### 小見出し / --- 区切り線
//   ![代替テキスト](画像1 "キャプション")  … 担当者がアップロードした画像（キャプションは画像の下の段落）
//   ![…](画像1 "…") ![…](画像2 "…")      … 1行に2つ並べると「画像2枚を横に並べる」ブロック
//   [表示名](https://...)、裸の URL、メールアドレス … リンク

export interface MarkdownImage {
  url: string;
  width: number | null;
  height: number | null;
  /** スマホ用の画像（実績の図・写真） */
  spUrl?: string | null;
}

type Mark = { type: string; attrs?: Record<string, unknown> };

export type TiptapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  text?: string;
  marks?: Mark[];
};

const IMAGE_TOKEN = String.raw`!\[([^\]]*)\]\(\s*(?:画像|image-?)(\d+)\s*(?:"([^"]*)")?\s*\)`;
const IMAGE_LINE = new RegExp(`^${IMAGE_TOKEN}$`, 'i');
const IMAGE_PAIR_LINE = new RegExp(`^${IMAGE_TOKEN}\\s*${IMAGE_TOKEN}$`, 'i');
const INLINE_TOKEN =
  /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)|(https?:\/\/[^\s<>「」（）()、。]+)|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

function linkMark(href: string): Mark {
  return { type: 'link', attrs: { href, target: '_blank', rel: 'noopener noreferrer nofollow' } };
}

/** 1行のテキストを、リンク付きのテキストノード列にする */
export function inlineNodes(line: string): TiptapNode[] {
  const nodes: TiptapNode[] = [];
  let last = 0;
  for (const m of line.matchAll(INLINE_TOKEN)) {
    const index = m.index ?? 0;
    if (index > last) nodes.push({ type: 'text', text: line.slice(last, index) });
    if (m[1] && m[2]) {
      nodes.push({ type: 'text', text: m[1], marks: [linkMark(m[2])] });
    } else if (m[3]) {
      nodes.push({ type: 'text', text: m[3], marks: [linkMark(m[3])] });
    } else if (m[4]) {
      nodes.push({ type: 'text', text: m[4], marks: [linkMark(`mailto:${m[4]}`)] });
    }
    last = index + m[0].length;
  }
  if (last < line.length) nodes.push({ type: 'text', text: line.slice(last) });
  return nodes.filter((n) => n.text);
}

function paragraphNode(text: string): TiptapNode {
  const content = inlineNodes(text);
  return content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' };
}

/** マークダウンの行の並びを TipTap のノード列にする */
export function markdownToNodes(markdown: string, images: MarkdownImage[]): TiptapNode[] {
  const nodes: TiptapNode[] = [];
  for (const rawLine of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length === 3 ? 3 : 2;
      nodes.push({ type: 'heading', attrs: { level }, content: inlineNodes(heading[2].trim()) });
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      nodes.push({ type: 'horizontalRule' });
      continue;
    }

    const pair = line.match(IMAGE_PAIR_LINE);
    if (pair) {
      const picked = [
        { img: images[Number(pair[2]) - 1], alt: pair[1], caption: pair[3] },
        { img: images[Number(pair[5]) - 1], alt: pair[4], caption: pair[6] },
      ].filter((p) => p.img);
      if (picked.length === 2) {
        nodes.push({
          type: 'imagePair',
          attrs: {
            images: picked.map((p) => ({ src: p.img.url, alt: p.alt.trim(), width: p.img.width, height: p.img.height })),
          },
        });
      } else {
        // 片方の番号が不正なら、残った1枚を通常の画像として入れる
        picked.forEach((p) =>
          nodes.push({
            type: 'image',
            attrs: { src: p.img.url, alt: p.alt.trim(), title: null, width: p.img.width, height: p.img.height },
          }),
        );
      }
      for (const p of picked) if (p.caption?.trim()) nodes.push(paragraphNode(p.caption.trim()));
      continue;
    }

    const image = line.match(IMAGE_LINE);
    if (image) {
      const img = images[Number(image[2]) - 1];
      if (img) {
        nodes.push({
          type: 'image',
          attrs: {
            src: img.url,
            alt: image[1].trim(),
            title: null,
            width: img.width,
            height: img.height,
            ...(img.spUrl ? { spSrc: img.spUrl } : {}),
          },
        });
        if (image[3]?.trim()) nodes.push(paragraphNode(image[3].trim()));
      }
      continue;
    }

    nodes.push(paragraphNode(line));
  }
  return nodes;
}

export function markdownToTiptap(markdown: string, images: MarkdownImage[]): Json {
  const nodes = markdownToNodes(markdown, images);
  return { type: 'doc', content: nodes.length > 0 ? nodes : [{ type: 'paragraph' }] } as unknown as Json;
}

function inlineToMarkdown(nodes: TiptapNode[] | undefined): string {
  return (nodes ?? [])
    .map((n) => {
      if (n.type === 'hardBreak') return ' ';
      const text = n.text ?? inlineToMarkdown(n.content);
      const link = n.marks?.find((m) => m.type === 'link');
      const href = typeof link?.attrs?.href === 'string' ? link.attrs.href : null;
      if (!href || href === text || href === `mailto:${text}`) return text;
      return `[${text}](${href})`;
    })
    .join('');
}

/** トップレベルの1ノードを、AI に見せる1ブロック分のテキストにする */
export function nodeToMarkdown(node: TiptapNode): string {
  switch (node.type) {
    case 'heading':
      return `${node.attrs?.level === 3 ? '###' : '##'} ${inlineToMarkdown(node.content)}`;
    case 'paragraph':
      return inlineToMarkdown(node.content);
    case 'horizontalRule':
      return '---';
    case 'image':
      return `![${String(node.attrs?.alt ?? '')}](${String(node.attrs?.src ?? '')})`;
    case 'imagePair':
      return (Array.isArray(node.attrs?.images) ? (node.attrs.images as Record<string, unknown>[]) : [])
        .map((img) => `![${String(img.alt ?? '')}](${String(img.src ?? '')})`)
        .join(' ');
    case 'bulletList':
    case 'orderedList':
      return (node.content ?? [])
        .map((item, i) => `${node.type === 'bulletList' ? '-' : `${i + 1}.`} ${(item.content ?? []).map(nodeToMarkdown).join(' ')}`)
        .join('\n');
    case 'blockquote':
      return (node.content ?? []).map((c) => `> ${nodeToMarkdown(c)}`).join('\n');
    case 'table':
      return '（表）';
    default:
      return inlineToMarkdown(node.content);
  }
}

export function getTopLevelNodes(doc: Json): TiptapNode[] {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return [];
  const d = doc as { type?: string; content?: TiptapNode[] };
  return d.type === 'doc' && Array.isArray(d.content) ? d.content : [];
}

export function tiptapToMarkdown(doc: Json): string {
  return getTopLevelNodes(doc)
    .map(nodeToMarkdown)
    .filter((line) => line !== '')
    .join('\n');
}

/** 部分修正用：ブロックに番号を振ったテキスト（例: [3] ■日時） */
export function tiptapToNumberedBlocks(doc: Json): string {
  return getTopLevelNodes(doc)
    .map((node, i) => `[${i + 1}] ${nodeToMarkdown(node) || '（空行）'}`)
    .join('\n');
}

export type BlockEdit =
  | { op: 'replace'; block: number; text: string }
  | { op: 'insert_after'; block: number; text: string }
  | { op: 'delete'; block: number };

export interface ApplyBlockEditsResult {
  doc: Json;
  applied: BlockEdit[];
  skipped: BlockEdit[];
}

/**
 * 番号付きブロックへの編集を TipTap doc に当てる。
 * 番号は「編集前」の番号。触らないブロックはノードをそのまま残す（太字・リンク・表などを壊さない）。
 * insert_after の block=0 は先頭への挿入。
 */
export function applyBlockEdits(doc: Json, edits: BlockEdit[], images: MarkdownImage[]): ApplyBlockEditsResult {
  const original = getTopLevelNodes(doc);
  const replaced = new Map<number, TiptapNode[]>();
  const inserted = new Map<number, TiptapNode[]>();
  const applied: BlockEdit[] = [];
  const skipped: BlockEdit[] = [];

  for (const edit of edits) {
    const valid =
      Number.isInteger(edit.block) &&
      edit.block >= (edit.op === 'insert_after' ? 0 : 1) &&
      edit.block <= original.length &&
      (edit.op === 'insert_after' || !replaced.has(edit.block));
    if (!valid) {
      skipped.push(edit);
      continue;
    }
    if (edit.op === 'delete') {
      replaced.set(edit.block, []);
    } else {
      const nodes = markdownToNodes(edit.text, images);
      if (edit.op === 'replace') {
        replaced.set(edit.block, nodes);
      } else {
        inserted.set(edit.block, [...(inserted.get(edit.block) ?? []), ...nodes]);
      }
    }
    applied.push(edit);
  }

  const result: TiptapNode[] = [...(inserted.get(0) ?? [])];
  original.forEach((node, i) => {
    const no = i + 1;
    result.push(...(replaced.get(no) ?? [node]));
    result.push(...(inserted.get(no) ?? []));
  });

  return {
    doc: { type: 'doc', content: result.length > 0 ? result : [{ type: 'paragraph' }] } as unknown as Json,
    applied,
    skipped,
  };
}

/** AI が出した edits（ツールの入力）を読み取る。形が違うものは捨てる */
export function parseBlockEdits(raw: unknown): BlockEdit[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item): BlockEdit[] => {
    if (!item || typeof item !== 'object') return [];
    const e = item as Record<string, unknown>;
    const block = Number(e.block);
    const text = typeof e.text === 'string' ? e.text : '';
    if (e.op === 'delete') return [{ op: 'delete', block }];
    if ((e.op === 'replace' || e.op === 'insert_after') && text.trim()) return [{ op: e.op, block, text }];
    return [];
  });
}
