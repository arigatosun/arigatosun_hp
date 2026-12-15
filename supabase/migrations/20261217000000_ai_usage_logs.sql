-- 管理画面「AIで作成」（ニュース・実績）の AI 利用料の記録。
--
-- AI（Anthropic API）を1回呼ぶごとに1行。使ったトークン数と、その単価から計算した金額（ドル）を残す。
-- 管理画面で「今回の利用料」「このページのAI利用料の合計」を出すのと、目安の金額を実測で見直すのに使う。
-- 公開側からは一切読まない（anon ポリシーなし）。
--
-- 適用方法: Supabase ダッシュボード → SQL Editor にこの内容を貼って実行

create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- どの機能か（news = ニュース、works = 実績）
  feature text not null check (feature in ('news', 'works')),
  -- 何をしたか（generate = 生成、revise = 足りない項目の反映、chat = AIに直してもらう）
  action text not null check (action in ('generate', 'revise', 'chat')),
  -- 対象の下書き（news.id / works.id / work_archive_entries.id）。生成に失敗したときは null
  target_id uuid,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_creation_input_tokens integer not null default 0,
  cache_read_input_tokens integer not null default 0,
  -- 単価表から計算した金額（ドル）。単価が分からないモデルのときは null
  cost_usd numeric(10, 5)
);

create index if not exists ai_usage_logs_target_idx on public.ai_usage_logs (target_id);
create index if not exists ai_usage_logs_created_at_idx on public.ai_usage_logs (created_at desc);

comment on table public.ai_usage_logs is '管理画面「AIで作成」の AI 利用料（1回の呼び出しごと）。管理画面専用。';

alter table public.ai_usage_logs enable row level security;

drop policy if exists "authenticated can manage ai usage logs" on public.ai_usage_logs;
create policy "authenticated can manage ai usage logs"
  on public.ai_usage_logs
  for all
  to authenticated
  using (true)
  with check (true);
