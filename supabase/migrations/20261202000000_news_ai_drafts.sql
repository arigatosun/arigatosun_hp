-- ニュース「AIで作成」改修（担当者入力 → AI下書き＋チェック → 西本が確認・公開）用の変更。
--
-- 1. news_ai_drafts を新設する。
--    AIで作成した下書き記事 1 件につき 1 行。担当者の入力・AIチェックの結果・足りない項目・
--    部分修正の履歴を保持し、編集画面に表示する。公開側からは一切読まない（anon ポリシーなし）。
-- 2. news.category_id を下書きの間だけ NULL を許す。
--    記事の種類「その他」はカテゴリーを【要確認】のまま下書き保存するため。
--    公開済み（status = 'published'）の記事は従来どおりカテゴリー必須（CHECK 制約で担保）。
--
-- 適用方法（いずれか）:
--   1. Supabase ダッシュボード → SQL Editor にこの内容を貼って実行
--   2. CLI: supabase link --project-ref <ref> 後に `supabase db push`
-- 適用後、型を再生成すること:
--   supabase gen types typescript --project-id <ref> > src/types/supabase.ts

create table if not exists public.news_ai_drafts (
  news_id uuid primary key references public.news(id) on delete cascade,
  -- 担当者の入力（入力欄の値をそのまま保存。部分修正時に AI へ再提示する）
  input jsonb not null,
  -- AIチェックの結果（[{ item, status: 'ok' | 'needs_check', detail }]）
  checks jsonb not null default '[]'::jsonb,
  -- 足りない項目（[{ id, question, answer, resolved }]）
  questions jsonb not null default '[]'::jsonb,
  -- 部分修正の履歴（[{ at, answers, edits: [{ before, after, applied }] }]）
  revisions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.news_ai_drafts is 'AIで作成したニュース下書きの、担当者入力・AIチェック結果・足りない項目・部分修正履歴。管理画面専用。';

-- RLS: 既定で全拒否。authenticated（管理者）のみ全操作を許可する（news と同じ方針）。
alter table public.news_ai_drafts enable row level security;

drop policy if exists "authenticated can manage news ai drafts" on public.news_ai_drafts;
create policy "authenticated can manage news ai drafts"
  on public.news_ai_drafts
  for all
  to authenticated
  using (true)
  with check (true);

-- 下書きの間だけカテゴリー未設定を許可する。
alter table public.news alter column category_id drop not null;

alter table public.news drop constraint if exists news_published_requires_category;
alter table public.news
  add constraint news_published_requires_category
  check (status <> 'published' or category_id is not null);
