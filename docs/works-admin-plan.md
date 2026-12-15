# 実績（WORKS）管理画面・「AIで作成」設計（案）

> 依頼書「実績（WORKS）の『AIで作成』画面の新設のお願い（第1版）」の実装設計。
> ニュース第2版（PR #318）の仕組みを流用する。承認後に PR-A → PR-B → PR-C の順で実装する。

## 決定事項（2026-12-14 確認済み）

- ニュースを先に出し、実績は別PR
- 既存5件（care-go / mente / nest / choritz / logo-archive）は**見た目を保ったまま**DBに移す
  - 今の専用ブロック（写真コラージュ座標・ネーミングカード・SP専用スライダー等）を JSON のまま保存して、今の部品で描画する
  - 新しくAIで作る実績は「汎用ブロック」（見出し■H2 / 小見出しH3 / 段落 / 画像 / 2枚横並び / キャプション / リンク / CREDIT）で作る
- 関連実績：同じ「実績の形」から新しい順に自動で3件。管理画面で選べば上書き。見出しは形に合わせる
- クライアントインタビュー：管理画面では扱わない。実績の入力で既存インタビューを一覧から選んでリンクする

## DB（Supabase・マイグレーション1本）

| テーブル | 主な列 |
|---|---|
| `works` | id, slug(ユニーク), kind(`development`/`design`/`both`), status(draft/published), published_at, display_order, client_name, client_name_en, project_name, catchcopy, summary(何をしたかを一言・35字), description(説明文), card(jsonb: 一覧カードの表示内容 title/details/term/image), hero(jsonb), body(TipTap JSON・汎用), legacy_layout(jsonb・既存5件の専用ブロック), credit(jsonb: 役割ごとのメンバー / scope[] / term[{name,period}]), links(jsonb), interview_slug, related_work_ids(uuid[]・空なら自動), categories(text[]: 一覧の絞り込み) |
| `work_archive_entries` | id, status, published_at, display_order, heading, body(段落の配列), images(スライダー画像の配列), credit(表示行の配列), extended, card_aspect, source_work_id(「ロゴアーカイブにも載せる」で作った元の実績) |
| `work_options` | id, kind(`scope`/`role`/`member`), label, display_order（依頼書の選択肢一覧を初期データに入れる。KOUSHI TSUCHIGA / TAGLINE 表記） |
| `work_ai_drafts` | work_id or archive_entry_id, input, checks, questions, revisions（ニュースの `news_ai_drafts` と同じ形）。**PR-C のマイグレーションで追加** |

- RLS：公開読み取りは `status='published' AND published_at <= now()`、認証ユーザーは全権限（ニュースと同じ）
- Storage：`work-images` バケット（Public・5MB・jpg/png/webp/gif）と `work_archive_entries.credit_data`。**PR-B のマイグレーション（20261215000000_works_admin.sql）で追加**
- 既存5件＋アーカイブ8件は seed SQL で投入（表記直し：KOSHI→KOUSHI TSUCHIGA、TAG LINE→TAGLINE）。画像は今の `/public/images/works/` をそのまま参照

## PR 分割と依存（順次必須）

| PR | 内容 | 依存 |
|---|---|---|
| **PR-A** 公開側のデータ化 | マイグレーション＋seed、`src/data/works.ts` のアクセス層を Supabase（anon）読みに差し替え（一覧・詳細・アーカイブ・TOP・SERVICE・sitemap・webmcp）。既存5件の見た目は不変を pp:compare / 目視で確認。関連実績を形ごとの自動選択＋見出しの出し分けに。※汎用ブロックの描画部品は、実データで確かめられる PR-B に移した | なし |
| **PR-B** 管理画面（手動） | 汎用レイアウトの描画（画像は切り取らず全体表示・クリック拡大・2枚横並び・説明文は非表示）、メニュー「実績」、一覧（下書き・公開・予約）、手動で新規作成・編集（汎用本文は news の RichEditor を流用、CREDIT/SCOPE/TERM は選択式＋名前付き複数行）、選択肢の管理、ロゴアーカイブの追加・並べ替え、関連実績の選択、インタビューの選択 | PR-A のスキーマ |
| **PR-C** AIで作成 | 担当者の入力欄（形ごとの質問の出し分け・掲載許可「未」で生成不可・例のプレースホルダー）、生成→下書き保存、担当者の「足りない項目」画面、確認する人の編集画面（AIチェック・やり取り欄・前後比較・元に戻す）、「ロゴアーカイブにも載せる」でアーカイブ側の下書きも作る。AIへの指示は依頼書「2.」を正本として `src/lib/works/ai-compose-prompt.ts` に置く | PR-B の編集画面 |

見積もり（Claude セッション単位）：PR-A 1〜1.5、PR-B 1.5、PR-C 1〜1.5。設計→スキーマ確定→実装の順で依存しているため並列化での短縮はしない。各PRで Preview 確認を挟む。

## 既存5件の扱い（管理画面上）

- 一覧・下書き/公開・カードの文・CREDIT・関連実績・インタビューは管理画面で編集できる
- 本文（専用レイアウト）は管理画面では「既存の専用レイアウト（編集はエンジニア）」と表示し、本文エディタは出さない。メイン画像・インタビューも同じくエンジニア管理（本文の中に組み込まれているため）
- CREDIT は表示行から読み取って編集画面の初期値にし、変えたときだけ `works.credit`（ロゴアーカイブは `work_archive_entries.credit_data`）に保存して表示を差し替える。変えていなければ今の表示行のまま
- 専用レイアウトの本文を管理画面で直したくなったら、その実績を汎用ブロックで作り直す（見た目は汎用の形になる）

## PR-C（AIで作成）で決めたこと

- 入口は実績一覧の「✦ AIで作成」（/admin/works/ai）。生成後は担当者の「足りない項目」画面（/admin/works/[id]/questions、アーカイブだけなら /admin/works/archive/[id]/questions）へ
- 「開発＋デザイン」などで「ロゴアーカイブにも載せる」のときは、実績とアーカイブの下書きを両方作る。AIチェックの結果は両方に、足りない項目は実績側にだけ持たせる
- CREDIT の役割・メンバー・SCOPE・TERM は担当者の選択をそのまま保存し、AI には CLIENT の表記（社名を伏せるときの言い換え）だけを任せる
- キャッチコピーを「AIに案を出してもらう」ときは3案を `work_ai_drafts.catchcopy_options` に残し、1案目を入れて保存。確認する人がやり取り欄で「2案目に」と頼める
- 本文の図・写真はスマホ用があれば `<picture>` で SP 幅（〜1023px）だけ差し替える（画像ノードの `spSrc`）
- AIの指示の正本は `src/lib/works/ai-compose-prompt.ts`（依頼書「2.」の文面のまま。個人名は「確認する人」）

## 本番反映時の注意

- マイグレーションと seed は main マージ前に SQL Editor で本番DBに適用（Supabase MCP は Unauthorized）
- Preview も本番DBを読むため、PR-A は「seed 適用 → Preview 確認 → マージ」の順
