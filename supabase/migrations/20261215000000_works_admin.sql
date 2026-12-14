-- 実績の管理画面（docs/works-admin-plan.md PR-B）で使う追加分。
--
-- 1. work_archive_entries.credit_data … ロゴアーカイブの CREDIT を管理画面で選択式に編集した結果。
--    入っていればこちらから表示行を作り、空なら今の表示行（credit）をそのまま使う（既存8件は見た目不変）。
-- 2. Storage の work-images バケット … 実績の画像（メイン画像・本文・一覧カード）の置き場（Public・5MB）。
--
-- 適用方法: Supabase ダッシュボード → SQL Editor にこの内容を貼って実行
--   （20261214000000_works.sql / 20261214000100_works_seed.sql の後）

alter table public.work_archive_entries add column if not exists credit_data jsonb;

comment on column public.work_archive_entries.credit_data is
  '管理画面で編集した CREDIT { client, roles[{role,members[]}], scope[], terms[{name,period}] }。null なら credit（表示行）を使う。';

-- 画像の置き場（公開 URL で読む。アップロード・削除はログインした管理者だけ）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'work-images',
  'work-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "authenticated can upload work images" on storage.objects;
create policy "authenticated can upload work images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'work-images');

drop policy if exists "authenticated can update work images" on storage.objects;
create policy "authenticated can update work images"
  on storage.objects for update to authenticated
  using (bucket_id = 'work-images') with check (bucket_id = 'work-images');

drop policy if exists "authenticated can delete work images" on storage.objects;
create policy "authenticated can delete work images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'work-images');
