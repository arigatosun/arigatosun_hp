-- 実績（WORKS）を管理画面のデータから表示するためのテーブル（docs/works-admin-plan.md PR-A）。
--
-- 1. works                … 実績1件（一覧カード＋詳細ページ）。URL は /works/[slug]
-- 2. work_archive_entries … ロゴアーカイブ（/works/logo-archive）に並ぶ1件ずつ
-- 3. work_options         … CREDIT の選択肢（SCOPE / 役割 / メンバー）。管理画面で増やせる
--
-- 既存の5件は Figma に合わせた専用ブロックを legacy_layout にそのまま持ち、今の部品で描画する（見た目不変）。
-- 新しく管理画面・AIで作る実績は body（TipTap JSON の汎用ブロック）を使う（PR-B 以降）。
-- 初期データは 20261214000100_works_seed.sql。
--
-- 適用方法: Supabase ダッシュボード → SQL Editor にこの内容を貼って実行（seed より先に）
-- 適用後、型を再生成すること:
--   supabase gen types typescript --project-id <ref> > src/types/supabase.ts

create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$'),
  -- 実績の形：開発 / デザイン・ブランディング / 開発＋デザイン（関連実績の選び方と見出しに使う）
  kind text not null check (kind in ('development', 'design', 'both')),
  status text not null default 'draft' check (status in ('draft', 'published')),
  -- 公開日時。未来なら予約公開（ニュースと同じ）
  published_at timestamptz,
  -- 一覧の並び順（小さいほど先）
  display_order integer not null default 0,
  -- /works 左サイドバーの絞り込み（'AI / DEVELOPMENT' など）
  categories text[] not null default '{}',
  client_name text not null default '',
  client_name_en text,
  project_name text,
  catchcopy text,
  -- 何をしたかを一言で（35字以内）
  summary text,
  -- 説明文（ページには表示せず、検索結果と SNS 共有に使う）
  description text,
  -- 一覧カードの表示内容 { title, details[{label,value}], term, image{src,width,height,position}, spBreakAtPipe, breakAfterPipeAtMax }
  card jsonb not null default '{}'::jsonb,
  -- 汎用レイアウトのメイン画像（PC / SP）とキャプション（PR-B）
  hero jsonb,
  -- 汎用レイアウトの本文（TipTap JSON。PR-B）
  body jsonb,
  -- 既存5件の専用レイアウト（{ pattern:'detail', hero, blocks } | { pattern:'archive', lead }）
  legacy_layout jsonb,
  -- CREDIT（役割ごとのメンバー / SCOPE / 名前付き TERM。PR-B）
  credit jsonb,
  -- 関連URL [{ label, url }]
  links jsonb not null default '[]'::jsonb,
  -- クライアントインタビュー（/interview/[slug]）
  interview_slug text,
  -- 関連実績の手動指定（空なら同じ形から自動で3件）
  related_work_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint works_published_requires_date check (status <> 'published' or published_at is not null)
);

comment on table public.works is '実績（WORKS）。/works 一覧カードと /works/[slug] 詳細ページのデータ。';

create index if not exists works_public_order_idx on public.works (status, published_at, display_order);

create table if not exists public.work_archive_entries (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  display_order integer not null default 0,
  -- 見出し（■業種「名前」のロゴ・VI設計）
  heading text not null default '',
  -- 説明（段落の配列）
  body jsonb not null default '[]'::jsonb,
  -- CREDIT の表示行（<CREDIT> / CLIENT 行 / <SCOPE> / <TERM>）
  credit jsonb not null default '[]'::jsonb,
  -- スライダー画像（SP は先頭1枚）
  images jsonb not null default '[]'::jsonb,
  -- SP で 720 幅の full-bleed カードにする
  extended boolean not null default false,
  -- SP カードのアスペクト比の上書き（例: '390 / 242'）
  card_aspect text,
  -- 詳細ページの入力で「ロゴアーカイブにも載せる」を選んだときの元の実績
  source_work_id uuid references public.works(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint work_archive_entries_published_requires_date check (status <> 'published' or published_at is not null)
);

comment on table public.work_archive_entries is 'ロゴアーカイブ（/works/logo-archive）に並ぶ1件ずつ。';

create index if not exists work_archive_entries_public_order_idx
  on public.work_archive_entries (status, published_at, display_order);

create table if not exists public.work_options (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('scope', 'role', 'member')),
  label text not null check (length(trim(label)) > 0),
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (kind, label)
);

comment on table public.work_options is '実績の CREDIT の選択肢（SCOPE / 役割 / メンバー）。表記の揺れをなくすため選択式にする。';

-- RLS（news と同じ方針）
--   公開側（anon）: 公開済みかつ公開日時を過ぎたものだけ読める
--   管理者（authenticated）: すべて操作できる
alter table public.works enable row level security;
alter table public.work_archive_entries enable row level security;
alter table public.work_options enable row level security;

drop policy if exists "public can read published works" on public.works;
create policy "public can read published works"
  on public.works for select to anon
  using (status = 'published' and published_at <= now());

drop policy if exists "authenticated can manage works" on public.works;
create policy "authenticated can manage works"
  on public.works for all to authenticated
  using (true) with check (true);

drop policy if exists "public can read published work archive entries" on public.work_archive_entries;
create policy "public can read published work archive entries"
  on public.work_archive_entries for select to anon
  using (status = 'published' and published_at <= now());

drop policy if exists "authenticated can manage work archive entries" on public.work_archive_entries;
create policy "authenticated can manage work archive entries"
  on public.work_archive_entries for all to authenticated
  using (true) with check (true);

-- 選択肢は管理画面専用（anon ポリシーなし）
drop policy if exists "authenticated can manage work options" on public.work_options;
create policy "authenticated can manage work options"
  on public.work_options for all to authenticated
  using (true) with check (true);
