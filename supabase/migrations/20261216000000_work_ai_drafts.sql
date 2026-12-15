-- 実績「AIで作成」（PR-C）用の変更。
--
-- work_ai_drafts を新設する。AIで作成した実績の下書き 1 件（詳細ページ or ロゴアーカイブの1件）につき 1 行。
-- 担当者の入力・AIチェックの結果・足りない項目・部分修正の履歴・キャッチコピーの案を保持し、
-- 編集画面に表示する（news_ai_drafts と同じ形）。公開側からは一切読まない（anon ポリシーなし）。
-- 「ロゴアーカイブにも載せる」のときは、詳細ページ用とアーカイブ用の 2 行ができる。
--
-- 適用方法: Supabase ダッシュボード → SQL Editor にこの内容を貼って実行

create table if not exists public.work_ai_drafts (
  id uuid primary key default gen_random_uuid(),
  work_id uuid unique references public.works(id) on delete cascade,
  archive_entry_id uuid unique references public.work_archive_entries(id) on delete cascade,
  -- 担当者の入力（入力欄の値をそのまま保存。部分修正時に AI へ再提示する）
  input jsonb not null,
  -- AIチェックの結果（[{ item, status: 'OK' | '要確認', detail }]）
  checks jsonb not null default '[]'::jsonb,
  -- 足りない項目（[{ id, question, answer, resolved }]）
  questions jsonb not null default '[]'::jsonb,
  -- 部分修正の履歴
  revisions jsonb not null default '[]'::jsonb,
  -- 「AIに案を出してもらう」のときのキャッチコピー 3 案
  catchcopy_options jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint work_ai_drafts_one_target check (num_nonnulls(work_id, archive_entry_id) = 1)
);

comment on table public.work_ai_drafts is 'AIで作成した実績・ロゴアーカイブ下書きの、担当者入力・AIチェック結果・足りない項目・部分修正履歴。管理画面専用。';

alter table public.work_ai_drafts enable row level security;

drop policy if exists "authenticated can manage work ai drafts" on public.work_ai_drafts;
create policy "authenticated can manage work ai drafts"
  on public.work_ai_drafts
  for all
  to authenticated
  using (true)
  with check (true);
