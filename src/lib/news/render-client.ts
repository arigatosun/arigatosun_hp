import { generateHTML } from '@tiptap/html';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table';
import { NewsImage, NewsImagePair } from './image-extension';
import { renderNewsBlocks } from './render-blocks';
import type { Json } from '@/types/supabase';

const EXTENSIONS = [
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

/** 管理画面のライブプレビュー用（ブラウザ側の generateHTML を使う版） */
export function renderNewsContentToHtmlClient(content: Json): string {
  return renderNewsBlocks(content, (doc) => generateHTML(doc as DocNode, EXTENSIONS));
}
