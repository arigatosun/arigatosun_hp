import { generateHTML } from '@tiptap/html/server';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table';
import { NewsImage, NewsImagePair } from './image-extension';
import { renderNewsBlocks } from './render-blocks';
import type { Json } from '@/types/supabase';

// 編集側 (RichEditor) と同じ extensions セットを渡す必要がある。
// 差異があるとノードがレンダリングされない。
const EXTENSIONS = [
  // StarterKit v3 は Link を内包するため、明示的に追加する Link と重複しないよう無効化。
  StarterKit.configure({ link: false }),
  Link.configure({ openOnClick: false, autolink: true }),
  NewsImage,
  NewsImagePair,
  Table.configure({ resizable: false }),
  TableRow,
  TableCell,
  TableHeader,
];

type DocNode = Parameters<typeof generateHTML>[0];

/**
 * 管理画面で保存された TipTap JSON を、公開ページ表示用の HTML 文字列に変換する。
 * 画像の扱いは render-blocks.ts を参照（切り取らず全体表示・2枚横並び）。
 */
export function renderNewsContentToHtml(content: Json): string {
  return renderNewsBlocks(content, (doc) => generateHTML(doc as DocNode, EXTENSIONS));
}
